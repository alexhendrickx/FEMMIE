import React, { useEffect, useState } from 'react';
import { StyleSheet } from 'react-native';
import { unlockWithRecoveryCode } from '../../services/backupAccount';
import {
  canSubmitRecoveryCode,
  errorLine,
  formatRecoveryInput,
  type BackupStep,
} from '../../lib/backupFlow';
import { RECOVERY_ENTRY_COPY } from '../../lib/backupStatus';
import { ErrorLine, Field, Lead, Screen, Title, monoFont } from './ui';
import { BackLink } from '../common/BackLink';
import { Button, LinkButton } from '../common/Button';
import { nextStep } from './nextStep';
import { useBackupAction } from './useBackupAction';
import { fontSize } from '../../theme/tokens';

interface Props {
  onNext: (step: BackupStep | null) => void;
  /** In-screen back link. Left out when the screen is a pushed stack item (the system back does it). */
  onBack?: () => void;
  onNoCode: () => void;
  onBusyChange: (busy: boolean) => void;
}

/** S7: capitals, with dashes added while typing. */
export function RecoveryCodeEntryStep({ onNext, onBack, onNoCode, onBusyChange }: Props) {
  const [code, setCode] = useState('');
  const { busy, error, run } = useBackupAction(onBusyChange);

  useEffect(() => () => setCode(''), []);

  const submit = async () => {
    const result = await run(() => unlockWithRecoveryCode(code));
    if (result) onNext(nextStep(result));
  };

  return (
    <Screen>
      {onBack && <BackLink onPress={onBack} disabled={busy} />}
      <Title>{RECOVERY_ENTRY_COPY.title}</Title>
      <Lead>{RECOVERY_ENTRY_COPY.body}</Lead>
      <Field
        label="Recovery code"
        value={code}
        onChangeText={(text) => setCode(formatRecoveryInput(text))}
        placeholder={RECOVERY_ENTRY_COPY.placeholder}
        editable={!busy}
        style={styles.code}
        autoCapitalize="characters"
        autoCorrect={false}
        spellCheck={false}
        autoComplete="off"
        textContentType="none"
        maxLength={29}
      />
      <ErrorLine>{error ? errorLine(error) : null}</ErrorLine>
      <Button
        label={RECOVERY_ENTRY_COPY.button}
        onPress={() => void submit()}
        disabled={!canSubmitRecoveryCode(code, busy)}
        busy={busy}
      />
      <LinkButton label={RECOVERY_ENTRY_COPY.noCode} onPress={onNoCode} disabled={busy} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  code: { fontFamily: monoFont, fontSize: fontSize.body, minHeight: 48 },
});
