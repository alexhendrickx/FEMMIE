/**
 * Backup error classification and every user-facing string of the backup flows.
 * Pure: no react-native, expo or network imports. Copy is exact (spec S1 to S8).
 */
import type { BackupErrorKind, BackupStatus } from '../types/backup';
import type { BackupInputError } from './backupInput';

// ─── Error classification ────────────────────────────────────────────────────

interface ErrorShape {
  name?: unknown;
  message?: unknown;
  code?: unknown;
  status?: unknown;
}

const SESSION_CODES = new Set([
  'refresh_token_not_found',
  'refresh_token_already_used',
  'session_not_found',
  'session_expired',
  'bad_jwt',
  'not_authenticated',
]);

/** Maps a thrown value or a Supabase `{ error }` to the kind the UI reacts to. */
export function classifyBackupError(err: unknown): BackupErrorKind {
  if (typeof err !== 'object' || err === null) return 'unknown';
  const e = err as ErrorShape;
  const name = typeof e.name === 'string' ? e.name : '';
  const message = typeof e.message === 'string' ? e.message : '';
  const code = typeof e.code === 'string' ? e.code : '';
  const status = typeof e.status === 'number' ? e.status : null;

  if (
    err instanceof TypeError ||
    name === 'AbortError' ||
    /network request failed|failed to fetch|network error/i.test(message) ||
    (name === 'AuthRetryableFetchError' && (status === 0 || status === null))
  ) {
    return 'offline';
  }
  if (status === 429 || code === 'over_request_rate_limit' || code === 'over_email_send_rate_limit') {
    return 'rateLimited';
  }
  if (code === 'invalid_credentials' || /invalid login credentials/i.test(message)) {
    return 'wrongPassword';
  }
  if (code === 'user_already_exists' || /already registered/i.test(message)) return 'emailTaken';
  if (code === 'email_not_confirmed') return 'emailNotConfirmed';
  if (code === 'otp_expired') return 'badCode';
  if (status === 401 || SESSION_CODES.has(code)) return 'needsSignIn';
  if (status !== null && status >= 500) return 'unavailable';
  return 'unknown';
}

// ─── Small formatting helpers ────────────────────────────────────────────────

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function clock(d: Date): string {
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function sameDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

/** "today at 21:34", "yesterday at 21:34" or "on 26 Nov". Null when nothing was backed up. */
export function formatLastBackup(iso: string | null, now: Date = new Date()): string | null {
  if (iso === null) return null;
  const at = new Date(iso);
  if (Number.isNaN(at.getTime())) return null;
  if (sameDay(at, now)) return `today at ${clock(at)}`;
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (sameDay(at, yesterday)) return `yesterday at ${clock(at)}`;
  return `on ${at.getDate()} ${MONTHS[at.getMonth()]}`;
}

/** Replaces `{name}` placeholders. */
export function fill(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_m, k: string) => String(vars[k] ?? ''));
}

function lastBackedUp(iso: string | null, now: Date): string {
  const when = formatLastBackup(iso, now);
  return when === null ? 'Not backed up yet.' : `Last backed up ${when}.`;
}

function days(n: number): string {
  return n === 1 ? '1 day' : `${n.toLocaleString('en-US')} days`;
}

// ─── S1: the card ────────────────────────────────────────────────────────────

export type BackupCardState =
  | { kind: 'off' }
  | { kind: 'signedOut'; email: string }
  | { kind: 'noKey'; email: string }
  | { kind: 'syncing'; done: number; total: number }
  | { kind: 'upToDate'; lastBackupAt: string | null }
  | { kind: 'pending'; pending: number; lastBackupAt: string | null }
  | { kind: 'offline' }
  | { kind: 'unavailable'; lastBackupAt: string | null }
  | { kind: 'needsSignIn' }
  | { kind: 'locked' };

export interface BackupCardCopy {
  title: string;
  body: string;
  actions: string[];
}

