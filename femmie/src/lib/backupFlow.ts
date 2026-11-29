/**
 * View-model of the Backup screens: which step comes next, which buttons a state shows,
 * which fields are valid, how the recovery code is typed. Pure: no react-native, expo or
 * network imports, so every rule runs under jest. Strings come from `backupStatus`.
 */
import { validateBackupCredentials, type BackupInputError } from './backupInput';
import {
  BACKUP_ERRORS,
  CANNOT_UNLOCK_COPY,
  FINISH_SETUP_WRONG_PASSWORD,
  SIGN_IN_COPY,
  fill,
  type BackupCardState,
} from './backupStatus';
import type { BackupErrorKind, BackupFlowResult, BackupStatus } from '../types/backup';

// ─── Steps ───────────────────────────────────────────────────────────────────

export type BackupStep =
  | { kind: 'enable' }
  | { kind: 'finish' }
  | { kind: 'replace'; label: string }
  | { kind: 'signIn' }
  | { kind: 'recoveryEntry' }
  | { kind: 'cantUnlock' }
  | { kind: 'recoveryCode'; code: string }
  | { kind: 'restored'; days: number };

/**
 * Where a finished flow goes: a new code to save, a code to type, or the success view.
 * `null` leaves the flow. That happens when the first sync did not finish (`status` is not
 * idle) or backup is off again: "0 days restored" would then be a guess, so the Settings
 * card, which reads the same store, tells what happened.
 */
export function stepAfterFlow(
  result: BackupFlowResult,
  after: { status: BackupStatus; enabled: boolean },
): BackupStep | null {
  if (result.kind === 'needsRecoveryCode') return { kind: 'recoveryEntry' };
  if (result.recoveryCode) return { kind: 'recoveryCode', code: result.recoveryCode };
  if (after.status !== 'idle' || !after.enabled) return null;
  return { kind: 'restored', days: result.restored ?? 0 };
}

// ─── S1: what the card offers ────────────────────────────────────────────────

export type CardAction = 'turnOn' | 'haveBackup' | 'signIn' | 'finish' | 'syncNow' | 'enterCode';
export type ButtonVariant = 'primary' | 'secondary' | 'link';
export interface CardButton {
  action: CardAction;
  variant: ButtonVariant;
}

/**
 * One entry per label of `backupCardCopy(state).actions`, in the same order. Keyed on the
 * state, because "Sign in" and "Turn on backup" appear in more than one.
 */
export function cardButtons(state: BackupCardState): CardButton[] {
  switch (state.kind) {
    case 'off':
      return [
        { action: 'turnOn', variant: 'primary' },
        { action: 'haveBackup', variant: 'link' },
      ];
    case 'signedOut':
      return [
        { action: 'signIn', variant: 'primary' },
        { action: 'turnOn', variant: 'link' },
      ];
    case 'noKey':
      return [{ action: 'finish', variant: 'primary' }];
    case 'needsSignIn':
      return [{ action: 'signIn', variant: 'primary' }];
    case 'locked':
      return [{ action: 'enterCode', variant: 'primary' }];
    case 'upToDate':
    case 'pending':
    case 'offline':
    case 'unavailable':
      return [{ action: 'syncNow', variant: 'secondary' }];
    case 'syncing':
      return [];
  }
}

export type CardIcon = 'off' | 'check' | 'busy' | null;

export function cardIcon(state: BackupCardState): CardIcon {
  switch (state.kind) {
    case 'off':
    case 'signedOut':
    case 'noKey':
      return 'off';
    case 'upToDate':
    case 'pending':
      return 'check';
    case 'syncing':
      return 'busy';
    default:
      return null;
  }
}

/** The step a card action opens, or null for an action that does not open one. */
export function stepForAction(action: CardAction): BackupStep | null {
  switch (action) {
    case 'turnOn':
      return { kind: 'enable' };
    case 'haveBackup':
    case 'signIn':
      return { kind: 'signIn' };
    case 'finish':
      return { kind: 'finish' };
    case 'enterCode':
      return { kind: 'recoveryEntry' };
    case 'syncNow':
      return null;
  }
}

