import React, { useRef, useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useAuth } from '../../context/AuthContext';
import { useBackupStore } from '../../store/backupStore';
import { useLogStore } from '../../store/logStore';
import { createRecoveryCode, signOutOfBackup, BackupError } from '../../services/backupAccount';
import { syncNow } from '../../services/backupSync';
import { selectDirty } from '../../lib/backupMerge';
import {
  cardButtons,
  cardIcon,
  errorLine,
  stepForAction,
  type BackupStep,
  type CardAction,
} from '../../lib/backupFlow';
import { BACKUP_DIALOGS, BACKUP_ROWS, backupCardCopy, deriveCardState, fill } from '../../lib/backupStatus';
import { colors } from '../../theme/colors';
import { spacing, radius, fontSize } from '../../theme/tokens';
import { Button } from '../common/Button';
import { Icon } from '../common/Icon';

interface Props {
  /** Opens a Backup step in the sheet. */
  onOpen: (step: BackupStep) => void;
}

/** S1: the Backup section of Settings. Every state comes from `backupCardCopy`. */
export function BackupSection({ onOpen }: Props) {
  const { session } = useAuth();
  const backup = useBackupStore();
  const logs = useLogStore((s) => s.logs);
  const tombstones = useLogStore((s) => s.tombstones);

  const email = backup.email ?? session?.email ?? null;
  const pending = backup.enabled ? selectDirty({ logs, tombstones }, backup.synced).length : 0;
  const state = deriveCardState({
    enabled: backup.enabled,
    email,
    hasSession: session !== null,
    status: backup.status,
    progress: backup.progress,
    lastBackupAt: backup.lastBackupAt,
    pending,
  });
  const copy = backupCardCopy(state);
  const buttons = cardButtons(state);
  const icon = cardIcon(state);

  const press = (action: CardAction) => {
    const step = stepForAction(action);
    if (step) onOpen(step);
    else void syncNow('manual');
  };

  // One new code at a time: a second one would make the first, still on screen, useless.
  const creating = useRef(false);
  const [creatingCode, setCreatingCode] = useState(false);
  const showNewCode = async () => {
    if (creating.current) return;
    creating.current = true;
    setCreatingCode(true);
    try {
      onOpen({ kind: 'recoveryCode', code: await createRecoveryCode() });
    } catch (e) {
      Alert.alert(errorLine(e instanceof BackupError ? e.kind : 'unknown'));
    } finally {
      creating.current = false;
      setCreatingCode(false);
    }
  };

  const confirmNewCode = () =>
    Alert.alert(BACKUP_DIALOGS.newCodeTitle, BACKUP_DIALOGS.newCodeBody, [
      { text: BACKUP_DIALOGS.cancel, style: 'cancel' },
      { text: BACKUP_DIALOGS.createConfirm, onPress: () => void showNewCode() },
    ]);

  const confirmSignOut = () =>
    Alert.alert(
      BACKUP_DIALOGS.signOutTitle,
      pending > 0 ? fill(BACKUP_DIALOGS.signOutPendingBody, { n: pending }) : BACKUP_DIALOGS.signOutBody,
      [
        { text: BACKUP_DIALOGS.cancel, style: 'cancel' },
        { text: BACKUP_DIALOGS.signOutConfirm, style: 'destructive', onPress: () => void signOutOfBackup() },
      ],
    );

  return (
    <View style={styles.wrap}>
      <View style={styles.card}>
        <View style={styles.head}>
          {icon === 'busy' ? <ActivityIndicator color={colors.textSecondary} /> : null}
          {icon && icon !== 'busy' ? (
            <Icon
              name={icon === 'check' ? 'cloudCheck' : 'cloudOff'}
              size={22}
              color={icon === 'check' ? colors.success : colors.textSecondary}
            />
          ) : null}
          <View style={styles.headText}>
            <Text style={styles.title}>{copy.title}</Text>
            <Text style={styles.body}>{copy.body}</Text>
          </View>
        </View>
        {buttons.map((b, i) => (
          <Button
            key={`${b.action}-${i}`}
            label={copy.actions[i]}
            variant={b.variant}
            compact={b.variant !== 'primary'}
            onPress={() => press(b.action)}
          />
        ))}
      </View>

      {backup.notice === 'deletedElsewhere' && <Text style={styles.body}>{BACKUP_ROWS.deletedElsewhere}</Text>}

      {backup.enabled && (
        <View style={styles.rows}>
          <Text style={[styles.row, styles.rowMuted, styles.divided]}>
            {fill(BACKUP_ROWS.signedInAs, { email: email ?? '' })}
          </Text>
          {!backup.recoveryConfirmed && (
            <View style={[styles.warnRow, styles.divided]}>
              <Text style={styles.warnText}>{BACKUP_ROWS.recoveryNotSaved}</Text>
              <TouchableOpacity
                style={[styles.warnAction, creatingCode && styles.off]}
                onPress={() => void showNewCode()}
                disabled={creatingCode}
                accessibilityRole="button"
                accessibilityLabel={BACKUP_ROWS.createRecoveryCode}
              >
                <Text style={styles.linkText}>{BACKUP_ROWS.createRecoveryCode}</Text>
              </TouchableOpacity>
            </View>
          )}
          {backup.unreadable > 0 && (
            <Text style={[styles.row, styles.rowMuted, styles.divided]}>
              {fill(BACKUP_ROWS.skipped, { n: backup.unreadable })}
            </Text>
          )}
          <TouchableOpacity
            style={[styles.divided, creatingCode && styles.off]}
            onPress={confirmNewCode}
            disabled={creatingCode}
            accessibilityRole="button"
            accessibilityLabel={BACKUP_ROWS.newRecoveryCode}
          >
            <Text style={styles.row}>{BACKUP_ROWS.newRecoveryCode}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={confirmSignOut}
            accessibilityRole="button"
            accessibilityLabel={BACKUP_ROWS.signOut}
          >
            <Text style={[styles.row, styles.rowDanger]}>{BACKUP_ROWS.signOut}</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.sm },
  card: { backgroundColor: colors.surface, borderRadius: radius.card, padding: spacing.lg, gap: spacing.md },
  head: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
  headText: { flex: 1, gap: spacing.xs },
  title: { fontSize: fontSize.body, fontWeight: '600', color: colors.text },
  body: { fontSize: fontSize.small, lineHeight: 18, color: colors.textSecondary },
  rows: { backgroundColor: colors.surface, borderRadius: radius.card, overflow: 'hidden' },
  divided: { borderBottomWidth: 1, borderBottomColor: colors.border },
  row: {
    minHeight: 44,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    fontSize: fontSize.body,
    color: colors.text,
  },
  rowMuted: { fontSize: fontSize.small, color: colors.textSecondary },
  rowDanger: { color: colors.danger },
  warnRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
  },
  warnText: { flex: 1, fontSize: fontSize.small, fontWeight: '600', color: colors.danger },
  warnAction: { minHeight: 44, justifyContent: 'center' },
  off: { opacity: 0.45 },
  linkText: { fontSize: fontSize.small, fontWeight: '600', color: colors.link },
});
