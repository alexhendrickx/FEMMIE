import React, { useMemo } from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { colors } from '../../theme/colors';
import { fontSize, spacing } from '../../theme/tokens';
import { buildWeek, longDate } from '../../lib/weekStrip';
import { Card } from './Card';

interface Props {
  /** Today, YYYY-MM-DD. The strip shows the Monday-first week that holds it. */
  today: string;
  /** Dates (YYYY-MM-DD) that have a log: they get a dot. */
  loggedDates: Iterable<string>;
  /** Layout only (margins). */
  style?: StyleProp<ViewStyle>;
}

/** Seven days of this week on a card: weekday letter, day number (today filled), a dot when logged. */
export function WeekStrip({ today, loggedDates, style }: Props) {
  const week = useMemo(() => buildWeek(today, loggedDates), [today, loggedDates]);
  return (
    <Card style={style}>
      <View style={styles.row}>
        {week.map((d) => (
          <View
            key={d.date}
            style={styles.day}
            accessible
            accessibilityLabel={`${longDate(d.date)}${d.isToday ? ', today' : ''}${d.logged ? ', logged' : ', not logged'}`}
          >
            <Text style={styles.letter}>{d.letter}</Text>
            <View style={[styles.circle, d.isToday && styles.circleToday]}>
              <Text style={[styles.number, d.isToday && styles.numberToday]}>{d.day}</Text>
            </View>
            <View style={[styles.dot, d.logged && styles.dotLogged]} />
          </View>
        ))}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row' },
  day: { flex: 1, alignItems: 'center', gap: spacing.xs + 2 },
  letter: { fontSize: fontSize.caption, fontWeight: '600', color: colors.textSecondary },
  // minHeight and minWidth, not fixed sizes: the circle grows with large text.
  circle: {
    minWidth: 34,
    minHeight: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  circleToday: { backgroundColor: colors.actionFill },
  number: { fontSize: fontSize.button, fontWeight: '600', color: colors.text },
  numberToday: { color: colors.textLight },
  dot: { width: 5, height: 5, borderRadius: 3, backgroundColor: 'transparent' },
  dotLogged: { backgroundColor: colors.periodConfirmed },
});
