import React from 'react';
import { ColorValue, Platform, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { SymbolView } from 'expo-symbols';
import { colors } from '../../theme/colors';
import { SF_SYMBOLS, SVG_PATHS } from '../../theme/iconGlyphs';
import type { IconName } from '../../types/icons';

interface IconProps {
  name: IconName;
  /** Width and height in points. */
  size?: number;
  /** Any colour from `colors`. */
  color?: ColorValue;
}

/**
 * The one icon block (D-037). iOS draws the SF Symbol; Android, and any icon SF Symbols has no
 * match for, draws the line SVG. Decorative: the control that holds it carries the label.
 */
export function Icon({ name, size = 24, color = colors.text }: IconProps) {
  const symbol = SF_SYMBOLS[name];
  const svg = (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={1.9}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <Path d={SVG_PATHS[name]} />
    </Svg>
  );
  const drawing =
    Platform.OS === 'ios' && symbol ? (
      <SymbolView name={symbol} size={size} tintColor={color} resizeMode="scaleAspectFit" fallback={svg} />
    ) : (
      svg
    );
  return (
    <View
      style={{ width: size, height: size }}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {drawing}
    </View>
  );
}
