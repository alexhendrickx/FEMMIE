/**
 * Thin wrapper around Supabase Auth — email + login secret.
 * Session persistence/refresh is handled by the `supabase` client itself
 * (see services/supabase.ts).
 *
 * `secret` is the login secret derived on the phone from the password
 * (services/backupCrypto.ts), never the password itself. The one exception is
 * backupAccount.legacySignIn, which exists for accounts made before backup did.
 */
import { supabase } from './supabase';
import type { AuthSession } from '../types/auth';

type RawSession = {
  user: { id: string; email?: string };
  access_token: string;
  refresh_token: string;
};

function toSession(session: RawSession | null): AuthSession | null {
  if (!session) return null;
  return {
    userId: session.user.id,
    email: session.user.email,
    accessToken: session.access_token,
    refreshToken: session.refresh_token,
  };
}

/** Null when the project requires email confirmation (no session until confirmed). */
export async function signUp(email: string, secret: string): Promise<AuthSession | null> {
  const { data, error } = await supabase.auth.signUp({ email, password: secret });
  if (error) throw error;
  return toSession(data.session);
}

export async function signIn(email: string, secret: string): Promise<AuthSession> {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password: secret });
  if (error) throw error;
  const session = toSession(data.session);
  if (!session) throw new Error('Sign-in succeeded but no session was returned');
  return session;
}

export async function signInWithApple(identityToken: string): Promise<AuthSession> {
  const { data, error } = await supabase.auth.signInWithIdToken({
    provider: 'apple',
    token: identityToken,
  });
  if (error) throw error;
  const session = toSession(data.session);
  if (!session) throw new Error('Apple sign-in succeeded but no session was returned');
  return session;
}

/** Replaces the account's password with the derived login secret. Needs a live session. */
export async function setPassword(secret: string): Promise<void> {
  const { error } = await supabase.auth.updateUser({ password: secret });
  if (error) throw error;
}

/** Local sign-out only: other devices keep their sessions. */
export async function signOut(): Promise<void> {
  await supabase.auth.signOut({ scope: 'local' });
}

/**
 * Like `getSession`, but a failed token refresh throws instead of reading as "signed out".
 * The sync needs the difference: an offline phone is still signed in.
 */
export async function requireSession(): Promise<AuthSession | null> {
  const { data, error } = await supabase.auth.getSession();
  if (error && !data.session) throw error;
  return toSession(data.session);
}

/** Current session, if any — used on app bootstrap. */
export async function getSession(): Promise<AuthSession | null> {
  const { data } = await supabase.auth.getSession();
  return toSession(data.session);
}
