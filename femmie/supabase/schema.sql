-- Femmie: Supabase schema for E2EE backup (end state after
-- migrations/20261129120000_encrypted_backup.sql).
-- Paste this into the Supabase SQL editor (Project → SQL Editor → New query) on a
-- fresh project. An existing project runs the files in supabase/migrations instead.
-- The server only ever stores ciphertext (`payload`, `wrapped_dek`, `recovery_wrapped_dek`)
-- and RLS below ensures a user can only ever see their own rows.
-- This project's auth.users is shared with another app (public.activities, public.sessions);
-- nothing here touches those tables.

-- logs: one encrypted blob per day, owned by auth.uid().
-- `id` is base64url(BLAKE2b-16(date, key = KDF(BK, "fem-rows"))), so it hides the day.
-- The date, the flow and everything else are inside `payload`.
create table public.logs (
  id          text not null check (char_length(id) <= 64),
  user_id     uuid not null references auth.users(id) on delete cascade,
  date        text,                          -- legacy column; new clients leave it null
  payload     text not null check (octet_length(payload) <= 16384),  -- JSON EncryptedPayload
  updated_at  timestamptz not null default now(),
  primary key (user_id, id)
);
alter table public.logs enable row level security;
create policy "own rows" on public.logs
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create index logs_user_updated_idx on public.logs (user_id, updated_at);

-- key material: the backup key (BK) wrapped two ways, one row per user
create table public.key_material (
  user_id              uuid primary key references auth.users(id) on delete cascade,
  wrapped_dek          text not null,        -- BK wrapped with the password-derived KEK
  salt                 text not null,
  kdf_params           jsonb not null,
  updated_at           timestamptz not null default now(),
  recovery_wrapped_dek text,                 -- BK wrapped with the recovery code
  key_id               text                  -- names a BK without revealing it
);
alter table public.key_material enable row level security;
create policy "own key" on public.key_material
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- updated_at must move on every write so an incremental pull sees changes.
create or replace function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin new.updated_at := now(); return new; end; $$;

create trigger logs_touch_updated_at before insert or update on public.logs
  for each row execute function public.touch_updated_at();
create trigger key_material_touch_updated_at before insert or update on public.key_material
  for each row execute function public.touch_updated_at();

-- Account deletion (App Store guideline 5.1.1(v)). Deletes the caller's rows, then the
-- login unless another app's rows still reference it ('login_kept').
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

-- Called by the TestFlight build; same behaviour.
create or replace function public.delete_my_account() returns void
language plpgsql security definer set search_path = '' as $$
begin perform public.delete_femmie_account(); end; $$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

-- Scheduled keep-alive ping (see .github/workflows/supabase-keepalive.yml).
create or replace function public.keepalive() returns timestamptz
language sql stable set search_path = '' as $$ select now() $$;
grant execute on function public.keepalive() to anon, authenticated;
