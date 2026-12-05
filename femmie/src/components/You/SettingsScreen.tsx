import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useLogStore } from '../../store/logStore';
import { scheduleBedtimeReminder, cancelBedtimeReminder } from '../../utils/notifications';
import { BackupSection } from '../Backup';
import type { BackupStep } from '../../lib/backupFlow';
import { colors } from '../../theme/colors';
import { SectionLabel } from '../common/SectionLabel';
import { SettingsToggleRow } from '../common/SettingsToggleRow';

interface SettingsScreenProps {
  onOpenBackup: (step: BackupStep) => void;
}

export function SettingsScreen({ onOpenBackup }: SettingsScreenProps) {
  const reminderEnabled = useLogStore((s) => s.reminderEnabled);
  const setReminder = useLogStore((s) => s.setReminder);
  const phaseContentMuted = useLogStore((s) => s.phaseContentMuted);
  const setPhaseContentMuted = useLogStore((s) => s.setPhaseContentMuted);

  const toggleReminder = async (value: boolean) => {
    setReminder(value);
    if (value) await scheduleBedtimeReminder();
    else await cancelBedtimeReminder();
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.section}>
        <SectionLabel size="regular">Backup</SectionLabel>
        <BackupSection onOpen={onOpenBackup} />
      </View>

      <View style={styles.section}>
        <SectionLabel size="regular">Notifications</SectionLabel>
        <SettingsToggleRow
          label="Daily reminder"
          hint="A gentle nudge at 21:30 each evening"
          value={reminderEnabled}
          onValueChange={(v) => void toggleReminder(v)}
        />
      </View>

      <View style={styles.section}>
        <SectionLabel size="regular">Home</SectionLabel>
        <SettingsToggleRow
          label="Mute phase content"
          hint="Hides the Today's outlook card and its cycle-phase notes"
          value={phaseContentMuted}
          onValueChange={setPhaseContentMuted}
        />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { padding: 20, gap: 24 },
  section: { gap: 8 },
});
