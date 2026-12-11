import React, { memo } from 'react';
import { View, Text, FlatList, StyleSheet } from 'react-native';
import { colors, withAlpha, ColorName } from '../../theme/colors';
import { spacing, fontSize, radius } from '../../theme/tokens';
import { DATA_TYPE_MAP } from '../../health/dataTypes';
import type { SyncEvent } from '../../types/health';
import { Icon } from '../common/Icon';

interface AuditLogProps {
  events: SyncEvent[];
}

const STATUS_COLOR: Record<string, ColorName> = {
  success:          'success',
  skipped:          'textMuted',
  error:            'danger',
  permission_denied: 'warning',
};

const STATUS_LABEL: Record<string, string> = {
  success:          'Synced',
  skipped:          'Skipped',
  error:            'Error',
  permission_denied: 'No permission',
};

function formatTimestamp(iso: string): string {
  return new Date(iso).toLocaleString('default', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const AuditLog = memo(function AuditLog({ events }: AuditLogProps) {
  if (events.length === 0) {
    return (
      <View style={styles.empty}>
        <Text style={styles.emptyText}>No sync activity yet</Text>
      </View>
    );
  }

  return (
    <FlatList
      data={events}
      keyExtractor={(e) => e.id}
      scrollEnabled={false}
      renderItem={({ item }) => <AuditRow event={item} />}
    />
  );
});

function AuditRow({ event }: { event: SyncEvent }) {
  const dataType = DATA_TYPE_MAP.get(event.dataTypeId);
  const name = STATUS_COLOR[event.status] ?? 'textMuted';

  return (
    <View style={styles.row}>
      <View style={styles.left}>
        <Icon name={dataType?.icon ?? 'chart'} size={16} color={colors.textMuted} />
        <View>
          <Text style={styles.label}>
            {dataType?.label ?? event.dataTypeId}
            {'  '}
            <Text style={styles.dir}>
              {event.direction === 'read' ? '↓' : '↑'}
            </Text>
          </Text>
          {event.errorMessage ? (
            <Text style={[styles.meta, { color: colors[name] }]}>{event.errorMessage}</Text>
          ) : (
            <Text style={styles.meta}>{formatTimestamp(event.timestamp)}</Text>
          )}
        </View>
      </View>
      <View style={[styles.statusBadge, { backgroundColor: withAlpha(name, 0.125) }]}>
        <Text style={[styles.statusText, { color: colors[name] }]}>{STATUS_LABEL[event.status]}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  empty: {
    paddingVertical: spacing.xxl,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: fontSize.small,
    color: colors.textMuted,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  left: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    flex: 1,
    marginRight: spacing.sm,
  },
  label: {
    fontSize: fontSize.small,
    fontWeight: '500',
    color: colors.text,
  },
  dir: {
    color: colors.textMuted,
    fontWeight: '400',
  },
  meta: {
    fontSize: fontSize.caption,
    color: colors.textMuted,
    marginTop: 1,
  },
  statusBadge: {
    borderRadius: radius.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  statusText: {
    fontSize: fontSize.caption,
    fontWeight: '700',
  },
});
