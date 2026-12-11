import React, { useRef, useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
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
  type CardIcon,
} from '../../lib/backupFlow';
import {
  BACKUP_DIALOGS,
  BACKUP_ROWS,
  backupCardCopy,
  deriveCardState,
  fill,
} from '../../lib/backupStatus';
import { colors } from '../../theme/colors';
import { Button } from '../common/Button';

interface Props {
  /** Opens a Backup step in the sheet. */
  onOpen: (step: BackupStep) => void;
}

function CloudIcon({ kind }: { kind: Exclude<CardIcon, null | 'busy'> }) {
  const tone = kind === 'check' ? colors.success : colors.textSecondary;
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke={tone} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M17.5 19a4.5 4.5 0 0 0 0-9h-1.3A7 7 0 1 0 4 15.3" />
      <Path d={kind === 'check' ? 'M9 15l2 2 4-4' : 'M3 3l18 18'} />
    </Svg>
  );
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
          {icon && icon !== 'busy' ? <CloudIcon kind={icon} /> : null}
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
          <Text style={[styles.row, styles.rowMuted, styles.divided]}>{fill(BACKUP_ROWS.signedInAs, { email: email ?? '' })}</Text>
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
  wrap: { gap: 8 },
  card: { backgroundColor: colors.surface, borderRadius: 14, padding: 16, gap: 12 },
  head: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  headText: { flex: 1, gap: 3 },
  title: { fontSize: 15, fontWeight: '600', color: colors.text },
  body: { fontSize: 13, lineHeight: 18, color: colors.textSecondary },
  rows: { backgroundColor: colors.surface, borderRadius: 14, overflow: 'hidden' },
  divided: { borderBottomWidth: 1, borderBottomColor: colors.border },
  row: { minHeight: 44, paddingHorizontal: 16, paddingVertical: 12, fontSize: 15, color: colors.text },
  rowMuted: { fontSize: 14, color: colors.textSecondary },
  rowDanger: { color: colors.danger },
  warnRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingHorizontal: 16,
  },
  warnText: { flex: 1, fontSize: 14, fontWeight: '600', color: colors.danger },
  warnAction: { minHeight: 44, justifyContent: 'center' },
  off: { opacity: 0.45 },
  linkText: { fontSize: 14, fontWeight: '600', color: colors.link },
});
