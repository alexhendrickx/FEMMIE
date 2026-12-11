import React, { useSyncExternalStore } from 'react';
import { SafeAreaView, View, StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { StatusBar } from 'expo-status-bar';

import { AppLockGate } from './src/components/AppLock';
import { AuthProvider, useAuth } from './src/context/AuthContext';
import { OnboardingScreen } from './src/components/Onboarding';
import { AppShell } from './src/components/Shell';
import { useTabStore } from './src/store/tabStore';
import { useLogStore, isLogStoreHydrationSettled, onLogStoreHydrationSettled } from './src/store/logStore';
import { colors } from './src/theme/colors';
import { shouldShowOnboarding } from './src/lib/onboarding';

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

  // A new life for the app (first run, restore, or after a wipe) starts on Today.
  const startOnToday = () => {
    useTabStore.getState().reset();
    completeOnboarding();
  };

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
    startOnToday();
  };

  if (isLoading || !hydrated) {
    return <View style={styles.splash} />;
  }

  // No account needed: the app is local-first. Signed in or not, onboarding is done once.
  if (shouldShowOnboarding({ onboardingDone, hydrated })) {
    return (
      <SafeAreaView style={styles.safe}>
        <OnboardingScreen onComplete={finishOnboarding} onRestored={startOnToday} />
      </SafeAreaView>
    );
  }

  return <AppShell />;
}

// ── Root ──────────────────────────────────────────────────────────────────────
export default function App() {
  return (
    <GestureHandlerRootView style={styles.root}>
      <StatusBar style="auto" />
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
});