// ─── S2 / S5: form rules ─────────────────────────────────────────────────────

/** `enable` and `replace` make a new backup password; `finish` has a read-only email. */
export type EnableMode = 'enable' | 'finish' | 'replace';

export interface EnableFields {
  email: string;
  password: string;
  repeat: string;
}

/** The first problem, in S2's order. `finish` has no repeat field, so it repeats itself. */
export function validateEnable(mode: EnableMode, fields: EnableFields): BackupInputError | null {
  const repeat = mode === 'finish' ? fields.password : fields.repeat;
  return validateBackupCredentials({ email: fields.email, password: fields.password, repeat });
}

/** The submit button is live once every shown field has something in it. */
export function canSubmitEnable(mode: EnableMode, fields: EnableFields, busy: boolean): boolean {
  if (busy || fields.password.length === 0) return false;
  if (mode === 'finish') return true;
  return fields.email.trim().length > 0 && fields.repeat.length > 0;
}

export function canSubmitSignIn(email: string, password: string, busy: boolean): boolean {
  return !busy && email.trim().length > 0 && password.length > 0;
}

/** The line under a form. Finish setup words a wrong password differently (S2). */
export function errorLine(kind: BackupInputError | BackupErrorKind, mode?: EnableMode): string {
  if (mode === 'finish' && kind === 'wrongPassword') return FINISH_SETUP_WRONG_PASSWORD;
  return BACKUP_ERRORS[kind];
}

/** E12: the old-way link only appears after the derived sign-in was refused. */
export function showLegacyLink(error: BackupErrorKind | null): boolean {
  return error === 'wrongPassword';
}

/** E15 / E14: what S5 tells a phone that already holds logs. */
export function signInNotices(hasLogs: boolean, hasSeed: boolean): string[] {
  if (!hasLogs) return [];
  return hasSeed ? [SIGN_IN_COPY.keptLogs, SIGN_IN_COPY.keptSeed] : [SIGN_IN_COPY.keptLogs];
}

function count(n: number): string {
  return n.toLocaleString('en-US');
}

/** The working label of S5: unlocking first, then restoring once days are counted. */
export function signInProgressLabel(progress: { done: number; total: number } | null): string {
  if (!progress || progress.total === 0) return SIGN_IN_COPY.unlocking;
  return fill(SIGN_IN_COPY.restoring, { done: count(progress.done), total: count(progress.total) });
}

export function restoredCopy(days: number): { title: string; body: string } {
  if (days === 0) return { title: SIGN_IN_COPY.emptyTitle, body: SIGN_IN_COPY.emptyBody };
  return { title: SIGN_IN_COPY.doneTitle, body: fill(SIGN_IN_COPY.doneBody, { n: count(days) }) };
}

// ─── S7 / S8 ─────────────────────────────────────────────────────────────────

const CODE_CHARS = 24;
const GROUP = 4;

/** Capitals, only letters and digits, at most 24, a dash after every group of four. */
export function formatRecoveryInput(raw: string): string {
  const chars = raw.toUpperCase().replace(/[^0-9A-Z]/g, '').slice(0, CODE_CHARS);
  const groups: string[] = [];
  for (let i = 0; i < chars.length; i += GROUP) groups.push(chars.slice(i, i + GROUP));
  return groups.join('-');
}

export function canSubmitRecoveryCode(formatted: string, busy: boolean): boolean {
  return !busy && formatted.replace(/-/g, '').length === CODE_CHARS;
}

export function cantUnlockCopy(days: number): { body: string; button: string } {
  return days > 0
    ? { body: fill(CANNOT_UNLOCK_COPY.withLogs, { n: count(days) }), button: CANNOT_UNLOCK_COPY.replaceButton }
    : { body: CANNOT_UNLOCK_COPY.noLogs, button: CANNOT_UNLOCK_COPY.deleteButton };
}
