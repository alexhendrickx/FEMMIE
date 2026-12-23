import React from 'react';
import {
  KeyboardAvoidingView,
  Linking,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  type TextInputProps,
} from 'react-native';
import { CONSENT_COPY } from '../../lib/backupStatus';
import { PRIVACY_POLICY_URL, showConsentHint } from '../../lib/backupConsent';
import { colors } from '../../theme/colors';
import { spacing, fontSize, radius } from '../../theme/tokens';

/** Scrolling page that keeps the focused field above the keyboard. */
export function Screen({ children }: { children: React.ReactNode }) {
  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        style={styles.flex}
        contentContainerStyle={styles.screen}
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
      >
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

export function Title({ children }: { children: string }) {
  return (
    <Text style={styles.title} accessibilityRole="header">
      {children}
    </Text>
  );
}

export function Lead({ children }: { children: string }) {
  return <Text style={styles.lead}>{children}</Text>;
}

/** White card with muted small print (the "three lines" of S2, the kept-logs note of S5). */
export function InfoCard({ lines }: { lines: readonly string[] }) {
  return (
    <View style={styles.infoCard}>
      {lines.map((line) => (
        <Text key={line} style={styles.small}>
          {line}
        </Text>
      ))}
    </View>
  );
}

export function Notice({ children }: { children: string }) {
  return <Text style={styles.notice}>{children}</Text>;
}

export function ErrorLine({ children }: { children: string | null }) {
  if (!children) return null;
  return (
    <Text style={styles.error} accessibilityRole="alert" accessibilityLiveRegion="polite">
      {children}
    </Text>
  );
}

interface FieldProps extends TextInputProps {
  label: string;
  helper?: string;
}

export function Field({ label, helper, style, ...input }: FieldProps) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        style={[styles.input, style]}
        placeholderTextColor={colors.textDisabled}
        accessibilityLabel={label}
        {...input}
      />
      {helper ? <Text style={styles.small}>{helper}</Text> : null}
    </View>
  );
}

/** A field that shows a value and cannot be edited (the email of Finish setup). */
export function ReadOnlyField({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <View style={[styles.input, styles.readOnly]} accessible accessibilityLabel={`${label}: ${value}`}>
        <Text style={styles.readOnlyText} numberOfLines={1}>
          {value}
        </Text>
      </View>
    </View>
  );
}

/**
 * The art. 9 consent row: a native switch, what it means, and a link to the policy. The
 * whole row toggles; the link sits below it so a screen reader can reach both.
 */
export function ConsentRow({
  on,
  onChange,
  disabled,
}: {
  on: boolean;
  onChange: (on: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <View style={styles.consent}>
      <TouchableOpacity
        style={styles.consentRow}
        onPress={() => onChange(!on)}
        disabled={disabled}
        activeOpacity={0.7}
        accessibilityRole="switch"
        accessibilityLabel={CONSENT_COPY.title}
        accessibilityHint={CONSENT_COPY.helper}
        accessibilityState={{ checked: on, disabled: !!disabled }}
      >
        <Switch
          value={on}
          onValueChange={onChange}
          disabled={disabled}
          trackColor={{ true: colors.switchTrackOn, false: colors.switchTrackOff }}
          thumbColor={colors.textLight}
          ios_backgroundColor={colors.switchTrackOff}
          accessible={false}
          importantForAccessibility="no-hide-descendants"
        />
        <View style={styles.consentText}>
          <Text style={styles.consentTitle}>{CONSENT_COPY.title}</Text>
          <Text style={styles.small}>{CONSENT_COPY.helper}</Text>
        </View>
      </TouchableOpacity>
      <TouchableOpacity
        style={styles.consentLink}
        onPress={() => void Linking.openURL(PRIVACY_POLICY_URL).catch(() => undefined)}
        accessibilityRole="link"
        accessibilityLabel={CONSENT_COPY.link}
      >
        <Text style={styles.linkText}>{CONSENT_COPY.link}</Text>
      </TouchableOpacity>
    </View>
  );
}

/** Tells why the submit button is off. Shown under the button while the switch is off. */
export function ConsentHint({ on }: { on: boolean }) {
  return showConsentHint(on) ? <Text style={styles.consentHint}>{CONSENT_COPY.hint}</Text> : null;
}

export const monoFont = Platform.select({ ios: 'Menlo', default: 'monospace' });

const styles = StyleSheet.create({
  flex: { flex: 1 },
  screen: { padding: spacing.xl, paddingBottom: 40, gap: spacing.lg },
  title: { fontSize: fontSize.heading, fontWeight: '700', color: colors.text },
  lead: { fontSize: fontSize.body, lineHeight: 21, color: colors.textSecondary },
  infoCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    gap: spacing.sm,
  },
  small: { fontSize: fontSize.small, lineHeight: 18, color: colors.textSecondary },
  notice: {
    fontSize: fontSize.small,
    lineHeight: 18,
    color: colors.text,
    backgroundColor: colors.noticeBackground,
    borderRadius: radius.md,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    overflow: 'hidden',
  },
  error: { fontSize: fontSize.small, lineHeight: 18, fontWeight: '600', color: colors.danger },
  field: { gap: spacing.xs },
  label: { fontSize: fontSize.small, fontWeight: '600', color: colors.text },
  input: {
    minHeight: 46,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    fontSize: fontSize.button,
    color: colors.text,
    backgroundColor: colors.surface,
  },
  readOnly: { justifyContent: 'center', backgroundColor: colors.background },
  readOnlyText: { fontSize: fontSize.button, color: colors.textSecondary },
  linkText: { fontSize: fontSize.body, fontWeight: '600', color: colors.link },
  consent: {
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    paddingTop: spacing.md,
    paddingHorizontal: spacing.md,
    gap: spacing.xs,
  },
  consentRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md, minHeight: 44 },
  consentText: { flex: 1, gap: spacing.xs },
  consentTitle: { fontSize: fontSize.body, fontWeight: '600', color: colors.text },
  consentLink: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' },
  consentHint: { fontSize: fontSize.caption, color: colors.textSecondary, textAlign: 'center' },
});
