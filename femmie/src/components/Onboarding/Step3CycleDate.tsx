import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { colors } from '../../theme/colors';
import { spacing, fontSize } from '../../theme/tokens';
import { Button, LinkButton } from '../common/Button';
import { MonthGrid } from '../common/MonthGrid';
import { todayISO } from '../CycleCalendar/utils';
import { monthOf } from '../../lib/monthGrid';

interface Props {
  onNext: (firstCycleDate: string | null) => void;
}

export function Step3CycleDate({ onNext }: Props) {
  const today = todayISO();
  const [month, setMonth] = useState(() => monthOf(today));
  const [selected, setSelected] = useState<string | null>(null);

  // The month grid is tall: on a small phone (iPhone SE) the buttons would fall off the screen,
  // so the step scrolls, and on a tall phone the buttons still sit at the foot.
  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.container}>
      <View style={styles.top}>
        <Text style={styles.title}>When did your last period start?</Text>
        <Text style={styles.body}>Helps Femmie predict your next cycle. Skip if you&apos;re not sure.</Text>
      </View>

      {/* A last-period start can't be in the future: `pick` turns off future days and the months after this one. */}
      <MonthGrid
        mode="pick"
        month={month}
        onMonthChange={setMonth}
        today={today}
        selected={selected}
        onSelect={setSelected}
      />

      <View style={styles.actions}>
        <Button label="Next →" disabled={!selected} onPress={() => selected && onNext(selected)} />

        <LinkButton label="Skip for now" onPress={() => onNext(null)} />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  container: { flexGrow: 1, padding: spacing.xxl },
  top: { marginTop: spacing.xxl, marginBottom: spacing.lg },
  title: {
    fontSize: fontSize.heading,
    fontWeight: '800',
    color: colors.text,
    marginBottom: spacing.sm,
    lineHeight: 32,
  },
  body: { fontSize: fontSize.small, color: colors.textSecondary, lineHeight: 20 },

  actions: { gap: spacing.sm, marginTop: 'auto', paddingTop: spacing.lg },
});
