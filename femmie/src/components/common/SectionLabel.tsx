import React from 'react';
import { StyleSheet, Text, type StyleProp, type TextStyle } from 'react-native';
import { colors } from '../../theme/colors';
import { fontSize } from '../../theme/tokens';

interface Props {
  children: string;
  /** `small` (11 pt, letter-spaced) heads a card; `regular` (13 pt) heads a settings group. */
  size?: 'small' | 'regular';
  /** Layout only (margins). */
  style?: StyleProp<TextStyle>;
}

/** Muted upper-case label above a group of rows or a card. */
export function SectionLabel({ children, size = 'small', style }: Props) {
  return (
    <Text style={[styles.base, size === 'small' ? styles.small : styles.regular, style]} accessibilityRole="header">
      {children}
    </Text>
  );
}

const styles = StyleSheet.create({
  base: { fontWeight: '700', color: colors.textMuted, textTransform: 'uppercase' },
  small: { fontSize: fontSize.caption, letterSpacing: 0.8 },
  regular: { fontSize: fontSize.small },
});
