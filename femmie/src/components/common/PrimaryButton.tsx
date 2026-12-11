import React from 'react';
import { StyleSheet, Text, TouchableOpacity, type StyleProp, type ViewStyle } from 'react-native';
import { colors } from '../../theme/colors';
import { fontSize, radius } from '../../theme/tokens';

interface Props {
  label: string;
  onPress: () => void;
  /** Greys the button out and blocks presses. */
  disabled?: boolean;
  /** Soft pink glow under the button (the welcome screen). */
  shadow?: boolean;
  /** Read by screen readers when the spoken name differs from the visible label. */
  accessibilityLabel?: string;
  /** Layout only (margins, alignment). */
  style?: StyleProp<ViewStyle>;
}

/** The full-width pink call to action at the foot of a screen. One per screen. */
export function PrimaryButton({ label, onPress, disabled, shadow, accessibilityLabel, style }: Props) {
  return (
    <TouchableOpacity
      style={[styles.btn, shadow && styles.shadow, disabled && styles.disabled, style]}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled: !!disabled }}
    >
      <Text style={styles.text}>{label}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  btn: {
    backgroundColor: colors.periodConfirmed,
    borderRadius: radius.cta,
    paddingVertical: 18,
    alignItems: 'center',
  },
  shadow: {
    shadowColor: colors.periodConfirmed,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
  },
  disabled: { backgroundColor: colors.textMuted, opacity: 0.5 },
  text: { color: colors.textLight, fontSize: fontSize.button, fontWeight: '700' },
});
