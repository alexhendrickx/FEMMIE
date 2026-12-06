import React, { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { colors } from '../../theme/colors';
import { Stepper } from '../common/Stepper';
import { BackupFlow } from '../Backup';
import { ONBOARDING_STEPS, afterRestore, type OnboardingStep } from '../../lib/onboarding';
import { useBackupStore } from '../../store/backupStore';
import { useLogStore } from '../../store/logStore';
import { Step1Privacy } from './Step1Privacy';
import { Step3CycleDate } from './Step3CycleDate';
import { Step4CycleLength } from './Step4CycleLength';

interface Props {
  onComplete: (firstCycleDate: string | null, cycleLength: number) => void;
  /** A backup was restored: skip the questions, the history drives predictions. */
  onRestored: () => void;
}

export function OnboardingScreen({ onComplete, onRestored }: Props) {
  const [index, setIndex] = useState(0);
  const [firstDate, setFirstDate] = useState<string | null>(null);
  const [restoring, setRestoring] = useState(false);
  const [restoreBusy, setRestoreBusy] = useState(false);
  const step: OnboardingStep = ONBOARDING_STEPS[index];
  const next = () => setIndex((i) => Math.min(i + 1, ONBOARDING_STEPS.length - 1));

  const leaveRestore = () => {
    setRestoring(false);
    const where = afterRestore({
      backupOn: useBackupStore.getState().enabled,
      dayCount: Object.keys(useLogStore.getState().logs).length,
    });
    if (where === 'done') onRestored();
    else setIndex(ONBOARDING_STEPS.indexOf('cycleDate'));
  };
  // D-013: S8 "Not now" goes back to the welcome step.
  const restoreNotNow = () => {
    setRestoring(false);
    setIndex(0);
  };

  if (restoring) {
    return (
      <View style={styles.container}>
        <TouchableOpacity
          style={styles.back}
          onPress={leaveRestore}
          disabled={restoreBusy}
          accessibilityRole="button"
          accessibilityLabel="Back"
          accessibilityState={{ disabled: restoreBusy }}
        >
          <Text style={[styles.backText, restoreBusy && styles.backDisabled]}>‹ Back</Text>
        </TouchableOpacity>
        <BackupFlow
          initial={{ kind: 'signIn' }}
          onExit={leaveRestore}
          onNotNow={restoreNotNow}
          onBusyChange={setRestoreBusy}
        />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Stepper
        total={ONBOARDING_STEPS.length}
        current={index + 1}
        onBack={index > 0 ? () => setIndex((i) => i - 1) : undefined}
      />

      {step === 'privacy' && <Step1Privacy onNext={next} onRestore={() => setRestoring(true)} />}
      {step === 'cycleDate' && (
        <Step3CycleDate
          onNext={(date) => {
            setFirstDate(date);
            next();
          }}
        />
      )}
      {step === 'cycleLength' && (
        <Step4CycleLength initial={28} onDone={(len) => onComplete(firstDate, len)} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  back: {
    paddingHorizontal: 20,
    paddingVertical: 12,
    alignSelf: 'flex-start',
  },
  backText: {
    fontSize: 16,
    color: colors.textSecondary,
  },
  backDisabled: {
    opacity: 0.4,
  },
});
