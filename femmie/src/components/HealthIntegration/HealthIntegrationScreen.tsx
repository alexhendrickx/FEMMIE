import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Platform,
} from 'react-native';
import { DataTypeRow } from './DataTypeRow';
import { AuditLog } from './AuditLog';
import { READ_TYPES, WRITE_TYPES } from '../../health/dataTypes';
import { requestPermissions, syncReadType, platformLabel } from '../../health/healthBridge';
import { useHealthStore } from '../../store/healthStore';
import { colors, withAlpha } from '../../theme/colors';
import { spacing, fontSize, radius } from '../../theme/tokens';
import { Button } from '../common/Button';
import { Card } from '../common/Card';
import { SectionLabel } from '../common/SectionLabel';

export function HealthIntegrationScreen() {
  const {
    permissionStatus,
    lastSyncAt,
    auditLog,
    setPermissionStatus,
    togglePaused,
    isPaused,
    recordSyncEvent,
    clearAuditLog,
  } = useHealthStore();

  const [requesting, setRequesting] = useState(false);
  const [syncing, setSyncing] = useState(false);

  // ── Permission request ─────────────────────────────────────────────────────
  const handleRequestPermissions = useCallback(async () => {
    setRequesting(true);
    const status = await requestPermissions();
    setPermissionStatus(status);
    setRequesting(false);

    if (status === 'granted') {
      runSync();
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Sync all active read types ─────────────────────────────────────────────
  const runSync = useCallback(async () => {
    if (permissionStatus !== 'granted') return;
    setSyncing(true);
    const now = new Date().toISOString();

    await Promise.all(
      READ_TYPES.map(async (dt) => {
        if (isPaused(dt.id)) {
          recordSyncEvent({ timestamp: now, dataTypeId: dt.id, direction: 'read', status: 'skipped' });
          return;
        }
        const result = await syncReadType(dt.id);
        recordSyncEvent({
          timestamp: now,
          dataTypeId: dt.id,
          direction: 'read',
          status: result ? 'success' : 'error',
          errorMessage: result ? undefined : 'No data returned',
        });
      }),
    );

    setSyncing(false);
  }, [permissionStatus, isPaused, recordSyncEvent]);

  // Auto-sync on mount if already granted
  useEffect(() => {
    if (permissionStatus === 'granted') runSync();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const handleToggle = useCallback(
    (id: string, _enabled: boolean) => togglePaused(id),
    [togglePaused],
  );

  // ── UI states ──────────────────────────────────────────────────────────────
  const isUnavailable = permissionStatus === 'unavailable';
  const isDenied = permissionStatus === 'denied';
  const isNotDetermined = permissionStatus === 'not_determined';

  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.content} contentInsetAdjustmentBehavior="automatic">
      {/* Header */}
      <View style={styles.headerRow}>
        <View>
          <Text style={styles.title}>Health & Fitness</Text>
          <View style={styles.platformBadge}>
            <Text style={styles.platformText}>{platformLabel}</Text>
          </View>
        </View>
        {permissionStatus === 'granted' && (
          <Button label="Sync now" onPress={runSync} busy={syncing} compact />
        )}
      </View>

      {/* Permission banner */}
      {(isNotDetermined || isDenied || isUnavailable) && (
        <View style={[styles.banner, isUnavailable && styles.bannerUnavailable]}>
          <Text style={styles.bannerTitle}>
            {isUnavailable
              ? `${platformLabel} not available`
              : isDenied
              ? 'Permission denied'
              : `Connect ${platformLabel}`}
          </Text>
          <Text style={styles.bannerBody}>
            {isUnavailable
              ? Platform.OS === 'android'
                ? 'Health Connect requires Android 9+ with the Health Connect app installed.'
                : 'HealthKit is not available on this device.'
              : isDenied
              ? `Go to Settings › Privacy › Health to allow Femmie to access ${platformLabel}.`
              : `Allow Femmie to read health data and write cycle events to ${platformLabel}.`}
          </Text>
          {!isUnavailable && (
            <Button
              label={isDenied ? 'Open Settings' : 'Grant access'}
              variant="secondary"
              onPress={handleRequestPermissions}
              busy={requesting}
              compact
            />
          )}
        </View>
      )}

      {/* Reading from Health */}
      <Section title={`Reading from ${platformLabel}`}>
        {READ_TYPES.map((dt) => (
          <DataTypeRow
            key={dt.id}
            dataType={dt}
            lastSyncAt={lastSyncAt[dt.id]}
            paused={isPaused(dt.id)}
            onToggle={handleToggle}
          />
        ))}
      </Section>

      {/* Writing to Health */}
      <Section title={`Writing to ${platformLabel}`}>
        {WRITE_TYPES.map((dt) => (
          <DataTypeRow
            key={dt.id}
            dataType={dt}
            lastSyncAt={lastSyncAt[dt.id]}
            paused={isPaused(dt.id)}
            onToggle={handleToggle}
          />
        ))}
      </Section>

      {/* Audit log */}
      <Section
        title="Sync activity"
        action={
          auditLog.length > 0
            ? { label: 'Clear', onPress: clearAuditLog }
            : undefined
        }
      >
        <AuditLog events={auditLog} />
      </Section>
    </ScrollView>
  );
}

// ─── Section ────────────────────────────────────────────────────────────────

interface SectionProps {
  title: string;
  children: React.ReactNode;
  action?: { label: string; onPress: () => void };
}

function Section({ title, children, action }: SectionProps) {
  return (
    <View style={styles.section}>
      <View style={styles.sectionHeader}>
        <SectionLabel>{title}</SectionLabel>
        {action && (
          <TouchableOpacity onPress={action.onPress}>
            <Text style={styles.sectionAction}>{action.label}</Text>
          </TouchableOpacity>
        )}
      </View>
      <Card rows>{children}</Card>
    </View>
  );
}

// ─── Styles ─────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  scroll: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    padding: spacing.xl,
    paddingBottom: 48,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: spacing.xl,
  },
  title: {
    fontSize: fontSize.heading,
    fontWeight: '700',
    color: colors.text,
  },
  platformBadge: {
    marginTop: spacing.xs,
    backgroundColor: colors.border,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    alignSelf: 'flex-start',
  },
  platformText: {
    fontSize: fontSize.caption,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  // Banner
  banner: {
    backgroundColor: withAlpha('fertile', 0.08),
    borderRadius: radius.card,
    padding: spacing.lg,
    marginBottom: spacing.xl,
    borderWidth: 1,
    borderColor: withAlpha('fertile', 0.19),
  },
  bannerUnavailable: {
    backgroundColor: colors.border,
    borderColor: colors.border,
  },
  bannerTitle: {
    fontSize: fontSize.body,
    fontWeight: '700',
    color: colors.text,
    marginBottom: spacing.xs,
  },
  bannerBody: {
    fontSize: fontSize.small,
    color: colors.textSecondary,
    lineHeight: 18,
    marginBottom: spacing.md,
  },
  // Sections
  section: {
    marginBottom: spacing.xxl,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  sectionAction: {
    fontSize: fontSize.small,
    fontWeight: '600',
    color: colors.fertileText,
  },
});
