import React, { useState } from 'react';
import { Alert } from 'react-native';
import { signOutOfBackup } from '../../services/backupAccount';
import { useLogStore } from '../../store/logStore';
import { cantUnlockCopy } from '../../lib/backupFlow';
import { BACKUP_DIALOGS, CANNOT_UNLOCK_COPY } from '../../lib/backupStatus';
import { Lead, Screen, Title } from './ui';
import { BackLink } from '../common/BackLink';
import { Button, LinkButton } from '../common/Button';

interface Props {
  /** In-screen back link. Left out when the screen is a pushed stack item (the system back does it). */
  onBack?: () => void;
  /** After the user confirms: ask for a password for the new backup. */
  onReplace: (buttonLabel: string) => void;
  onLeave: () => void;
  /** Locks the host's back (system back and swipe) while signing out. */
  onBusyChange?: (busy: boolean) => void;
}

/** S8: nobody can open this backup. Replacing it needs a confirmation and a new password. */
export function CantUnlockStep({ onBack, onReplace, onLeave, onBusyChange }: Props) {
  const days = useLogStore((s) => Object.keys(s.logs).length);
  const [leaving, setLeaving] = useState(false);
  const copy = cantUnlockCopy(days);

  const confirmReplace = () => {
    Alert.alert(BACKUP_DIALOGS.replaceTitle, BACKUP_DIALOGS.replaceBody, [
      { text: BACKUP_DIALOGS.cancel, style: 'cancel' },
      { text: BACKUP_DIALOGS.replaceConfirm, style: 'destructive', onPress: () => onReplace(copy.button) },
    ]);
  };

  const notNow = async () => {
    setLeaving(true);
    onBusyChange?.(true);
    await signOutOfBackup().catch(() => undefined);
    onBusyChange?.(false);
    onLeave();
  };

  return (
    <Screen>
      {onBack && <BackLink onPress={onBack} disabled={leaving} />}
      <Title>{CANNOT_UNLOCK_COPY.title}</Title>
      <Lead>{CANNOT_UNLOCK_COPY.body}</Lead>
      <Lead>{copy.body}</Lead>
      <Button label={copy.button} onPress={confirmReplace} variant="danger" disabled={leaving} />
      <LinkButton label={CANNOT_UNLOCK_COPY.notNow} onPress={() => void notNow()} disabled={leaving} />
    </Screen>
  );
}
