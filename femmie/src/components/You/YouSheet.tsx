import React, { useState } from 'react';
import {
  Modal,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { HealthIntegrationScreen } from '../HealthIntegration/HealthIntegrationScreen';
import { PrivacyScreen } from '../PrivacyScreen';
import { BackupFlow } from '../Backup';
import { SettingsScreen } from './SettingsScreen';
import type { BackupStep } from '../../lib/backupFlow';
import { colors } from '../../theme/colors';
import { Card } from '../common/Card';
import { SettingsRow, type TileColor } from '../common/SettingsRow';
import type { IconName } from '../../types/icons';

type YouView = 'list' | 'health' | 'privacy' | 'settings' | 'backup';

interface YouSheetProps {
  visible: boolean;
  onClose: () => void;
}

const ROW_DEFS: { id: Exclude<YouView, 'list'>; icon: IconName; tile: TileColor; label: string }[] = [
  { id: 'health', icon: 'heart', tile: 'tileRed', label: 'Health' },
  { id: 'privacy', icon: 'lock', tile: 'tileBlue', label: 'Privacy' },
  { id: 'settings', icon: 'gear', tile: 'tileGrey', label: 'Settings' },
];

const TITLES: Record<YouView, string> = {
  list: 'You',
  health: 'Health',
  privacy: 'Privacy',
  settings: 'Settings',
  backup: 'Backup',
};

/** Back goes up one level: the Backup flow returns to Settings, the rest to the list. */
const BACK_TO: Record<Exclude<YouView, 'list'>, YouView> = {
  health: 'list',
  privacy: 'list',
  settings: 'list',
  backup: 'settings',
};

export function YouSheet({ visible, onClose }: YouSheetProps) {
  const [view, setView] = useState<YouView>('list');
  const [backupStep, setBackupStep] = useState<BackupStep | null>(null);
  const [flowBusy, setFlowBusy] = useState(false);
  const [flowKey, setFlowKey] = useState(0);

  const leaveBackup = () => {
    setBackupStep(null);
    setFlowBusy(false);
    setView('settings');
  };

  const openBackup = (step: BackupStep) => {
    setBackupStep(step);
    setFlowKey((k) => k + 1);
    setView('backup');
  };

  const handleClose = () => {
    if (flowBusy) return;
    setBackupStep(null);
    setView('list');
    onClose();
  };

  const handleBack = () => {
    if (flowBusy || view === 'list') return;
    if (view === 'backup') leaveBackup();
    else setView(BACK_TO[view]);
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={handleClose}
    >
      <SafeAreaView style={styles.safe}>
        <View style={styles.header}>
          {view !== 'list' ? (
            <TouchableOpacity
              onPress={handleBack}
              disabled={flowBusy}
              accessibilityRole="button"
              accessibilityLabel="Back"
              accessibilityState={{ disabled: flowBusy }}
            >
              <Text style={styles.headerAction}>‹ Back</Text>
            </TouchableOpacity>
          ) : (
            <View style={styles.headerSpacer} />
          )}
          <Text style={styles.headerTitle}>{TITLES[view]}</Text>
          <TouchableOpacity
            onPress={handleClose}
            disabled={flowBusy}
            accessibilityRole="button"
            accessibilityLabel="Close"
            accessibilityState={{ disabled: flowBusy }}
          >
            <Text style={styles.headerAction}>×</Text>
          </TouchableOpacity>
        </View>

        {view === 'list' && (
          <ScrollView style={styles.list} contentContainerStyle={styles.listContent}>
            <Card variant="grouped">
              {ROW_DEFS.map((row) => (
                <SettingsRow
                  key={row.id}
                  icon={row.icon}
                  tile={row.tile}
                  label={row.label}
                  onPress={() => setView(row.id)}
                />
              ))}
            </Card>
          </ScrollView>
        )}

        {view === 'health' && <HealthIntegrationScreen />}
        {view === 'privacy' && <PrivacyScreen />}
        {view === 'settings' && <SettingsScreen onOpenBackup={openBackup} />}
        {view === 'backup' && backupStep && (
          <BackupFlow key={flowKey} initial={backupStep} onExit={leaveBackup} onBusyChange={setFlowBusy} />
        )}
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    backgroundColor: colors.surface,
  },
  headerSpacer: { width: 44 },
  headerAction: { fontSize: 16, fontWeight: '600', color: colors.periodConfirmed },
  headerTitle: { fontSize: 17, fontWeight: '700', color: colors.text },
  list: { flex: 1 },
  listContent: { padding: 20 },
});
