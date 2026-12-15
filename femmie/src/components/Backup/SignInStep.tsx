import React, { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { legacySignIn, signInToBackup } from '../../services/backupAccount';
import { useBackupStore } from '../../store/backupStore';
import { useLogStore } from '../../store/logStore';
import {
  canSubmitSignIn,
  errorLine,
  restoredCopy,
  showLegacyLink,
  signInNotices,
  signInProgressLabel,
  type BackupStep,
} from '../../lib/backupFlow';
import { isEmailShape } from '../../lib/backupInput';
import { canSubmitWithConsent } from '../../lib/backupConsent';
import { BACKUP_ERRORS, SIGN_IN_COPY } from '../../lib/backupStatus';
import { colors } from '../../theme/colors';
import { fontSize, radius, spacing } from '../../theme/tokens';
import { ConsentHint, ConsentRow, ErrorLine, Field, InfoCard, Lead, Screen, Title } from './ui';
import { Button } from '../common/Button';
import { nextStep } from './nextStep';
import { useBackupAction } from './useBackupAction';
import { useConsentSwitch } from './useConsentSwitch';

interface Props {
  onNext: (step: BackupStep | null) => void;
  onBusyChange: (busy: boolean) => void;
}

/** S5: sign in to an existing backup, with progress while it unlocks and restores. */
export function SignInStep({ onNext, onBusyChange }: Props) {
  const storedEmail = useBackupStore((s) => s.email);
  const progress = useBackupStore((s) => s.progress);
  const logs = useLogStore((s) => s.logs);
  const [email, setEmail] = useState(storedEmail ?? '');
  const [password, setPassword] = useState('');
  const [badEmail, setBadEmail] = useState(false);
  const { busy, error, run } = useBackupAction(onBusyChange);
  const consent = useConsentSwitch();

  useEffect(() => () => setPassword(''), []);

  const notices = useMemo(() => {
    const all = Object.values(logs);
    return signInNotices(
      all.length > 0,
      all.some((l) => l.seeded),
    );
  }, [logs]);

  const attempt = async (call: typeof signInToBackup) => {
    // Email shape only: any password must reach the server so E3 and E12 behave.
    setBadEmail(!isEmailShape(email));
    if (!isEmailShape(email) || !consent.on) return;
    const undoConsent = consent.record();
    const result = await run(() => call({ email, password }));
    if (!result) undoConsent();
    else onNext(nextStep(result));
  };

  const line = badEmail ? BACKUP_ERRORS.invalidEmail : error ? errorLine(error) : null;

  return (
    <Screen>
      <Title>{SIGN_IN_COPY.title}</Title>
      <Lead>{SIGN_IN_COPY.body}</Lead>
      {notices.length > 0 && <InfoCard lines={notices} />}
      <Field
        label={SIGN_IN_COPY.email}
        value={email}
        onChangeText={setEmail}
        editable={!busy}
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        textContentType="username"
        autoComplete="email"
      />
      <Field
        label={SIGN_IN_COPY.password}
        value={password}
        onChangeText={setPassword}
        editable={!busy}
        secureTextEntry
        autoCapitalize="none"
        autoCorrect={false}
        textContentType="password"
        autoComplete="current-password"
      />
      <ConsentRow on={consent.on} onChange={consent.setOn} disabled={busy} />
      <ErrorLine>{line}</ErrorLine>
      <Button
        label={busy ? signInProgressLabel(progress) : SIGN_IN_COPY.button}
        onPress={() => void attempt(signInToBackup)}
        disabled={!canSubmitWithConsent(canSubmitSignIn(email, password, busy), consent.on)}
        busy={busy}
      />
      <ConsentHint on={consent.on} />
      {showLegacyLink(error) && !busy && (
        <View style={styles.legacy}>
          <Text style={styles.legacyPrompt}>{SIGN_IN_COPY.legacyPrompt}</Text>
          <Button
            label={SIGN_IN_COPY.legacyLink}
            onPress={() => void attempt(legacySignIn)}
            variant="link"
            compact
            disabled={!canSubmitWithConsent(canSubmitSignIn(email, password, busy), consent.on)}
          />
          <Text style={[styles.legacyPrompt, styles.legacyNote]}>{SIGN_IN_COPY.legacyNote}</Text>
        </View>
      )}
    </Screen>
  );
}

/** The success view of S5 (also after "Turn on backup" signed in to an existing backup). */
export function RestoredStep({ days, onDone }: { days: number; onDone: () => void }) {
  const copy = restoredCopy(days);
  return (
    <Screen>
      <View style={styles.done}>
        <Text style={styles.doneTitle} accessibilityRole="header">
          {copy.title}
        </Text>
        <Text style={styles.doneBody}>{copy.body}</Text>
      </View>
      <Button label={SIGN_IN_COPY.doneButton} onPress={onDone} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  legacy: { alignItems: 'center', gap: 0 },
  legacyPrompt: { fontSize: fontSize.small, color: colors.textSecondary },
  legacyNote: { textAlign: 'center' },
  done: { backgroundColor: colors.surface, borderRadius: radius.card, padding: spacing.lg, gap: spacing.xs },
  doneTitle: { fontSize: fontSize.row, fontWeight: '700', color: colors.text },
  doneBody: { fontSize: fontSize.small, color: colors.textSecondary },
});
