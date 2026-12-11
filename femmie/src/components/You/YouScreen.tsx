import React, { useState } from 'react';
import {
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
import { fontSize, spacing } from '../../theme/tokens';
import { Card } from '../common/Card';
import { SettingsRow, type TileColor } from '../common/SettingsRow';
import type { IconName } from '../../types/icons';

type YouView = 'list' | 'health' | 'privacy' | 'settings' | 'backup';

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

/**
 * The You tab: the list of Health, Privacy and Settings, with each opening as a pushed view
 * inside the tab (internal view state, iOS back control). The tab keeps its view while the user
 * switches tabs.
 */
export function YouScreen() {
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

  const handleBack = () => {
    if (flowBusy || view === 'list') return;
    if (view === 'backup') leaveBackup();
    else setView(BACK_TO[view]);
  };

  return (
    <SafeAreaView style={styles.safe}>
      {view === 'list' ? (
        <View style={styles.largeHeader}>
          <Text style={styles.largeTitle} accessibilityRole="header">{TITLES.list}</Text>
        </View>
      ) : (
        <View style={styles.header}>
          <TouchableOpacity
            onPress={handleBack}
            disabled={flowBusy}
            accessibilityRole="button"
            accessibilityLabel="Back"
            accessibilityState={{ disabled: flowBusy }}
          >
            <Text style={styles.headerAction}>‹ Back</Text>
          </TouchableOpacity>
          <Text style={styles.headerTitle} accessibilityRole="header">{TITLES[view]}</Text>
          <View style={styles.headerSpacer} />
        </View>
      )}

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
  largeHeader: { paddingHorizontal: spacing.xl, paddingTop: spacing.sm },
  largeTitle: { fontSize: fontSize.largeTitle, fontWeight: '800', color: colors.text },
  headerAction: { fontSize: 16, fontWeight: '600', color: colors.periodConfirmed },
  headerTitle: { fontSize: 17, fontWeight: '700', color: colors.text },
  list: { flex: 1 },
  listContent: { padding: 20 },
});
