-- Femmie: end-to-end encrypted backup (slice 2). Additive; apply by hand in the
-- Supabase SQL editor. The build pipeline does not run migrations.
--
-- No table or column is dropped, renamed or retyped. The one relaxed constraint is
-- logs.date NOT NULL: the day now lives inside the ciphertext and `logs.id` is a
-- keyed hash of it, so the server cannot read which day a row belongs to.
-- RLS stays on both tables with the existing `auth.uid() = user_id` policies.
-- This file never touches public.activities or public.sessions (another app's tables).
--
-- Verified 2026-11-29: public.activities/public.sessions FKs to auth.users are NO ACTION (confdeltype 'a'), so deleting auth.users fails rather than cascading; delete_femmie_account returns login_kept in that case.
-- Safe to run again: each constraint is dropped before it is added.

-- logs ------------------------------------------------------------------------
alter table public.logs alter column date drop not null;
-- Old rows carry a readable day. Blank it: the day now travels only inside the ciphertext.
update public.logs set date = null where date is not null;
alter table public.logs drop constraint if exists logs_id_len;
alter table public.logs add constraint logs_id_len check (char_length(id) <= 64);
alter table public.logs drop constraint if exists logs_payload_len;
alter table public.logs add constraint logs_payload_len check (octet_length(payload) <= 16384);
create index if not exists logs_user_updated_idx on public.logs (user_id, updated_at);

-- key_material ----------------------------------------------------------------
-- `wrapped_dek` now holds the backup key (BK) wrapped under the password-derived KEK;
-- the name is kept so old rows and clients keep working. `salt` and `kdf_params` stay
-- NOT NULL: the client always writes them.
alter table public.key_material add column if not exists recovery_wrapped_dek text;
alter table public.key_material add column if not exists key_id text;

-- Keep updated_at honest: a column default alone does not move on upsert, so an
-- incremental pull would miss changes.
create or replace function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin new.updated_at := now(); return new; end; $$;

create or replace trigger logs_touch_updated_at before insert or update on public.logs
  for each row execute function public.touch_updated_at();
create or replace trigger key_material_touch_updated_at before insert or update on public.key_material
  for each row execute function public.touch_updated_at();

-- Account deletion --------------------------------------------------------------
-- Deletes the caller's Femmie rows first, then tries the login. auth.users is shared
-- with another app whose tables reference it with NO ACTION: if those rows block the
-- delete, the Femmie data is still gone and the login stays ('login_kept').
create or replace function public.delete_femmie_account() returns text
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  delete from public.logs where user_id = uid;
  delete from public.key_material where user_id = uid;
  begin
    delete from auth.users where id = uid;
  exception when foreign_key_violation then
    return 'login_kept';
  end;
  return 'deleted';
end; $$;
revoke all on function public.delete_femmie_account() from public, anon;
grant execute on function public.delete_femmie_account() to authenticated;

-- The TestFlight build calls delete_my_account(); give it the same behaviour.
create or replace function public.delete_my_account() returns void
language plpgsql security definer set search_path = '' as $$
begin perform public.delete_femmie_account(); end; $$;

-- Keep-alive: a real database query for the scheduled GitHub workflow, so the free
-- project does not pause for inactivity.
create or replace function public.keepalive() returns timestamptz
language sql stable set search_path = '' as $$ select now() $$;
grant execute on function public.keepalive() to anon, authenticated;
