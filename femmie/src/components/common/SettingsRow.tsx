import React from 'react';
import { StyleSheet, Switch, Text, TouchableOpacity, View } from 'react-native';
import { colors } from '../../theme/colors';
import { fontSize, MIN_TAP_TARGET, radius, spacing, TILE_SIZE } from '../../theme/tokens';
import type { IconName } from '../../types/icons';
import { Icon } from './Icon';

/** The tile fills in `colors`, one per hue. */
export type TileColor = 'tileRed' | 'tileBlue' | 'tileGrey' | 'tileIndigo' | 'tileGreen' | 'tileOrange';

interface BaseProps {
  label: string;
  /** One short line under the label. */
  hint?: string;
  /** The glyph in the coloured tile. */
  icon: IconName;
  tile: TileColor;
}

interface LinkProps extends BaseProps {
  /** Opens another screen or sheet; the row shows a chevron. */
  onPress: () => void;
  /** Trailing value in secondary grey, before the chevron. */
  value?: string;
}

interface SwitchProps extends BaseProps {
  /** On or off. The row shows an OS switch. */
  value: boolean;
  onValueChange: (value: boolean) => void;
  /** Greys the switch out when the setting cannot be used (the hint says why). */
  disabled?: boolean;
}

type Props = LinkProps | SwitchProps;

/**
 * One row of an inset grouped list: coloured icon tile, label, optional hint, then a chevron (with
 * an optional value) or an OS switch. Put rows inside `<Card variant="grouped">`.
 */
export function SettingsRow(props: Props) {
  const { label, hint, icon, tile } = props;
  const text = (
    <View style={styles.textWrap}>
      <Text style={styles.label}>{label}</Text>
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
    </View>
  );
  const tileView = (
    <View style={[styles.tile, { backgroundColor: colors[tile] }]}>
      <Icon name={icon} size={17} color={colors.textLight} />
    </View>
  );

  if ('onValueChange' in props) {
    return (
      <View style={styles.row}>
        {tileView}
        {text}
        <Switch
          value={props.value}
          onValueChange={props.onValueChange}
          disabled={props.disabled}
          trackColor={{ true: colors.switchTrackOn, false: colors.switchTrackOff }}
          ios_backgroundColor={colors.switchTrackOff}
          accessibilityLabel={label}
        />
      </View>
    );
  }
  return (
    <TouchableOpacity
      style={styles.row}
      onPress={props.onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={hint}
    >
      {tileView}
      {text}
      {props.value ? <Text style={styles.value}>{props.value}</Text> : null}
      <Icon name="chevron" size={14} color={colors.textMuted} />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: MIN_TAP_TARGET,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.lg,
  },
  tile: {
    width: TILE_SIZE,
    height: TILE_SIZE,
    borderRadius: radius.tile,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textWrap: { flex: 1, gap: spacing.xs },
  label: { fontSize: fontSize.row, color: colors.text },
  hint: { fontSize: fontSize.small, color: colors.textSecondary },
  value: { fontSize: fontSize.row, color: colors.textSecondary },
});
