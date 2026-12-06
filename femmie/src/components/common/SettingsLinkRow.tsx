import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { colors } from '../../theme/colors';
import { fontSize, MIN_TAP_TARGET, radius, spacing } from '../../theme/tokens';

interface Props {
  label: string;
  /** One short line under the label. */
  hint?: string;
  onPress: () => void;
}

/** A settings card that opens another screen or sheet: label, optional hint and a chevron. */
export function SettingsLinkRow({ label, hint, onPress }: Props) {
  return (
    <TouchableOpacity
      style={styles.row}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={hint}
    >
      <View style={styles.textWrap}>
        <Text style={styles.label}>{label}</Text>
        {hint ? <Text style={styles.hint}>{hint}</Text> : null}
      </View>
      <Text style={styles.chevron} accessibilityElementsHidden importantForAccessibility="no">
        ›
      </Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    minHeight: MIN_TAP_TARGET,
    backgroundColor: colors.surface,
    borderRadius: radius.button,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  textWrap: { flex: 1, paddingRight: spacing.md, gap: 2 },
  label: { fontSize: fontSize.body, color: colors.text },
  hint: { fontSize: fontSize.small, color: colors.textSecondary },
  chevron: { fontSize: fontSize.title, color: colors.textMuted },
});
