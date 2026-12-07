import React, { useCallback, useMemo, useState } from 'react';
import TabView from 'react-native-bottom-tabs';
import { AppEffects } from './AppEffects';
import { TodayScreen } from './TodayScreen';
import { CalendarScreen } from '../Calendar';
import { DailyFlow } from '../DailyFlow';
import { YouScreen } from '../You';
import { todayISO } from '../CycleCalendar/utils';
import {
  extractPeriodStarts,
  currentCycleDay,
  averageCycleLength,
  cyclePhase,
} from '../../lib/cycle';
import { useLogStore } from '../../store/logStore';
import { colors } from '../../theme/colors';

const ROUTES = [
  { key: 'today', title: 'Today', focusedIcon: { sfSymbol: 'circle.circle' as const } },
  { key: 'calendar', title: 'Calendar', focusedIcon: { sfSymbol: 'calendar' as const } },
  { key: 'you', title: 'You', focusedIcon: { sfSymbol: 'person.crop.circle' as const } },
];
const CALENDAR_INDEX = 1;

/**
 * The shell after onboarding: the native system tab bar (D-036) over Today, Calendar and You.
 * DailyFlow stays a fullscreen modal over the tabs. Scenes stay mounted, so the app-level
 * effects live in `AppEffects`, mounted here once. The lock gate wraps this whole component.
 */
export function AppShell() {
  const [index, setIndex] = useState(0);
  const [flowOpen, setFlowOpen] = useState(false);
  const logs = useLogStore((s) => s.logs);

  const openFlow = useCallback(() => setFlowOpen(true), []);
  const today = todayISO();
  const derived = useMemo(() => {
    const starts = extractPeriodStarts(Object.values(logs));
    const cycleDay = currentCycleDay(starts, today);
    const phase = cycleDay !== null ? cyclePhase(cycleDay, averageCycleLength(starts)) : null;
    return { cycleDay, isLikelyPeriod: phase === 'period' };
  }, [logs, today]);

  return (
    <>
      <TabView
        navigationState={{ index, routes: ROUTES }}
        onIndexChange={setIndex}
        tabBarActiveTintColor={colors.actionFill}
        renderScene={({ route }) => {
          if (route.key === 'today') {
            return <TodayScreen onLog={openFlow} onOpenCalendar={() => setIndex(CALENDAR_INDEX)} />;
          }
          if (route.key === 'calendar') return <CalendarScreen onLogToday={openFlow} />;
          return <YouScreen />;
        }}
      />
      <DailyFlow
        visible={flowOpen}
        date={today}
        cycleDay={derived.cycleDay}
        isLikelyPeriod={derived.isLikelyPeriod}
        onClose={() => setFlowOpen(false)}
        onSaved={() => setFlowOpen(false)}
      />
      <AppEffects onNotificationTap={openFlow} />
    </>
  );
}
