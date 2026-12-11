import React, { useMemo } from 'react';
import { SafeAreaView, ScrollView, StyleSheet, Text, View } from 'react-native';
import { CycleSummary } from '../CycleRing';
import { TodayOutlookCard } from '../TodayOutlook';
import { Button } from '../common/Button';
import { WeekStrip } from '../common/WeekStrip';
import { todayISO } from '../CycleCalendar/utils';
import { longDate } from '../../lib/weekStrip';
import { useLogStore } from '../../store/logStore';
import { colors } from '../../theme/colors';
import { fontSize, spacing } from '../../theme/tokens';

interface TodayScreenProps {
  /** Opens the daily log (fullscreen, over the tabs). */
  onLog: () => void;
  /** Switches to the Calendar tab. */
  onOpenCalendar: () => void;
}

/** The Today tab: where she is in her cycle, and one action, log today. */
export function TodayScreen({ onLog, onOpenCalendar }: TodayScreenProps) {
  const logs = useLogStore((s) => s.logs);
  const alreadyLogged = useLogStore((s) => s.hasLoggedToday)();
  const today = todayISO();
  const loggedDates = useMemo(() => Object.keys(logs), [logs]);

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <Text style={styles.eyebrow}>{longDate(today)}</Text>
          <Text style={styles.title} accessibilityRole="header">Today</Text>
        </View>

        <CycleSummary onPressRing={onOpenCalendar} />
        <WeekStrip today={today} loggedDates={loggedDates} style={styles.card} />
        <TodayOutlookCard />

        <Button label={alreadyLogged ? 'Update today' : 'Start today'} onPress={onLog} style={styles.cta} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  screen: { flex: 1 },
  content: { paddingBottom: spacing.xxl },
  header: { paddingHorizontal: spacing.xl, paddingTop: spacing.sm, gap: spacing.xs },
  eyebrow: { fontSize: fontSize.small, fontWeight: '600', color: colors.textSecondary },
  title: { fontSize: fontSize.largeTitle, fontWeight: '800', color: colors.text },
  card: { marginHorizontal: spacing.lg, marginTop: spacing.md },
  cta: { marginHorizontal: spacing.lg, marginTop: spacing.xl },
});