export function backupCardCopy(state: BackupCardState, now: Date = new Date()): BackupCardCopy {
  switch (state.kind) {
    case 'off':
      return {
        title: 'Backup is off',
        body: 'Your logs are only on this phone. If you lose it or delete the app, they are gone.',
        actions: ['Turn on backup', 'I already have a backup'],
      };
    case 'signedOut':
      return {
        title: 'Signed out of backup',
        body: `Your backup for ${state.email} is still on our server. This phone no longer adds to it.`,
        actions: ['Sign in', 'Turn on backup'],
      };
    case 'noKey':
      return {
        title: 'Finish setting up backup',
        body: `You're signed in as ${state.email}, but this phone isn't backing up yet. Enter your password to finish.`,
        actions: ['Finish setup'],
      };
    case 'syncing':
      return {
        title: 'Backing up…',
        body: `${state.done.toLocaleString('en-US')} of ${state.total.toLocaleString('en-US')} days`,
        actions: [],
      };
    case 'upToDate':
      return {
        title: 'Backup is on',
        body: lastBackedUp(state.lastBackupAt, now),
        actions: ['Back up now'],
      };
    case 'pending':
      return {
        title: 'Backup is on',
        body: `${days(state.pending)} waiting to back up. ${lastBackedUp(state.lastBackupAt, now)}`,
        actions: ['Back up now'],
      };
    case 'offline':
      return {
        title: 'Waiting for a connection',
        body: 'Your logs are safe on this phone. Backup continues when you are back online.',
        actions: ['Try again'],
      };
    case 'unavailable':
      return {
        title: 'Backup is unavailable right now',
        body: `The backup service is not responding. Your logs are safe on this phone and will back up when it returns. ${lastBackedUp(state.lastBackupAt, now)}`,
        actions: ['Try again'],
      };
    case 'needsSignIn':
      return {
        title: 'Sign in again to keep backing up',
        body: 'You were signed out. Your logs are safe on this phone.',
        actions: ['Sign in'],
      };
    case 'locked':
      return {
        title: 'Unlock your backup',
        body: "This phone can't open your backup. Enter your recovery code.",
        actions: ['Enter recovery code'],
      };
  }
}

/** Picks the S1 state from what the stores know. Pure, so every branch is testable. */
export function deriveCardState(input: {
  enabled: boolean;
  email: string | null;
  hasSession: boolean;
  status: BackupStatus;
  progress: { done: number; total: number } | null;
  lastBackupAt: string | null;
  pending: number;
}): BackupCardState {
  const email = input.email ?? '';
  if (!input.enabled) {
    if (input.hasSession) return { kind: 'noKey', email };
    return input.email ? { kind: 'signedOut', email } : { kind: 'off' };
  }
  switch (input.status) {
    case 'locked':
      return { kind: 'locked' };
    case 'needsSignIn':
      return { kind: 'needsSignIn' };
    case 'offline':
      return { kind: 'offline' };
    case 'unavailable':
      return { kind: 'unavailable', lastBackupAt: input.lastBackupAt };
    case 'syncing':
      if (input.progress) return { kind: 'syncing', ...input.progress };
  }
  return input.pending > 0
    ? { kind: 'pending', pending: input.pending, lastBackupAt: input.lastBackupAt }
    : { kind: 'upToDate', lastBackupAt: input.lastBackupAt };
}

// ─── Rows under the card, notices and dialogs ────────────────────────────────

export const BACKUP_ROWS = {
  signedInAs: 'Signed in as {email}',
  recoveryNotSaved: 'Recovery code not saved',
  createRecoveryCode: 'Create recovery code',
  skipped: "{n} entries in your backup couldn't be read and were skipped.",
  newRecoveryCode: 'New recovery code',
  signOut: 'Sign out',
  deletedElsewhere:
    'Your backup was deleted from another device. The logs on this phone are untouched.',
} as const;

export const BACKUP_DIALOGS = {
  signOutTitle: 'Sign out of backup?',
  signOutBody: 'Your logs stay on this phone. They stop backing up until you sign in again.',
  signOutPendingBody:
    "{n} days haven't been backed up yet. They stay on this phone but won't be in your backup.",
  newCodeTitle: 'Create a new recovery code?',
  newCodeBody: 'Your old code will stop working.',
  replaceTitle: 'Replace your backup?',
  replaceBody: "The old backup will be deleted. This can't be undone.",
  deleteUnreachableTitle: 'Nothing was deleted',
  deleteUnreachableBody:
    "We couldn't reach the server to delete your account. You can still delete your data from this phone. Your encrypted backup stays on our server until you sign in and delete it.",
  deletePhoneOnly: 'Delete from this phone only',
  tryAgain: 'Try again',
  partialWipeTitle: 'Not everything was deleted',
  partialWipeBody: "Some data on this phone couldn't be removed. Delete the Femmie app to remove it.",
  partialWipeAccountTitle: 'Account deleted',
  partialWipeAccountBody:
    "Your account is gone, but some data on this phone couldn't be removed. Delete the Femmie app to remove it.",
  loginKeptTitle: 'Your data is deleted',
  loginKeptBody:
    'Your logs and your backup are gone from this phone and from our server. Your sign-in is shared with another app, so that login still exists.',
  cancel: 'Cancel',
  signOutConfirm: 'Sign out',
  createConfirm: 'Create',
  replaceConfirm: 'Replace',
} as const;

// ─── Error lines shared by S2 and S5 ─────────────────────────────────────────

