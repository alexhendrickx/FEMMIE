import React, { useEffect, useMemo, useState } from 'react';
import {
  Modal,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Button, LinkButton } from '../common/Button';
import { Card } from '../common/Card';
import { MonthGrid } from '../common/MonthGrid';
import { SectionLabel } from '../common/SectionLabel';
import { todayISO } from '../CycleCalendar/utils';
import { buildCalendarDays } from '../../lib/calendar';
import { cycleDayOn, dayCaption, dayRows } from '../../lib/dayDetail';
import { monthOf } from '../../lib/monthGrid';
import { useLogStore } from '../../store/logStore';
import { colors } from '../../theme/colors';
import { fontSize, MIN_TAP_TARGET, spacing } from '../../theme/tokens';

interface CalendarModalProps {
  visible: boolean;
  onClose: () => void;
  /** "Log today" or "Update today", offered when the selected day is today. */
  onLogToday?: () => void;
}

/**
 * The cycle Calendar reached by tapping the Today ring: a month on `MonthGrid`, and under it the
 * selected day with what was logged. Tapping a day selects it; only today can be logged from here.
 */
export function CalendarModal({ visible, onClose, onLogToday }: CalendarModalProps) {
  const logs = useLogStore((s) => s.logs);
  const logList = useMemo(() => Object.values(logs), [logs]);
  const cycleLengthPref = useLogStore((s) => s.cycleLengthPref);
  const loggedDates = useMemo(() => Object.keys(logs), [logs]);
  const today = todayISO();
  const days = useMemo(() => buildCalendarDays(logList, today, cycleLengthPref), [logList, today, cycleLengthPref]);

  const [month, setMonth] = useState(() => monthOf(today));
  const [selected, setSelected] = useState(today);

  // Every opening starts on today, not on the day the sheet was last left on.
  useEffect(() => {
    if (visible) {
      setMonth(monthOf(today));
      setSelected(today);
    }
  }, [visible, today]);

  const goToday = () => {
    setMonth(monthOf(today));
    setSelected(today);
  };

  const state = days.find((d) => d.date === selected)?.state ?? null;
  const rows = dayRows(state, logs[selected]);
  const isToday = selected === today;
  const logged = (logs[today]?.entries.length ?? 0) > 0;

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView style={styles.safe}>
        <View style={styles.header}>
          <TouchableOpacity style={styles.closeTouch} onPress={onClose} accessibilityRole="button" accessibilityLabel="Close">
            <Text style={styles.close}>×</Text>
          </TouchableOpacity>
          <Text style={styles.title} accessibilityRole="header">Calendar</Text>
          <LinkButton label="Today" onPress={goToday} />
        </View>
        <ScrollView contentContainerStyle={styles.content}>
          <MonthGrid
            mode="display"
            month={month}
            onMonthChange={setMonth}
            today={today}
            selected={selected}
            onSelect={setSelected}
            days={days}
            loggedDates={loggedDates}
          />
          <View style={styles.detail}>
            <SectionLabel size="regular" style={styles.caption}>{dayCaption(selected, cycleDayOn(logList, selected))}</SectionLabel>
            {/* One child: the rows have no icon tile, so they draw their own full-width hairlines. */}
            <Card variant="grouped">
              <View>
                {rows.map((row, i) => (
                  <View key={row.key} style={[styles.row, i > 0 && styles.rowLine]}>
                    <Text style={styles.rowLabel}>{row.label}</Text>
                    {row.value ? <Text style={styles.rowValue}>{row.value}</Text> : null}
                  </View>
                ))}
              </View>
            </Card>
            {isToday && onLogToday ? (
              <Button label={logged ? 'Update today' : 'Log today'} onPress={onLogToday} style={styles.cta} />
            ) : null}
          </View>
        </ScrollView>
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
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  closeTouch: { width: MIN_TAP_TARGET, height: MIN_TAP_TARGET, justifyContent: 'center' },
  close: { fontSize: 28, fontWeight: '600', color: colors.link },
  title: { fontSize: 17, fontWeight: '700', color: colors.text },
  content: { padding: spacing.lg, paddingBottom: spacing.xxl * 2 },
  detail: { marginTop: spacing.xl, gap: spacing.sm - 2 },
  caption: { paddingLeft: spacing.lg },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: MIN_TAP_TARGET,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    gap: spacing.md,
  },
  rowLine: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  rowLabel: { flexShrink: 1, fontSize: fontSize.row, color: colors.text },
  rowValue: { fontSize: fontSize.row, color: colors.textSecondary },
  cta: { marginTop: spacing.md },
});
