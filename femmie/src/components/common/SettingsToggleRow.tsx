import React from 'react';
import { StyleSheet, Switch, Text, View } from 'react-native';
import { colors } from '../../theme/colors';
import { fontSize, radius } from '../../theme/tokens';

interface Props {
  label: string;
  /** One short line under the label. */
  hint?: string;
  value: boolean;
  onValueChange: (value: boolean) => void;
  /** Greys the switch out when the setting cannot be used (the hint says why). */
  disabled?: boolean;
}

/** A settings card with a label, an optional hint and an OS switch. The label is the spoken name. */
export function SettingsToggleRow({ label, hint, value, onValueChange, disabled }: Props) {
  return (
    <View style={styles.row}>
      <View style={styles.textWrap}>
        <Text style={styles.label}>{label}</Text>
        {hint ? <Text style={styles.hint}>{hint}</Text> : null}
      </View>
      <Switch
        value={value}
        onValueChange={onValueChange}
        disabled={disabled}
        trackColor={{ false: colors.border, true: colors.periodConfirmed }}
        accessibilityLabel={label}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radius.button,
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: colors.border,
  },
  textWrap: { flex: 1, paddingRight: 12, gap: 2 },
  label: { fontSize: fontSize.body, color: colors.text },
  hint: { fontSize: fontSize.small, color: colors.textSecondary },
});
