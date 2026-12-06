import React, { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import {
  SafeAreaView,
  ScrollView,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { StatusBar } from 'expo-status-bar';
import * as Notifications from 'expo-notifications';
import { scheduleBedtimeReminder } from './src/utils/notifications';

import { AppLockGate } from './src/components/AppLock';
import { AuthProvider, useAuth } from './src/context/AuthContext';
import { OnboardingScreen } from './src/components/Onboarding';
import { CycleSummary } from './src/components/CycleRing';
import { TodayOutlookCard } from './src/components/TodayOutlook';
import { DailyFlow } from './src/components/DailyFlow';
import { YouSheet } from './src/components/You';
import { CalendarModal } from './src/components/Calendar';
import { useLogStore, isLogStoreHydrationSettled, onLogStoreHydrationSettled } from './src/store/logStore';
import { colors } from './src/theme/colors';
import { fontSize, MIN_TAP_TARGET, spacing } from './src/theme/tokens';
import { Button } from './src/components/common/Button';
import { Icon } from './src/components/common/Icon';
import { WeekStrip } from './src/components/common/WeekStrip';
import { longDate } from './src/lib/weekStrip';
import {
  extractPeriodStarts,
  currentCycleDay,
  averageCycleLength,
  cyclePhase,
} from './src/lib/cycle';
import { todayISO } from './src/components/CycleCalendar/utils';
import { shouldShowOnboarding } from './src/lib/onboarding';
import { startBackupWatch } from './src/services/backupAccount';
import { startAutoBackup } from './src/services/backupSync';
import { deleteExportLeftoversQuietly } from './src/services/exportCleanup';

// ── Main app (shown after onboarding) ───────────────────────────────────────────────
function MainApp() {
  const [youOpen, setYouOpen] = useState(false);
  const [flowOpen, setFlowOpen] = useState(false);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const logs = useLogStore((s) => s.logs);
  const hasLoggedToday = useLogStore((s) => s.hasLoggedToday);
  const alreadyLogged = hasLoggedToday();
  const reminderEnabled = useLogStore((s) => s.reminderEnabled);

  // Backup runs on foreground and shortly after a log changes; it does nothing unless
  // the user turned it on in Settings.
  useEffect(() => {
    const stopWatch = startBackupWatch();
    const stopAuto = startAutoBackup();
    return () => {
      stopWatch();
      stopAuto();
    };
  }, []);

  // A killed app can leave a readable export file in the cache; remove it on every cold start.
  useEffect(() => {
    deleteExportLeftoversQuietly();
  }, []);

  // Keep the daily reminder scheduled, and open the flow straight away when the user
  // taps the notification (UX decision #11).
  useEffect(() => {
    if (reminderEnabled) {
      void scheduleBedtimeReminder();
    }
    const sub = Notifications.addNotificationResponseReceivedListener(() => setFlowOpen(true));
    return () => sub.remove();
  }, [reminderEnabled]);

  // Everything the Today screen + flow needs, derived from the real store.
  const today = todayISO();
  const derived = useMemo(() => {
    const logList = Object.values(logs);
    const starts = extractPeriodStarts(logList);
    const cycleDay = currentCycleDay(starts, today);
    const avg = averageCycleLength(starts);
    const phase = cycleDay !== null ? cyclePhase(cycleDay, avg) : null;
    const isLikelyPeriod = phase === 'period';
    return { cycleDay, isLikelyPeriod };
  }, [logs, today]);
  const loggedDates = useMemo(() => Object.keys(logs), [logs]);

  return (
    <>
      <SafeAreaView style={styles.safe}>
        <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
          <View style={styles.header}>
            <View style={styles.titleBlock}>
              <Text style={styles.eyebrow}>{longDate(today)}</Text>
              <Text style={styles.title} accessibilityRole="header">Today</Text>
            </View>
            <TouchableOpacity
              style={styles.avatarButton}
              onPress={() => setYouOpen(true)}
              accessibilityRole="button"
              accessibilityLabel="Open profile"
            >
              <Icon name="person" size={20} color={colors.link} />
            </TouchableOpacity>
          </View>

          <CycleSummary onPressRing={() => setCalendarOpen(true)} />
          <WeekStrip today={today} loggedDates={loggedDates} style={styles.card} />
          <TodayOutlookCard />

          <Button
            label={alreadyLogged ? 'Update today' : 'Start today'}
            onPress={() => setFlowOpen(true)}
            style={styles.cta}
          />
        </ScrollView>

        <DailyFlow
          visible={flowOpen}
          date={today}
          cycleDay={derived.cycleDay}
          isLikelyPeriod={derived.isLikelyPeriod}
          onClose={() => setFlowOpen(false)}
          onSaved={() => setFlowOpen(false)}
        />

        <YouSheet visible={youOpen} onClose={() => setYouOpen(false)} />

        <CalendarModal
          visible={calendarOpen}
          onClose={() => setCalendarOpen(false)}
          onLogToday={() => {
            setCalendarOpen(false);
            setFlowOpen(true);
          }}
        />
      </SafeAreaView>
    </>
  );
}

// ── Onboarding gate ────────────────────────────────────────────────────────────────
function AppGate() {
  const { isLoading } = useAuth();
  const onboardingDone = useLogStore((s) => s.onboardingDone);
  const completeOnboarding = useLogStore((s) => s.completeOnboarding);
  // The encrypted store hydrates asynchronously; wait for it so a returning user
  // never sees a flash of onboarding.
  const hydrated = useSyncExternalStore(onLogStoreHydrationSettled, isLogStoreHydrationSettled);
  const saveLog = useLogStore((s) => s.saveLog);
  const setCycleLengthPref = useLogStore((s) => s.setCycleLengthPref);

  // Store the stated cycle length and seed the first period start, so predictions and
  // the calendar are alive from day one (UX decision #16) instead of an empty ring.
  const finishOnboarding = (firstCycleDate: string | null, cycleLength: number) => {
    setCycleLengthPref(cycleLength);
    // Never overwrite a day that already has a log.
    if (firstCycleDate && !useLogStore.getState().logs[firstCycleDate]) {
      saveLog({
        date: firstCycleDate,
        cycleDay: 1,
        entries: [{ categoryId: 'menstrual_flow', value: 'medium' }],
        // A placeholder: any backup record for its day replaces it (see lib/backupMerge).
        seeded: true,
      });
    }
    completeOnboarding();
  };

  if (isLoading || !hydrated) {
    return <View style={styles.splash} />;
  }

  // No account needed: the app is local-first. Signed in or not, onboarding is done once.
  if (shouldShowOnboarding({ onboardingDone, hydrated })) {
    return (
      <SafeAreaView style={styles.safe}>
        <OnboardingScreen onComplete={finishOnboarding} onRestored={completeOnboarding} />
      </SafeAreaView>
    );
  }

  return <MainApp />;
}

// ── Root ──────────────────────────────────────────────────────────────────────
export default function App() {
  return (
    <GestureHandlerRootView style={styles.root}>
      <StatusBar style="dark" />
      <AuthProvider>
        <AppLockGate>
          <AppGate />
        </AppLockGate>
      </AuthProvider>
    </GestureHandlerRootView>
  );
}

// ── Styles ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background,
  },
  safe: {
    flex: 1,
    backgroundColor: colors.background,
  },
  splash: {
    flex: 1,
    backgroundColor: colors.background,
  },
  screen: {
    flex: 1,
  },
  content: {
    paddingBottom: spacing.xxl,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.sm,
  },
  titleBlock: { flex: 1, gap: 2 },
  eyebrow: { fontSize: fontSize.small, fontWeight: '600', color: colors.textSecondary },
  title: { fontSize: fontSize.largeTitle, fontWeight: '800', color: colors.text },
  avatarButton: {
    width: MIN_TAP_TARGET,
    height: MIN_TAP_TARGET,
    borderRadius: MIN_TAP_TARGET / 2,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  card: { marginHorizontal: spacing.lg, marginTop: spacing.md },
  cta: { marginHorizontal: spacing.lg, marginTop: spacing.xl },
});
