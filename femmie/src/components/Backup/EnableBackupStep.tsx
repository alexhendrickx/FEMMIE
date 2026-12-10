import React, { useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { enableBackup, finishSetup, replaceBackup } from '../../services/backupAccount';
import { useBackupStore } from '../../store/backupStore';
import {
  canSubmitEnable,
  errorLine,
  validateEnable,
  type BackupStep,
  type EnableMode,
} from '../../lib/backupFlow';
import { canSubmitWithConsent } from '../../lib/backupConsent';
import { ENABLE_COPY, FINISH_COPY } from '../../lib/backupStatus';
import { ConsentHint, ConsentRow, ErrorLine, Field, InfoCard, Lead, Notice, ReadOnlyField, Screen, Title } from './ui';
import { BackLink } from '../common/BackLink';
import { Button, LinkButton } from '../common/Button';
import { nextStep } from './nextStep';
import { useBackupAction } from './useBackupAction';
import { useConsentSwitch } from './useConsentSwitch';

interface Props {
  mode: EnableMode;
  /** Label of the submit button in `replace` mode (the S8 button the user chose). */
  submitLabel?: string;
  onNext: (step: BackupStep | null) => void;
  onHaveBackup?: () => void;
  /** Shows an in-screen back link (left out in a stack, where the system back does it) (the `replace` form returns to S8). */
  onBack?: () => void;
  onBusyChange: (busy: boolean) => void;
}

const CALL = { enable: enableBackup, finish: finishSetup, replace: replaceBackup } as const;

/** S2 (turn on), its "Finish setup" variant, and the new-password form of S8. */
export function EnableBackupStep({ mode, submitLabel, onNext, onHaveBackup, onBack, onBusyChange }: Props) {
  const { session } = useAuth();
  const storedEmail = useBackupStore((s) => s.email);
  const fixedEmail = mode === 'enable' ? null : (storedEmail ?? session?.email ?? '');
  const [typedEmail, setTypedEmail] = useState(storedEmail ?? '');
  const [password, setPassword] = useState('');
  const [repeat, setRepeat] = useState('');
  const [invalid, setInvalid] = useState<ReturnType<typeof validateEnable>>(null);
  const { busy, error, run } = useBackupAction(onBusyChange);
  const consent = useConsentSwitch();

  // Passwords live in state only while this screen is up.
  useEffect(
    () => () => {
      setPassword('');
      setRepeat('');
    },
    [],
  );

  const email = fixedEmail ?? typedEmail;
  const fields = { email, password, repeat };
  const finish = mode === 'finish';

  const submit = async () => {
    const problem = validateEnable(mode, fields);
    setInvalid(problem);
    if (problem || !consent.on) return;
    const undoConsent = consent.record();
    const result = await run(() => CALL[mode]({ email, password }));
    if (!result) undoConsent();
    else onNext(nextStep(result));
  };

  const line = invalid ? errorLine(invalid) : error ? errorLine(error, mode) : null;
  const working = ENABLE_COPY.working;
  const label = finish ? FINISH_COPY.button : (submitLabel ?? ENABLE_COPY.button);

  return (
    <Screen>
      {onBack && <BackLink onPress={onBack} disabled={busy} />}
      <Title>{finish ? FINISH_COPY.title : ENABLE_COPY.title}</Title>
      {!finish && <Lead>{ENABLE_COPY.intro}</Lead>}
      {!finish && <InfoCard lines={ENABLE_COPY.points} />}
      {fixedEmail !== null ? (
        <ReadOnlyField label={ENABLE_COPY.email} value={fixedEmail} />
      ) : (
        <Field
          label={ENABLE_COPY.email}
          value={typedEmail}
          onChangeText={setTypedEmail}
          editable={!busy}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          textContentType="username"
          autoComplete="email"
        />
      )}
      <Field
        label={finish ? FINISH_COPY.password : ENABLE_COPY.password}
        helper={finish ? FINISH_COPY.helper : ENABLE_COPY.passwordHelper}
        value={password}
        onChangeText={setPassword}
        editable={!busy}
        secureTextEntry
        autoCapitalize="none"
        autoCorrect={false}
        textContentType={finish ? 'password' : 'newPassword'}
        autoComplete={finish ? 'current-password' : 'new-password'}
      />
      {!finish && (
        <Field
          label={ENABLE_COPY.repeat}
          value={repeat}
          onChangeText={setRepeat}
          editable={!busy}
          secureTextEntry
          autoCapitalize="none"
          autoCorrect={false}
          textContentType="newPassword"
          autoComplete="new-password"
        />
      )}
      {!finish && <Notice>{ENABLE_COPY.notice}</Notice>}
      <ConsentRow on={consent.on} onChange={consent.setOn} disabled={busy} />
      <ErrorLine>{line}</ErrorLine>
      <Button
        label={busy ? working : label}
        onPress={() => void submit()}
        disabled={!canSubmitWithConsent(canSubmitEnable(mode, fields, busy), consent.on)}
        busy={busy}
      />
      <ConsentHint on={consent.on} />
      {mode === 'enable' && onHaveBackup && (
        <LinkButton label={ENABLE_COPY.haveBackup} onPress={onHaveBackup} disabled={busy} />
      )}
    </Screen>
  );
}
