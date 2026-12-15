import React, { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Easing } from 'react-native';
import Svg, { Circle, G, Path } from 'react-native-svg';
import { colors } from '../../theme/colors';

const SIZE = 132;
const CENTER = SIZE / 2;
const RADIUS = 56;
const STROKE = 12;
const RING_LENGTH = 2 * Math.PI * RADIUS;
const CHECK_PATH = 'M44 67l15 15 30-32';
const CHECK_LENGTH = 66; // 21.2 + 43.9, a hair over so the cap is never clipped
const DRAW_MS = 600;

const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const AnimatedPath = Animated.createAnimatedComponent(Path);

/**
 * The done mark: a check that draws itself inside a ring (about 600 ms). Under Reduce Motion it
 * shows complete at once. Colours: `link` on a soft track, the same value as the call to action.
 */
export function LoggedCheck() {
  const [progress] = useState(() => new Animated.Value(0));

  useEffect(() => {
    let cancelled = false;
    let animation: Animated.CompositeAnimation | null = null;
    AccessibilityInfo.isReduceMotionEnabled()
      .catch(() => false)
      .then((reduce) => {
        if (cancelled) return;
        if (reduce) {
          progress.setValue(1);
          return;
        }
        animation = Animated.timing(progress, {
          toValue: 1,
          duration: DRAW_MS,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: false, // SVG props are not native-driven
        });
        animation.start();
      });
    return () => {
      cancelled = true;
      animation?.stop();
    };
  }, [progress]);

  const ringOffset = progress.interpolate({
    inputRange: [0, 0.65],
    outputRange: [RING_LENGTH, 0],
    extrapolate: 'clamp',
  });
  const checkOffset = progress.interpolate({
    inputRange: [0.5, 1],
    outputRange: [CHECK_LENGTH, 0],
    extrapolate: 'clamp',
  });

  return (
    <Svg
      width={SIZE}
      height={SIZE}
      viewBox={`0 0 ${SIZE} ${SIZE}`}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Circle cx={CENTER} cy={CENTER} r={RADIUS} fill="none" stroke={colors.noticeBackground} strokeWidth={STROKE} />
      <G rotation={-90} origin={`${CENTER}, ${CENTER}`}>
        <AnimatedCircle
          cx={CENTER}
          cy={CENTER}
          r={RADIUS}
          fill="none"
          stroke={colors.link}
          strokeWidth={STROKE}
          strokeLinecap="round"
          strokeDasharray={RING_LENGTH}
          strokeDashoffset={ringOffset}
        />
      </G>
      <AnimatedPath
        d={CHECK_PATH}
        fill="none"
        stroke={colors.link}
        strokeWidth={8}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeDasharray={CHECK_LENGTH}
        strokeDashoffset={checkOffset}
      />
    </Svg>
  );
}
