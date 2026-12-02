import React from 'react';
import { ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { useLogStore } from '../../store/logStore';
import { scheduleBedtimeReminder, cancelBedtimeReminder } from '../../utils/notifications';
import { BackupSection } from '../Backup';
import type { BackupStep } from '../../lib/backupFlow';
import { colors } from '../../theme/colors';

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
        <Text style={styles.sectionLabel}>Backup</Text>
        <BackupSection onOpen={onOpenBackup} />
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionLabel}>Notifications</Text>
        <View style={styles.row}>
          <View style={styles.rowTextWrap}>
            <Text style={styles.rowLabel}>Daily reminder</Text>
            <Text style={styles.hint}>A gentle nudge at 21:30 each evening</Text>
          </View>
          <Switch
            value={reminderEnabled}
            onValueChange={(v) => void toggleReminder(v)}
            trackColor={{ false: colors.border, true: colors.periodConfirmed }}
            accessibilityLabel="Daily reminder"
          />
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionLabel}>Home</Text>
        <View style={styles.row}>
          <View style={styles.rowTextWrap}>
            <Text style={styles.rowLabel}>Mute phase content</Text>
            <Text style={styles.hint}>Hides the Today's outlook card and its cycle-phase notes</Text>
          </View>
          <Switch
            value={phaseContentMuted}
            onValueChange={setPhaseContentMuted}
            trackColor={{ false: colors.border, true: colors.periodConfirmed }}
            accessibilityLabel="Mute phase content"
          />
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { padding: 20, gap: 24 },
  section: { gap: 8 },
  sectionLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textMuted,
    textTransform: 'uppercase',
  },
  hint: { fontSize: 13, color: colors.textSecondary },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: colors.border,
  },
  rowTextWrap: { flex: 1, paddingRight: 12, gap: 2 },
  rowLabel: { fontSize: 15, color: colors.text },
});
