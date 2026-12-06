import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors } from '../../theme/colors';
import { fontSize, spacing } from '../../theme/tokens';
import { LOCK_COPY } from '../../lib/appLock';
import { PrimaryButton } from '../common/PrimaryButton';

interface Props {
  /** Shows the title, the unlock button and the error line. Without it this is the shield. */
  onUnlock?: () => void;
  buttonLabel?: string;
  /** Shown under the button after a failed attempt. */
  error?: string | null;
}

/**
 * The lock screen and the privacy shield: wordmark on the background colour, nothing else.
 * It reads no store on purpose: no dates, no cycle day, no counts (specs/app-lock.md).
 * Without `onUnlock` it is the shield that covers the app in the app switcher.
 */
export function LockScreen({ onUnlock, buttonLabel = 'Unlock', error }: Props) {
  return (
    <View style={styles.root} testID={onUnlock ? 'lock-screen' : 'privacy-shield'}>
      <Text style={styles.wordmark} accessibilityRole="header">
        Femmie
      </Text>
      {onUnlock ? (
        <View style={styles.body}>
          <Text style={styles.title}>{LOCK_COPY.title}</Text>
          <PrimaryButton label={buttonLabel} onPress={onUnlock} style={styles.button} />
          {error ? (
            <Text style={styles.error} accessibilityRole="alert" accessibilityLiveRegion="polite">
              {error}
            </Text>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
    gap: spacing.xxl,
  },
  wordmark: { fontSize: fontSize.heading, fontWeight: '700', color: colors.periodConfirmed },
  body: { alignSelf: 'stretch', alignItems: 'center', gap: spacing.lg },
  title: { fontSize: fontSize.title, fontWeight: '700', color: colors.text },
  button: { alignSelf: 'stretch' },
  error: { fontSize: fontSize.small, color: colors.danger, textAlign: 'center' },
});
