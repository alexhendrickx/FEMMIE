import React from 'react';
import { Alert, ScrollView, StyleSheet, Switch, Text, TouchableOpacity, View } from 'react-native';
import { useAuth } from '../../context/AuthContext';
import { useLogStore } from '../../store/logStore';
import { useBackupStore } from '../../store/backupStore';
import { signOutOfBackup } from '../../services/backupAccount';
import { scheduleBedtimeReminder, cancelBedtimeReminder } from '../../utils/notifications';
import { selectDirty } from '../../lib/backupMerge';
import {
  BACKUP_DIALOGS,
  BACKUP_ROWS,
  backupCardCopy,
  deriveCardState,
  fill,
} from '../../lib/backupStatus';
import { colors } from '../../theme/colors';

export function SettingsScreen() {
  const { session } = useAuth();
  const reminderEnabled = useLogStore((s) => s.reminderEnabled);
  const setReminder = useLogStore((s) => s.setReminder);
  const phaseContentMuted = useLogStore((s) => s.phaseContentMuted);
  const setPhaseContentMuted = useLogStore((s) => s.setPhaseContentMuted);
  const logs = useLogStore((s) => s.logs);
  const tombstones = useLogStore((s) => s.tombstones);
  const backup = useBackupStore();

  const hasSession = session !== null;
  const pending = selectDirty({ logs, tombstones }, backup.synced).length;
  const card = backupCardCopy(
    deriveCardState({
      enabled: backup.enabled,
      email: backup.email ?? session?.email ?? null,
      hasSession,
      status: backup.status,
      progress: backup.progress,
      lastBackupAt: backup.lastBackupAt,
      pending,
    }),
  );

  const toggleReminder = async (value: boolean) => {
    setReminder(value);
    if (value) await scheduleBedtimeReminder();
    else await cancelBedtimeReminder();
  };

  const confirmSignOut = () => {
    Alert.alert(
      BACKUP_DIALOGS.signOutTitle,
      pending > 0
        ? fill(BACKUP_DIALOGS.signOutPendingBody, { n: pending })
        : BACKUP_DIALOGS.signOutBody,
      [
        { text: BACKUP_DIALOGS.cancel, style: 'cancel' },
        {
          text: BACKUP_DIALOGS.signOutConfirm,
          style: 'destructive',
          onPress: () => void signOutOfBackup(),
        },
      ],
    );
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.section}>
        <Text style={styles.sectionLabel}>Backup</Text>
        <View style={styles.card}>
          <Text style={styles.rowLabel}>{card.title}</Text>
          <Text style={styles.hint}>{card.body}</Text>
        </View>
        {backup.notice === 'deletedElsewhere' && (
          <Text style={styles.hint}>{BACKUP_ROWS.deletedElsewhere}</Text>
        )}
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

      {(hasSession || backup.enabled) && (
        <View style={styles.section}>
          <TouchableOpacity
            style={styles.logoutButton}
            onPress={confirmSignOut}
            accessibilityRole="button"
            accessibilityLabel={BACKUP_ROWS.signOut}
          >
            <Text style={styles.logoutText}>{BACKUP_ROWS.signOut}</Text>
          </TouchableOpacity>
        </View>
      )}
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
  card: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 2,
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
  logoutButton: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  logoutText: { fontSize: 15, fontWeight: '700', color: colors.periodConfirmed },
});
