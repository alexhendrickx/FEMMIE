import React, { memo } from 'react';
import { View, Text, Switch, StyleSheet } from 'react-native';
import { colors, withAlpha } from '../../theme/colors';
import { spacing, fontSize, radius } from '../../theme/tokens';
import type { HealthDataType } from '../../types/health';
import { Icon } from '../common/Icon';

interface DataTypeRowProps {
  dataType: HealthDataType;
  lastSyncAt: string | undefined;
  paused: boolean;
  onToggle: (id: string, enabled: boolean) => void;
}

function relativeTime(iso: string | undefined): string {
  if (!iso) return 'Never synced';
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60_000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

export const DataTypeRow = memo(function DataTypeRow({
  dataType,
  lastSyncAt,
  paused,
  onToggle,
}: DataTypeRowProps) {
  const isRead = dataType.direction === 'read';

  return (
    <View style={styles.row}>
      {/* Icon + label */}
      <View style={styles.left}>
        <Icon name={dataType.icon} size={22} color={colors.textSecondary} />
        <View>
          <View style={styles.labelRow}>
            <Text style={styles.label}>{dataType.label}</Text>
            <View style={[styles.dirBadge, isRead ? styles.dirRead : styles.dirWrite]}>
              <Text style={[styles.dirText, isRead ? styles.dirTextRead : styles.dirTextWrite]}>
                {isRead ? '↓ read' : '↑ write'}
              </Text>
            </View>
          </View>
          <Text style={styles.lastSync}>{relativeTime(lastSyncAt)}</Text>
        </View>
      </View>

      {/* Toggle */}
      <Switch
        value={!paused}
        onValueChange={(enabled) => onToggle(dataType.id, enabled)}
        trackColor={{ false: colors.border, true: withAlpha('periodConfirmed', 0.38) }}
        thumbColor={!paused ? colors.periodConfirmed : colors.textDisabled}
        accessibilityRole="switch"
        accessibilityLabel={`${paused ? 'Enable' : 'Disable'} ${dataType.label} sync`}
        accessibilityState={{ checked: !paused }}
      />
    </View>
  );
});

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  left: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    flex: 1,
    marginRight: spacing.md,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    flexWrap: 'wrap',
  },
  label: {
    fontSize: fontSize.small,
    fontWeight: '500',
    color: colors.text,
  },
  dirBadge: {
    borderRadius: radius.sm,
    paddingHorizontal: spacing.xs,
    paddingVertical: 1,
  },
  dirRead: {
    backgroundColor: withAlpha('fertile', 0.125),
  },
  dirWrite: {
    backgroundColor: withAlpha('periodConfirmed', 0.09),
  },
  dirText: {
    fontSize: fontSize.caption,
    fontWeight: '700',
  },
  dirTextRead: {
    color: colors.fertileText,
  },
  dirTextWrite: {
    color: colors.periodConfirmed,
  },
  lastSync: {
    fontSize: fontSize.caption,
    color: colors.textMuted,
    marginTop: spacing.xs,
  },
});
