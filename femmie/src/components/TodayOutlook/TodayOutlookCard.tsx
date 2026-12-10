import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useLogStore } from '../../store/logStore';
import { todayOutlook } from '../../lib/outlook';
import { buildOutlookCard } from '../../lib/outlookCard';
import { todayISO } from '../CycleCalendar/utils';
import { colors } from '../../theme/colors';
import { fontSize, spacing } from '../../theme/tokens';
import { Card } from '../common/Card';
import { Icon } from '../common/Icon';

/**
 * Home → "Today's outlook" (F2-08): what the user's OWN past cycles tend to show around this
 * cycle day. Computed on-device from decrypted logs in the store; never population data,
 * never prescriptive. Hidden entirely when the user mutes phase content in Settings.
 */
export function TodayOutlookCard() {
  const logs = useLogStore((s) => s.logs);
  const muted = useLogStore((s) => s.phaseContentMuted);

  const model = useMemo(
    () => buildOutlookCard(todayOutlook(Object.values(logs), todayISO()), muted),
    [logs, muted],
  );

  if (model.kind === 'hidden') return null;

  return (
    <Card style={styles.card}>
      <View style={styles.titleRow}>
        <Icon name="chart" size={22} color={colors.link} />
        <Text style={styles.title} accessibilityRole="header">{model.title}</Text>
      </View>

      {model.kind === 'placeholder' ? (
        <Text style={styles.body}>{model.body}</Text>
      ) : (
        <>
          <Text style={styles.headline}>{model.headline}</Text>
          {model.observations.map((o) => (
            <View key={o.key} style={styles.observationRow}>
              <View style={styles.bullet} />
              <Text style={styles.observation}>{o.text}</Text>
            </View>
          ))}
          {model.suggestion !== null && (
            <Text style={styles.suggestion}>{model.suggestion}</Text>
          )}
        </>
      )}

      {model.footer !== null && <Text style={styles.footer}>{model.footer}</Text>}
    </Card>
  );
}

const styles = StyleSheet.create({
  // Layout only: the screen's side margin. The look comes from Card.
  card: { marginHorizontal: spacing.lg, marginTop: spacing.md, gap: spacing.md - 2 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm + 2 },
  title: { flex: 1, fontSize: fontSize.body, fontWeight: '600', color: colors.text },
  headline: { fontSize: fontSize.button, fontWeight: '700', color: colors.text },
  observationRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  bullet: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginTop: spacing.sm,
    backgroundColor: colors.fertile,
  },
  observation: { flex: 1, fontSize: fontSize.body, color: colors.text, lineHeight: 21 },
  suggestion: { fontSize: fontSize.body, color: colors.textSecondary, lineHeight: 21 },
  body: { fontSize: fontSize.body, color: colors.textSecondary, lineHeight: 21 },
  footer: { fontSize: fontSize.small, color: colors.textSecondary },
});
