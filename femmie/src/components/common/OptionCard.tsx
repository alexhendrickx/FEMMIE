import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors } from '../../theme/colors';
import { MIN_TAP_TARGET, fontSize, radius, spacing } from '../../theme/tokens';
import type { IconName } from '../../types/icons';
import { Icon } from './Icon';

interface OptionCardProps {
  label: string;
  selected: boolean;
  onPress: () => void;
  /** `card`: a large answer row with an icon tile and a check. `chip`: a wrapping text-only toggle. */
  variant?: 'card' | 'chip';
  /** The icon in the tile. `card` only. */
  icon?: IconName;
  /** Read by screen readers when the spoken name differs from the visible label. */
  accessibilityLabel?: string;
}

const TILE = 40;
const CHECK = 24;

/**
 * One answer in the daily log. The `card` variant is a single choice (tap, then the step moves on);
 * the `chip` variant is a toggle (several can be picked). Picked: the action colour on the border.
 */
export function OptionCard({
  label,
  selected,
  onPress,
  variant = 'card',
  icon,
  accessibilityLabel,
}: OptionCardProps) {
  const chip = variant === 'chip';
  return (
    <Pressable
      onPress={onPress}
      style={[
        chip ? styles.chip : styles.card,
        selected && (chip ? styles.chipSelected : styles.cardSelected),
      ]}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ selected }}
    >
      {!chip && icon ? (
        <View style={[styles.tile, selected && styles.tileSelected]}>
          <Icon name={icon} size={24} color={selected ? colors.textLight : colors.text} />
        </View>
      ) : null}
      <Text style={[chip ? styles.chipLabel : styles.cardLabel, chip && selected && styles.chipLabelSelected]}>
        {label}
      </Text>
      {!chip ? (
        <View style={[styles.check, selected && styles.checkSelected]}>
          {selected ? <Icon name="check" size={14} color={colors.textLight} /> : null}
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: radius.cta,
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  cardSelected: { borderColor: colors.actionFill },
  tile: {
    width: TILE,
    height: TILE,
    borderRadius: TILE / 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
  },
  tileSelected: { backgroundColor: colors.actionFill },
  cardLabel: { flex: 1, fontSize: fontSize.option, fontWeight: '600', color: colors.text },
  check: {
    width: CHECK,
    height: CHECK,
    borderRadius: CHECK / 2,
    borderWidth: 2,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkSelected: { borderColor: colors.actionFill, backgroundColor: colors.actionFill },
  chip: {
    minHeight: MIN_TAP_TARGET,
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    borderRadius: MIN_TAP_TARGET / 2,
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  chipSelected: { borderColor: colors.actionFill, backgroundColor: colors.noticeBackground },
  chipLabel: { fontSize: fontSize.button, fontWeight: '600', color: colors.text },
  chipLabelSelected: { color: colors.link },
});
