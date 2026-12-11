/**
 * Privacy-screen and wipe-sheet text, rendered from the real backup state so
 * every sentence stays true with backup on, paused and off. Pure.
 */
import type { IconName } from '../types/icons';

export type PrivacyState = 'none' | 'on' | 'paused';

export interface PrivacyRow {
  icon: IconName;
  label: string;
  desc: string;
}

export interface PrivacyCopy {
  stores: PrivacyRow[];
  where: PrivacyRow[];
  serverSees: { title: string; lines: string[] };
  legal: string;
  deleteText: string;
}

/**
 * `none`: no session and no known backup. `on`: backup enabled on this phone.
 * `paused`: a session or a known backup exists, but this phone is not backing up.
 */
export function privacyState(input: {
  enabled: boolean;
  hasSession: boolean;
  email: string | null;
}): PrivacyState {
  if (input.enabled) return 'on';
  return input.hasSession || input.email ? 'paused' : 'none';
}

export function encryptionPillLabel(ready: boolean): string {
  return ready ? 'Encryption active' : 'Encryption key not loaded';
}

const STORES: PrivacyRow[] = [
  { icon: 'drop', label: 'Cycle logs', desc: 'Period dates, flow, symptoms, mood: everything you log.' },
  {
    icon: 'heart',
    label: 'Health signals',
    desc: 'Sleep, HRV, and heart rate from Apple Health or Health Connect, only if you allow it.',
  },
  { icon: 'gear', label: 'App settings', desc: 'Notification and display preferences.' },
  {
    icon: 'key',
    label: 'Encryption key',
    desc: 'Your personal data key, kept in the iOS Keychain on this phone. We never receive it.',
  },
  {
    icon: 'key',
    label: 'Backup key',
    desc: "Only if you turn on backup. A second key that locks your backup. It leaves this phone only after it is locked with your password, and with your recovery code if you create one, so we can't use it.",
  },
];

const ON_PHONE: PrivacyRow = {
  icon: 'phone',
  label: 'On this phone, encrypted',
  desc: 'Everything you log is stored on this phone, encrypted with your key.',
};

const BACKUP_ROW: Record<PrivacyState, PrivacyRow> = {
  none: {
    icon: 'cloud',
    label: 'Backup: off',
    desc: 'Nothing is uploaded. If you turn on backup in Settings, your logs are encrypted on this phone first and only the encrypted copy is sent.',
  },
  on: {
    icon: 'cloud',
    label: 'Backup: on',
    desc: "An encrypted copy of your daily logs is stored on our server. We can't read it. Apple Health data and app settings are not backed up.",
  },
  paused: {
    icon: 'cloud',
    label: 'Backup: not active on this phone',
    desc: 'This phone is not backing up. An encrypted copy from earlier may still be on our server until you sign in and delete it.',
  },
};

const SERVER_SEES: Record<PrivacyState, string[]> = {
  none: ['Nothing. Without backup, this phone sends our server nothing.'],
  on: [
    'Your email address.',
    "Encrypted entries it can't read: how many, how big, and when your phone sent them.",
    'Never your password, your recovery code or your keys.',
  ],
  paused: [
    'Your email address.',
    "Encrypted entries it can't read: how many, how big, and when your phone sent them.",
    'Never your password, your recovery code or your keys.',
  ],
};

const LOSS_WARNING =
  'If you lose both your password and your recovery code, nobody can recover your backup.';

export function privacyCopy(state: PrivacyState): PrivacyCopy {
  return {
    stores: STORES,
    where: [ON_PHONE, BACKUP_ROW[state]],
    serverSees: {
      title: 'What our server can see',
      lines: [...SERVER_SEES[state], LOSS_WARNING],
    },
    legal:
      "If we receive a legal request (subpoena, court order): if you have never turned on backup, there is nothing on our servers to hand over. If you have, we could only hand over your email address and encrypted entries we can't read.",
    deleteText:
      'You can remove everything: your cycle history, health logs and settings on this phone and, if backup is on, your backup. Deleting a backup needs a connection. Your account is deleted with it, unless another of our apps uses the same sign-in.',
  };
}

/** Every string `privacyCopy` renders for a state, flattened, for claim checks. */
export function privacyCopyText(state: PrivacyState): string {
  const c = privacyCopy(state);
  const rows = [...c.stores, ...c.where].flatMap((r) => [r.label, r.desc]);
  return [...rows, c.serverSees.title, ...c.serverSees.lines, c.legal, c.deleteText].join('\n');
}

export function wipeSheetBody(input: { signedIn: boolean; backupKnown: boolean }): string {
  if (input.signedIn) {
    return 'This erases your cycle history, health data and settings from this phone, and deletes your backup from our server. There is no undo.';
  }
  if (input.backupKnown) {
    return "You're signed out, so this only erases this phone. To delete your backup too, sign in first. There is no undo.";
  }
  return 'This erases your cycle history, health data and settings from this phone. There is no undo.';
}
