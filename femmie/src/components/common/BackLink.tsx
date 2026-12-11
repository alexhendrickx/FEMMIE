import React from 'react';
import { StyleSheet, Text, TouchableOpacity, type StyleProp, type ViewStyle } from 'react-native';
import { colors } from '../../theme/colors';
import { MIN_TAP_TARGET, fontSize } from '../../theme/tokens';

interface Props {
  onPress: () => void;
  /** Spoken and shown after the chevron. Defaults to "Back". */
  label?: string;
  /** Dimmed and not tappable, for example while a backup step is running. */
  disabled?: boolean;
  /** Margins and alignment only. */
  style?: StyleProp<ViewStyle>;
}

/**
 * The one back control: a chevron and "Back" in the link colour, at least 44 pt tall. Pushed views
 * in You, the Backup steps and the onboarding restore all use it. Stepper has its own icon back.
 */
export function BackLink({ onPress, label = 'Back', disabled, style }: Props) {
  return (
    <TouchableOpacity
      style={[styles.back, disabled && styles.disabled, style]}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: Boolean(disabled) }}
    >
      <Text style={styles.text}>{`‹ ${label}`}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  back: { minHeight: MIN_TAP_TARGET, justifyContent: 'center', alignSelf: 'flex-start' },
  disabled: { opacity: 0.4 },
  text: { fontSize: fontSize.body, fontWeight: '600', color: colors.link },
});
