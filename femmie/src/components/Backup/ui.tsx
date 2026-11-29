import React from 'react';
import {
  ActivityIndicator,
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

/** Scrolling page that keeps the focused field above the keyboard. */
export function Screen({ children }: { children: React.ReactNode }) {
  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        style={styles.flex}
        contentContainerStyle={styles.screen}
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
        placeholderTextColor={colors.textMuted}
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

interface ButtonProps {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'link' | 'danger';
  disabled?: boolean;
  /** Shows a spinner next to the label and blocks presses. */
  busy?: boolean;
  compact?: boolean;
}

export function Button({ label, onPress, variant = 'primary', disabled, busy, compact }: ButtonProps) {
  const off = disabled || busy;
  const filled = variant === 'primary';
  return (
    <TouchableOpacity
      style={[
        styles.button,
        compact && styles.buttonCompact,
        variant === 'primary' && styles.primary,
        variant === 'secondary' && styles.secondary,
        variant === 'danger' && styles.dangerButton,
        variant === 'link' && styles.linkButton,
        disabled && !busy && styles.disabled,
      ]}
      onPress={onPress}
      disabled={off}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!off, busy: !!busy }}
    >
      {busy ? (
        <ActivityIndicator color={filled ? colors.textLight : colors.textSecondary} style={styles.spinner} />
      ) : null}
      <Text
        style={[
          styles.buttonText,
          filled && styles.primaryText,
          variant === 'link' && styles.linkText,
          variant === 'danger' && styles.dangerText,
        ]}
      >
        {label}
      </Text>
    </TouchableOpacity>
  );
}

/** Text link, at least 44 pt tall. */
export function LinkButton({ label, onPress, disabled }: { label: string; onPress: () => void; disabled?: boolean }) {
  return <Button label={label} onPress={onPress} variant="link" disabled={disabled} compact />;
}

export function BackLink({ label, onPress, disabled }: { label: string; onPress: () => void; disabled?: boolean }) {
  return (
    <TouchableOpacity
      style={styles.backLink}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <Text style={styles.linkText}>{`‹ ${label}`}</Text>
    </TouchableOpacity>
  );
}

/**
 * The art. 9 consent row: a native switch, what it means, and a link to the policy. The
 * whole row toggles; the link sits below it so a screen reader can reach both.
 */
export function ConsentRow({ on, onChange, disabled }: { on: boolean; onChange: (on: boolean) => void; disabled?: boolean }) {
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
  screen: { padding: 20, paddingBottom: 40, gap: 16 },
  title: { fontSize: 28, fontWeight: '700', color: colors.text },
  lead: { fontSize: 15, lineHeight: 21, color: colors.textSecondary },
  infoCard: {
    backgroundColor: colors.surface,
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 16,
    gap: 10,
  },
  small: { fontSize: 13, lineHeight: 18, color: colors.textSecondary },
  notice: {
    fontSize: 13,
    lineHeight: 18,
    color: colors.text,
    backgroundColor: colors.noticeBackground,
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 12,
    overflow: 'hidden',
  },
  error: { fontSize: 13, lineHeight: 18, fontWeight: '600', color: colors.danger },
  field: { gap: 4 },
  label: { fontSize: 13, fontWeight: '600', color: colors.text },
  input: {
    minHeight: 46,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    fontSize: 16,
    color: colors.text,
    backgroundColor: colors.surface,
  },
  readOnly: { justifyContent: 'center', backgroundColor: colors.background },
  readOnlyText: { fontSize: 16, color: colors.textSecondary },
  button: {
    minHeight: 50,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  buttonCompact: { minHeight: 44 },
  primary: { backgroundColor: colors.periodConfirmed },
  secondary: { borderWidth: 1.5, borderColor: colors.border, backgroundColor: colors.surface },
  dangerButton: { borderWidth: 1.5, borderColor: colors.danger, backgroundColor: colors.surface },
  linkButton: { backgroundColor: 'transparent' },
  disabled: { opacity: 0.45 },
  spinner: { marginRight: 8 },
  buttonText: { fontSize: 15, fontWeight: '600', color: colors.text, textAlign: 'center' },
  primaryText: { fontSize: 16, color: colors.textLight },
  linkText: { fontSize: 15, fontWeight: '600', color: colors.link },
  dangerText: { color: colors.danger },
  consent: { backgroundColor: colors.surface, borderRadius: 14, paddingTop: 12, paddingHorizontal: 14, gap: 2 },
  consentRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, minHeight: 44 },
  consentText: { flex: 1, gap: 4 },
  consentTitle: { fontSize: 15, fontWeight: '600', color: colors.text },
  consentLink: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' },
  consentHint: { fontSize: 12, color: colors.textMuted, textAlign: 'center' },
  backLink: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' },
});
