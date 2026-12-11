import React from 'react';
import { ColorValue, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { colors } from '../../theme/colors';
import { fontSize, spacing, radius } from '../../theme/tokens';
import { PHASE_LABEL } from '../../lib/cycle';
import { arcPath, type RingArcKind, type RingModel } from '../../lib/ringSegments';
import type { CyclePhase } from '../../types/cycle';

const SIZE = 260;
const STROKE = 16;
const RADIUS = (SIZE - STROKE) / 2;
const MARKER_RADIUS = 11;
/** The big number follows Dynamic Type up to this multiple, so it stays inside the ring. */
const NUMBER_MAX_SCALE = 1.2;

const PHASE_COLOR: Record<CyclePhase, ColorValue> = {
  period: colors.periodConfirmed,
  follicular: colors.today,
  fertile: colors.fertile,
  luteal: colors.textSecondary,
};

const ARC_COLOR: Record<RingArcKind, ColorValue> = {
  period: colors.periodConfirmed,
  fertile: colors.fertile,
  expected: colors.periodPredicted,
};

interface CycleRingProps {
  cycleDay: number | null;
  phase: CyclePhase | null;
  /** Segment arcs and the today marker, from `lib/ringSegments`. */
  model: RingModel;
  /** Spoken description of where she is in the cycle (`ringDescription`). */
  description: string;
  /** Days until the predicted next period (null when not predictable yet). */
  daysUntil?: number | null;
  onPress: () => void;
}

export function CycleRing({ cycleDay, phase, model, description, daysUntil, onPress }: CycleRingProps) {
  // Decision #15/#18: lead with "in N days" to the next period; fall back to the
  // cycle day + phase until there's enough history to predict.
  const hasCountdown = daysUntil !== null && daysUntil !== undefined;
  const bigValue = hasCountdown
    ? String(Math.max(0, daysUntil))
    : cycleDay !== null
      ? String(cycleDay)
      : '—';
  const caption = cycleDay === null ? null : hasCountdown ? `Cycle day ${cycleDay}` : 'Cycle day';
  const bigLabel = hasCountdown
    ? daysUntil <= 0
      ? 'period due'
      : daysUntil === 1
        ? 'day to period'
        : 'days to period'
    : phase
      ? null
      : 'No data yet';

  const markerAngle = model.marker === null ? null : (model.marker * 360 - 90) * (Math.PI / 180);

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel="Open calendar"
      accessibilityValue={{ text: description }}
      style={styles.wrapper}
    >
      <Svg width={SIZE} height={SIZE}>
        <Circle cx={SIZE / 2} cy={SIZE / 2} r={RADIUS} stroke={colors.border} strokeWidth={STROKE} fill="none" />
        {model.arcs.map((arc) => (
          <Path
            key={`${arc.kind}-${arc.start}`}
            d={arcPath(SIZE / 2, SIZE / 2, RADIUS, arc.start, arc.end)}
            stroke={ARC_COLOR[arc.kind]}
            strokeWidth={STROKE}
            strokeOpacity={arc.kind === 'expected' ? 0.35 : 1}
            strokeDasharray={arc.kind === 'expected' ? '4 6' : undefined}
            strokeLinecap={arc.kind === 'expected' ? 'butt' : 'round'}
            fill="none"
          />
        ))}
        {markerAngle !== null && (
          <Circle
            cx={SIZE / 2 + RADIUS * Math.cos(markerAngle)}
            cy={SIZE / 2 + RADIUS * Math.sin(markerAngle)}
            r={MARKER_RADIUS}
            fill={colors.surface}
            stroke={colors.today}
            strokeWidth={3}
          />
        )}
      </Svg>
      <View style={styles.centerOverlay} pointerEvents="none">
        {caption !== null && <Text style={styles.caption}>{caption}</Text>}
        <Text style={styles.number} maxFontSizeMultiplier={NUMBER_MAX_SCALE}>{bigValue}</Text>
        {bigLabel !== null && <Text style={styles.label}>{bigLabel}</Text>}
        {phase !== null && (
          <View style={styles.chip}>
            <View style={[styles.chipDot, { backgroundColor: PHASE_COLOR[phase] }]} />
            <Text style={styles.chipText}>{PHASE_LABEL[phase]}</Text>
          </View>
        )}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    width: SIZE,
    height: SIZE,
    alignSelf: 'center',
  },
  centerOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  caption: { fontSize: fontSize.body, fontWeight: '600', color: colors.textSecondary },
  number: {
    fontSize: 64,
    lineHeight: 70,
    fontWeight: '800',
    letterSpacing: -1,
    color: colors.text,
    fontFamily: Platform.select({ ios: 'ui-rounded', default: undefined }),
  },
  label: { fontSize: fontSize.body, fontWeight: '600', color: colors.textSecondary },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
    marginTop: spacing.sm,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.md - 2,
    borderRadius: radius.button,
    backgroundColor: colors.background,
  },
  chipDot: { width: 8, height: 8, borderRadius: radius.sm },
  chipText: { fontSize: fontSize.small, fontWeight: '600', color: colors.textSecondary },
});
