import React, { useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useLogStore } from '../../store/logStore';
import { scheduleBedtimeReminder, cancelBedtimeReminder } from '../../utils/notifications';
import { BackupSection } from '../Backup';
import type { BackupStep } from '../../lib/backupFlow';
import { colors } from '../../theme/colors';
import { spacing } from '../../theme/tokens';
import { SectionLabel } from '../common/SectionLabel';
import { Card } from '../common/Card';
import { SettingsRow } from '../common/SettingsRow';
import { DoctorReportSheet } from './DoctorReportSheet';
import { ExportSheet } from './ExportSheet';
import { RECAP_COPY, qualifyingYears } from '../../lib/recap';
import { useAppLockStore } from '../../store/appLockStore';
import { authenticate, getEnrolledLevel, getLockInfo, type LockInfo } from '../../services/appLockAuth';
import { lockCopy, mayChangeLock } from '../../lib/appLock';

interface SettingsScreenProps {
  onOpenBackup: (step: BackupStep) => void;
  /** Opens the yearly recap of a year with enough logged days. */
  onOpenRecap: (year: number) => void;
}

export function SettingsScreen({ onOpenBackup, onOpenRecap }: SettingsScreenProps) {
  const logs = useLogStore((s) => s.logs);
  const recapYears = useMemo(() => qualifyingYears(logs), [logs]);
  const reminderEnabled = useLogStore((s) => s.reminderEnabled);
  const setReminder = useLogStore((s) => s.setReminder);
  const phaseContentMuted = useLogStore((s) => s.phaseContentMuted);
  const setPhaseContentMuted = useLogStore((s) => s.setPhaseContentMuted);

  const lockEnabled = useAppLockStore((s) => s.enabled);
  const setLockEnabled = useAppLockStore((s) => s.setEnabled);
  const [lockInfo, setLockInfo] = useState<LockInfo | null>(null);
  const [exportOpen, setExportOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);

  useEffect(() => {
    void getLockInfo().then(setLockInfo);
  }, []);

  // On and off both ask the OS first, so a thief holding the unlocked phone cannot switch it off.
  // Cancel leaves the switch where it was.
  const toggleLock = async (value: boolean) => {
    const outcome = await authenticate(value ? 'Turn on app lock' : 'Turn off app lock');
    const enrolledLevel = outcome === 'unavailable' ? await getEnrolledLevel() : null;
    if (mayChangeLock({ value, outcome, enrolledLevel })) setLockEnabled(value);
  };

  const toggleReminder = async (value: boolean) => {
    setReminder(value);
    if (value) await scheduleBedtimeReminder();
    else await cancelBedtimeReminder();
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      contentInsetAdjustmentBehavior="automatic"
    >
      <View style={styles.section}>
        <SectionLabel size="regular">Backup</SectionLabel>
        <BackupSection onOpen={onOpenBackup} />
      </View>

      <View style={styles.section}>
        <SectionLabel size="regular">Privacy</SectionLabel>
        <Card variant="grouped">
          <SettingsRow
            icon="lock"
            tile="tileBlue"
            label="App lock"
            hint={(lockInfo?.copy ?? lockCopy('your device passcode')).hint}
            value={lockEnabled}
            onValueChange={(v) => void toggleLock(v)}
            disabled={lockInfo === null || (lockInfo.availability !== 'ok' && !lockEnabled)}
          />
        </Card>
      </View>

      <View style={styles.section}>
        <SectionLabel size="regular">Notifications</SectionLabel>
        <Card variant="grouped">
          <SettingsRow
            icon="bell"
            tile="tileIndigo"
            label="Daily reminder"
            hint="A gentle nudge at 21:30 each evening"
            value={reminderEnabled}
            onValueChange={(v) => void toggleReminder(v)}
          />
        </Card>
      </View>

      <View style={styles.section}>
        <SectionLabel size="regular">Home</SectionLabel>
        <Card variant="grouped">
          <SettingsRow
            icon="block"
            tile="tileOrange"
            label="Mute phase content"
            hint="Hides the Today's outlook card and its cycle-phase notes"
            value={phaseContentMuted}
            onValueChange={setPhaseContentMuted}
          />
        </Card>
      </View>

      <View style={styles.section}>
        <SectionLabel size="regular">Your data</SectionLabel>
        <Card variant="grouped">
          <SettingsRow
            icon="share"
            tile="tileGreen"
            label="Export my data"
            hint="Save a copy of your logs"
            onPress={() => setExportOpen(true)}
          />
          <SettingsRow
            icon="chart"
            tile="tileBlue"
            label="Doctor report"
            hint="A PDF for your appointment"
            onPress={() => setReportOpen(true)}
          />
          {recapYears.map((year) => (
            <SettingsRow
              key={year}
              icon="leaf"
              tile="tileIndigo"
              label={RECAP_COPY.row}
              hint={String(year)}
              onPress={() => onOpenRecap(year)}
            />
          ))}
        </Card>
      </View>

      <ExportSheet visible={exportOpen} onClose={() => setExportOpen(false)} />
      <DoctorReportSheet visible={reportOpen} onClose={() => setReportOpen(false)} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.xl, gap: spacing.xxl },
  section: { gap: spacing.sm },
});
