import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { HealthIntegrationScreen } from '../HealthIntegration/HealthIntegrationScreen';
import { PrivacyScreen } from '../PrivacyScreen';
import { BackupStepView } from '../Backup';
import { SettingsScreen } from './SettingsScreen';
import type { BackupStep } from '../../lib/backupFlow';
import {
  finishSteps,
  initialYouStack,
  openBackup,
  openView,
  pushStep,
  lockedKey,
  type YouRoute,
  type YouView,
} from '../../lib/youStack';
import { spacing } from '../../theme/tokens';
import { Card } from '../common/Card';
import { NativeStack, type StackScreen } from '../common/NativeStack';
import { SettingsRow, type TileColor } from '../common/SettingsRow';
import type { IconName } from '../../types/icons';

const ROW_DEFS: { id: YouView; icon: IconName; tile: TileColor; label: string }[] = [
  { id: 'health', icon: 'heart', tile: 'tileRed', label: 'Health' },
  { id: 'privacy', icon: 'lock', tile: 'tileBlue', label: 'Privacy' },
  { id: 'settings', icon: 'gear', tile: 'tileGrey', label: 'Settings' },
];

/**
 * The You tab: the list of Health, Privacy and Settings, each pushed on the native stack
 * (`common/NativeStack`); Backup steps are pushed on top of Settings. The routes come from
 * `lib/youStack`; the system back, the edge swipe and the long-press back menu pop them.
 * The tab keeps its stack while the user switches tabs.
 */
export function YouScreen() {
  const [stack, setStack] = useState(initialYouStack);
  const [flowBusy, setFlowBusy] = useState(false);
  const top = stack.routes[stack.routes.length - 1];

  // A busy report belongs to the step that sent it: a new top screen starts idle.
  useEffect(() => setFlowBusy(false), [top.key]);

  const open = useCallback((view: YouView) => setStack((s) => openView(s, view)), []);
  const goBackup = useCallback((step: BackupStep) => setStack((s) => openBackup(s, step)), []);
  const popped = useCallback(
    (remaining: readonly StackScreen[]) =>
      setStack((s) => ({ ...s, routes: s.routes.slice(0, remaining.length) })),
    [],
  );

  const screens = useMemo<(StackScreen & YouRoute)[]>(
    () =>
      stack.routes.map((route) => {
        const isTop = route.key === top.key;
        const locked = route.key === lockedKey(stack, flowBusy);
        const render = (): React.ReactNode => {
          switch (route.kind) {
            case 'list':
              return (
                <ScrollView
                  style={styles.list}
                  contentContainerStyle={styles.listContent}
                  contentInsetAdjustmentBehavior="automatic"
                >
                  <Card variant="grouped">
                    {ROW_DEFS.map((row) => (
                      <SettingsRow
                        key={row.id}
                        icon={row.icon}
                        tile={row.tile}
                        label={row.label}
                        onPress={() => open(row.id)}
                      />
                    ))}
                  </Card>
                </ScrollView>
              );
            case 'health':
              return <HealthIntegrationScreen />;
            case 'privacy':
              return <PrivacyScreen />;
            case 'settings':
              return <SettingsScreen onOpenBackup={goBackup} />;
            case 'step':
              return (
                <BackupStepView
                  step={route.step}
                  onGo={(next) => setStack((s) => pushStep(s, next))}
                  onFinish={(next) => setStack((s) => finishSteps(s, next))}
                  onExit={() => setStack((s) => finishSteps(s, null))}
                  onBusyChange={setFlowBusy}
                />
              );
          }
        };
        // A step has its own heading under a small bar title; the other screens use the large title.
        return { ...route, render, locked, largeTitle: route.kind !== 'step' };
      }),
    [stack, top.key, flowBusy, open, goBackup],
  );

  return <NativeStack routes={screens} onPopped={popped} />;
}

const styles = StyleSheet.create({
  list: { flex: 1 },
  listContent: { padding: spacing.xl },
});
