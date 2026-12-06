import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors } from '../../theme/colors';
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

  return (
    <View style={styles.container}>
      <View style={styles.top}>
        <Text style={styles.title}>When did your last period start?</Text>
        <Text style={styles.body}>
          Helps Femmie predict your next cycle. Skip if you're not sure.
        </Text>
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
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 24 },
  top: { marginTop: 24, marginBottom: 16 },
  title: { fontSize: 26, fontWeight: '800', color: colors.text, marginBottom: 10, lineHeight: 32 },
  body: { fontSize: 14, color: colors.textSecondary, lineHeight: 20 },

  actions: { gap: 10, marginTop: 'auto', paddingTop: 16 },
});