export const BACKUP_ERRORS: Record<BackupInputError | BackupErrorKind, string> = {
  invalidEmail: 'Enter a valid email address.',
  passwordTooShort: 'Use at least 10 characters.',
  passwordMismatch: "The passwords don't match.",
  passwordIsEmail: "Your password can't be your email address.",
  emailTaken: 'This email already has a backup. Sign in instead.',
  offline: "You're offline. Connect to the internet and try again.",
  unavailable: 'Backup is unavailable right now. Nothing was changed. Try again later.',
  rateLimited: 'Too many attempts. Wait a few minutes and try again.',
  unknown: 'Something went wrong. Nothing was changed. Try again.',
  wrongPassword: "That email and password don't match.",
  badCode: "That code doesn't unlock this backup. Check for typos.",
  needsSignIn: 'Sign in again to keep backing up',
  emailNotConfirmed: 'Something went wrong. Nothing was changed. Try again.',
};

export const FINISH_SETUP_WRONG_PASSWORD = "That password doesn't match this backup.";

// ─── S2 to S8 ────────────────────────────────────────────────────────────────

/** The old-sign-in link label, shared so the helper line below can name it. */
const LEGACY_LINK = 'Sign in the old way';

export const ENABLE_COPY = {
  title: 'Turn on backup',
  intro: 'Keep an encrypted copy of your daily logs so you can get them back on a new phone.',
  points: [
    'Your logs are encrypted on this phone before they are sent.',
    "We can't read your backup, and we can't open it for you if you forget your password.",
    'Apple Health data and app settings stay on this phone.',
  ],
  email: 'Email',
  password: 'Password',
  passwordHelper: `At least 10 characters. Your phone turns it into a sign-in code, and we never get the password itself, unless you choose "${LEGACY_LINK}".`,
  repeat: 'Repeat password',
  notice:
    "If you forget your password, a recovery code unlocks the backup on a phone that is still signed in. You can create one in Settings once backup is on. On a new phone, the backup can't be opened without your password. You can then start a new backup from that phone's logs.",
  button: 'Turn on backup',
  working: 'Securing your backup…',
  haveBackup: 'I already have a backup',
} as const;

export const CONSENT_COPY = {
  title: 'Back up my cycle logs',
  helper: "They're health data. You can stop any time by deleting your backup.",
  link: 'How we handle it',
  hint: 'Switch on “Back up my cycle logs” to continue',
} as const;

export const FINISH_COPY = {
  title: 'Finish setting up backup',
  password: 'Password',
  helper:
    'Use your backup password. If you never set one, choose one now (at least 10 characters).',
  button: 'Finish setup',
} as const;

export const RECOVERY_CODE_COPY = {
  title: 'Save your recovery code',
  body: "If you forget your password, this code unlocks your backup on a phone that is still signed in. We can't see it and we can't send it again.",
  share: 'Share or save…',
  hint: "Write it down or keep it in your password manager. Don't keep it only on this phone.",
  checkbox: "I've saved my recovery code",
  done: 'Done',
} as const;

export const SIGN_IN_COPY = {
  title: 'Restore your backup',
  body: 'Sign in to bring your logs back to this phone.',
  keptLogs:
    'Logs on this phone are kept. If both have the same day, the most recent version is used.',
  keptSeed:
    "The last-period date you entered during setup is replaced by your backup's history when the backup covers that time.",
  email: 'Email',
  password: 'Password',
  button: 'Sign in',
  unlocking: 'Unlocking your backup…',
  restoring: 'Restoring {done} of {total} days…',
  legacyPrompt: 'Made your account before backup existed?',
  legacyLink: LEGACY_LINK,
  legacyNote:
    'This sends your password to our server once, as older versions of Femmie did. After that, only a key made from it is used.',
  doneTitle: 'Your logs are back',
  doneBody: '{n} days restored to this phone.',
  doneButton: 'Done',
  emptyTitle: 'Backup is on',
  emptyBody: 'There was nothing to restore yet.',
} as const;

export const RECOVERY_ENTRY_COPY = {
  title: 'Enter your recovery code',
  body: 'Type the 24-character recovery code you saved.',
  placeholder: 'XXXX-XXXX-XXXX-XXXX-XXXX-XXXX',
  button: 'Unlock backup',
  error: "That code doesn't unlock this backup. Check for typos.",
  noCode: "I don't have my recovery code",
} as const;

export const CANNOT_UNLOCK_COPY = {
  title: "We can't unlock this backup",
  body: 'Without your old password or your recovery code, nobody can read this backup. That includes us.',
  withLogs: 'The {n} days on this phone are safe. You can start a new backup from them.',
  replaceButton: "Replace backup with this phone's logs",
  noLogs: 'There are no logs on this phone. Starting over deletes the old backup.',
  deleteButton: 'Delete old backup and start over',
  notNow: 'Not now',
} as const;
