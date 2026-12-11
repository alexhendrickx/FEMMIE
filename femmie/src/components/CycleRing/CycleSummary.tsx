import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { CycleRing } from './CycleRing';
import { PredictionLine, type CycleSummaryState } from './PredictionLine';
import { spacing } from '../../theme/tokens';
import { useLogStore } from '../../store/logStore';
import { todayISO } from '../CycleCalendar/utils';
import {
  cycleLengths,
  cyclePhase,
  currentCycleDay,
  daysBetween,
  extractPeriodStarts,
  predictNextPeriod,
  predictFromCycleLength,
  PHASE_LABEL,
} from '../../lib/cycle';
import { buildRing, ringDescription } from '../../lib/ringSegments';

const DEFAULT_AVG_LENGTH = 28;

interface CycleSummaryProps {
  onPressRing: () => void;
}

export function CycleSummary({ onPressRing }: CycleSummaryProps) {
  const logs = useLogStore((s) => s.logs);
  const cycleLengthPref = useLogStore((s) => s.cycleLengthPref);

  const derived = useMemo(() => {
    const logList = Object.values(logs);
    const starts = extractPeriodStarts(logList);
    const today = todayISO();

    const cycleDay = currentCycleDay(starts, today);
    const lengths = cycleLengths(starts);
    const avgLength =
      lengths.length > 0
        ? lengths.reduce((a, b) => a + b, 0) / lengths.length
        : cycleLengthPref || DEFAULT_AVG_LENGTH;
    const phase = cycleDay !== null ? cyclePhase(cycleDay, avgLength) : null;

    // Statistical prediction once there's enough history; otherwise bootstrap from
    // the user's stated cycle length so the ring shows a countdown from day one.
    const stat = predictNextPeriod(starts, today);
    const prediction =
      stat.mostLikely === undefined && starts.length > 0
        ? predictFromCycleLength(starts[starts.length - 1], cycleLengthPref || DEFAULT_AVG_LENGTH, today)
        : stat;
    const daysUntil =
      prediction.mostLikely !== undefined
        ? daysBetween(today, prediction.mostLikely)
        : null;

    let state: CycleSummaryState;
    if (cycleDay === null) {
      state = 'empty';
    } else if (prediction.windowEnd !== undefined && today > prediction.windowEnd) {
      state = 'overdue';
    } else {
      state = 'normal';
    }

    const ring = buildRing({
      lastStart: starts.length > 0 ? starts[starts.length - 1] : null,
      cycleDay,
      avgLength,
      windowStart: prediction.windowStart,
      windowEnd: prediction.windowEnd,
    });
    const description = ringDescription(cycleDay, avgLength, phase ? PHASE_LABEL[phase] : null);

    return { cycleDay, phase, ring, description, state, prediction, daysUntil };
  }, [logs, cycleLengthPref]);

  return (
    <View style={styles.container}>
      <CycleRing
        cycleDay={derived.cycleDay}
        phase={derived.phase}
        model={derived.ring}
        description={derived.description}
        daysUntil={derived.daysUntil}
        onPress={onPressRing}
      />
      <PredictionLine state={derived.state} prediction={derived.prediction} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingTop: spacing.sm,
    paddingHorizontal: spacing.xl,
    gap: spacing.md,
  },
});
