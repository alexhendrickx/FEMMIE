import React, { useMemo } from 'react';
import { ScrollView, StyleSheet, Text } from 'react-native';
import { CycleSummary } from '../CycleRing';
import { TodayOutlookCard } from '../TodayOutlook';
import { Button } from '../common/Button';
import { NativeStack } from '../common/NativeStack';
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

  const render = () => (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content} contentInsetAdjustmentBehavior="automatic">
      <Text style={styles.date}>{longDate(today)}</Text>
      <CycleSummary onPressRing={onOpenCalendar} />
      <WeekStrip today={today} loggedDates={loggedDates} style={styles.card} />
      <TodayOutlookCard />

      <Button label={alreadyLogged ? 'Update today' : 'Start today'} onPress={onLog} style={styles.cta} />
    </ScrollView>
  );

  return <NativeStack routes={[{ key: 'today', title: 'Today', render }]} />;
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { paddingBottom: spacing.xxl },
  date: { paddingHorizontal: spacing.xl, fontSize: fontSize.small, fontWeight: '600', color: colors.textSecondary },
  card: { marginHorizontal: spacing.lg, marginTop: spacing.md },
  cta: { marginHorizontal: spacing.lg, marginTop: spacing.xl },
});
