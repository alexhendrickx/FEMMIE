import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { colors } from '../../theme/colors';
import { MIN_TAP_TARGET, spacing, fontSize } from '../../theme/tokens';
import { Icon } from './Icon';

interface Props {
  total: number;
  current: number; // 1-based
  onBack?: () => void;
  /**
   * `onboarding` (default): back from step 2, a "Step N of M" label, the bar fills up to the step
   * before this one. `log`: the daily log header: back on every step (the first one closes),
   * a close button, no label (the screen shows its own eyebrow), the bar fills through this step.
   */
  variant?: 'onboarding' | 'log';
  /** `log` only. */
  onClose?: () => void;
}

export function Stepper({ total, current, onBack, variant = 'onboarding', onClose }: Props) {
  const log = variant === 'log';
  const showBack = Boolean(onBack) && (log || current > 1);
  const filledCount = log ? current : current - 1;
  const segments = (
    <View
      style={[styles.segments, log && styles.segmentsLog]}
      accessibilityRole="progressbar"
      accessibilityLabel="Progress"
      accessibilityValue={{ min: 1, max: total, now: current }}
    >
      {Array.from({ length: total }, (_, i) => (
        <View
          key={i}
          style={[
            styles.segment,
            log && styles.segmentLog,
            i < filledCount ? (log ? styles.segmentFilledLog : styles.segmentFilled) : styles.segmentUnfilled,
          ]}
        />
      ))}
    </View>
  );

  const backButton = showBack ? (
    <TouchableOpacity
      onPress={onBack}
      style={styles.iconBtn}
      accessibilityRole="button"
      accessibilityLabel={log ? 'Back' : 'Go back'}
    >
      {log ? <Icon name="back" size={22} color={colors.text} /> : <Text style={styles.backChevron}>‹</Text>}
    </TouchableOpacity>
  ) : (
    <View style={styles.iconBtn} />
  );

  if (log) {
    return (
      <View style={styles.logRow}>
        {backButton}
        {segments}
        <TouchableOpacity
          onPress={onClose}
          style={styles.iconBtn}
          accessibilityRole="button"
          accessibilityLabel="Close"
        >
          <Icon name="close" size={20} color={colors.textSecondary} />
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.topRow}>
        {backButton}
        <Text style={styles.label}>
          Step {current} of {total}
        </Text>
        <View style={styles.iconBtn} />
      </View>
      {segments}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    // SafeAreaView already applies the top inset; keep only a small standard gap
    // below it so the progress bar sits high on screen (iOS convention).
    paddingTop: spacing.sm,
    paddingHorizontal: spacing.xxl,
    gap: spacing.sm,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  logRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    gap: spacing.sm,
  },
  iconBtn: {
    width: MIN_TAP_TARGET,
    height: MIN_TAP_TARGET,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backChevron: {
    fontSize: fontSize.heading,
    color: colors.text,
    fontWeight: '600',
  },
  label: {
    fontSize: fontSize.small,
    color: colors.textMuted,
    fontWeight: '600',
  },
  segments: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  segmentsLog: { flex: 1 },
  segment: {
    flex: 1,
    height: 4,
    borderRadius: 2,
  },
  segmentLog: {
    height: 6,
    borderRadius: 3,
  },
  segmentFilled: {
    backgroundColor: colors.periodConfirmed,
  },
  segmentFilledLog: {
    backgroundColor: colors.actionFill,
  },
  segmentUnfilled: {
    backgroundColor: colors.border,
  },
});
