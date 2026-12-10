import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors } from '../../theme/colors';
import { fontSize, spacing } from '../../theme/tokens';
import type { Prediction } from '../../types/cycle';
import { PREDICTION_COPY, fillCopy } from '../../lib/cycle';

export type CycleSummaryState = 'empty' | 'normal' | 'overdue';

interface PredictionLineProps {
  state: CycleSummaryState;
  prediction: Prediction;
}

function formatShortDate(iso: string): string {
  const d = new Date(`${iso}T00:00:00Z`);
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
}

export function PredictionLine({ state, prediction }: PredictionLineProps) {
  if (state === 'empty') {
    return <Text style={styles.line}>{PREDICTION_COPY.empty}</Text>;
  }

  // 'normal' and 'overdue' are only reached with a period start, and then the prediction
  // always has a window (history or stated-length estimate), so these fields are set.
  const rangeLabel = `${formatShortDate(prediction.windowStart as string)}–${formatShortDate(prediction.windowEnd as string)}`;

  if (state === 'overdue') {
    return (
      <View>
        <Text style={styles.line}>{PREDICTION_COPY.late}</Text>
        <Text style={styles.subLine}>{rangeLabel}</Text>
      </View>
    );
  }

  return (
    <View>
      <Text style={styles.line}>
        {fillCopy(PREDICTION_COPY.next, { date: formatShortDate(prediction.mostLikely as string) })}
      </Text>
      <Text style={styles.subLine}>{rangeLabel}</Text>
      {prediction.irregular && <Text style={styles.subLine}>{PREDICTION_COPY.irregularNote}</Text>}
      <Text style={styles.basis}>{prediction.basis}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  line: {
    fontSize: fontSize.row,
    fontWeight: '600',
    color: colors.text,
    textAlign: 'center',
  },
  subLine: {
    fontSize: fontSize.body,
    color: colors.textSecondary,
    textAlign: 'center',
    marginTop: spacing.xs,
  },
  basis: {
    fontSize: fontSize.small,
    color: colors.textSecondary,
    textAlign: 'center',
    marginTop: spacing.xs,
  },
});
