import React from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { colors } from '../../theme/colors';
import { MIN_TAP_TARGET, fontSize, radius, spacing } from '../../theme/tokens';

interface ButtonProps {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'link' | 'danger';
  disabled?: boolean;
  /** Shows a spinner next to the label and blocks presses. */
  busy?: boolean;
  /** 44 pt tall instead of 50. */
  compact?: boolean;
  /** Soft glow under the button (the welcome screen and the Today button). Primary only. */
  shadow?: boolean;
  /** Read by screen readers when the spoken name differs from the visible label. */
  accessibilityLabel?: string;
  /** Layout only (margins, alignment). */
  style?: StyleProp<ViewStyle>;
}

/**
 * The one button of the app. `primary` is the pink call to action (`actionFill`, white text):
 * one per screen. Pass `disabled` instead of hiding it.
 */
export function Button({
  label,
  onPress,
  variant = 'primary',
  disabled,
  busy,
  compact,
  shadow,
  accessibilityLabel,
  style,
}: ButtonProps) {
  const off = disabled || busy;
  const filled = variant === 'primary';
  return (
    <TouchableOpacity
      style={[
        styles.button,
        compact && styles.compact,
        variant === 'primary' && styles.primary,
        variant === 'secondary' && styles.secondary,
        variant === 'danger' && styles.danger,
        filled && shadow && styles.shadow,
        disabled && !busy && styles.disabled,
        style,
      ]}
      onPress={onPress}
      disabled={off}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: !!off, busy: !!busy }}
    >
      {busy ? (
        <ActivityIndicator color={filled ? colors.textLight : colors.textSecondary} style={styles.spinner} />
      ) : null}
      <Text
        style={[
          styles.text,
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

const styles = StyleSheet.create({
  button: {
    minHeight: 50,
    borderRadius: radius.control,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
  },
  compact: { minHeight: MIN_TAP_TARGET },
  primary: { backgroundColor: colors.actionFill },
  secondary: { borderWidth: 1.5, borderColor: colors.border, backgroundColor: colors.surface },
  danger: { borderWidth: 1.5, borderColor: colors.danger, backgroundColor: colors.surface },
  shadow: {
    shadowColor: colors.actionFill,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
  },
  disabled: { opacity: 0.45 },
  spinner: { marginRight: spacing.sm },
  text: { fontSize: fontSize.body, fontWeight: '600', color: colors.text, textAlign: 'center' },
  primaryText: { fontSize: fontSize.button, fontWeight: '700', color: colors.textLight },
  linkText: { color: colors.link },
  dangerText: { color: colors.danger },
});
