import React from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { colors } from '../../theme/colors';
import { GROUPED_ROW_INSET, radius, spacing } from '../../theme/tokens';

interface Props {
  children: React.ReactNode;
  /**
   * `plain` is a padded white card with a light shadow. `grouped` is an inset grouped list: white,
   * rounded, no padding, a hairline between children inset past the icon tile (`SettingsRow`).
   */
  variant?: 'plain' | 'grouped';
  /** Plain only: pad the sides and leave the top and bottom to the rows inside (Health). */
  rows?: boolean;
  /** Layout only (margins). */
  style?: StyleProp<ViewStyle>;
}

/** The one white card: a block of content or a grouped list of rows. */
export function Card({ children, variant = 'plain', rows = false, style }: Props) {
  if (variant === 'grouped') {
    const items = React.Children.toArray(children);
    return (
      <View style={[styles.grouped, style]}>
        {items.map((child, i) => (
          <React.Fragment key={i}>
            {i > 0 ? <View style={styles.separator} /> : null}
            {child}
          </React.Fragment>
        ))}
      </View>
    );
  }
  return <View style={[styles.plain, rows ? styles.rows : styles.padded, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  plain: {
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    shadowColor: colors.shadow,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  padded: { padding: spacing.lg, gap: spacing.md },
  rows: { paddingHorizontal: spacing.lg },
  grouped: { backgroundColor: colors.surface, borderRadius: radius.card, overflow: 'hidden' },
  separator: {
    height: StyleSheet.hairlineWidth,
    marginLeft: GROUPED_ROW_INSET,
    backgroundColor: colors.border,
  },
});
