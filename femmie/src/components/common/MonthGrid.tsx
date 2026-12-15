import React, { useMemo } from 'react';
import { StyleSheet, Text, TouchableOpacity, View, type StyleProp, type ViewStyle } from 'react-native';
import { colors } from '../../theme/colors';
import { fontSize, MIN_TAP_TARGET, spacing, radius } from '../../theme/tokens';
import type { DayData, DayState, MonthRef } from '../../types/calendar';
import {
  buildMonthCells,
  cellLabel,
  monthLabel,
  monthOf,
  nextMonth,
  prevMonth,
  sameMonth,
  STATE_WORDS,
  WEEKDAY_LETTERS,
  type GridCell,
} from '../../lib/monthGrid';
import { Card } from './Card';
import { Icon } from './Icon';

interface Props {
  /**
   * `display` (Calendar): every day can be tapped, cycle states colour the days, a dot marks logged
   * days and a legend sits under the card. `pick` (onboarding): choose one day, future days and the
   * months after this one are off, the label of a day is its plain ISO date.
   */
  mode: 'display' | 'pick';
  /** The month on show. The screen owns it, so "Today" can jump back. */
  month: MonthRef;
  onMonthChange: (month: MonthRef) => void;
  /** Today, YYYY-MM-DD. */
  today: string;
  /** The chosen day, or null. */
  selected: string | null;
  onSelect: (date: string) => void;
  /** Display only: cycle states from `calendar.buildCalendarDays`. */
  days?: DayData[];
  /** Display only: dates that have a log, they get a dot. */
  loggedDates?: Iterable<string>;
  /** Layout only (margins). */
  style?: StyleProp<ViewStyle>;
}

const NO_DAYS: DayData[] = [];
const NO_DATES: string[] = [];

/** A month on a white card: name, previous and next, weekday letters, day circles. One block, two modes. */
export function MonthGrid({
  mode,
  month,
  onMonthChange,
  today,
  selected,
  onSelect,
  days = NO_DAYS,
  loggedDates = NO_DATES,
  style,
}: Props) {
  const pick = mode === 'pick';
  const cells = useMemo(
    () => buildMonthCells(month, today, pick ? NO_DAYS : days, pick ? NO_DATES : loggedDates),
    [month, today, pick, days, loggedDates],
  );
  const atCurrentMonth = pick && sameMonth(month, monthOf(today));

  return (
    <View style={style}>
      <Card style={styles.card}>
        <View style={styles.header}>
          <Text style={styles.month} accessibilityRole="header">
            {monthLabel(month)}
          </Text>
          <View style={styles.nav}>
            <NavButton icon="back" label="Previous month" onPress={() => onMonthChange(prevMonth(month))} />
            <NavButton
              icon="chevron"
              label="Next month"
              disabled={atCurrentMonth}
              onPress={() => onMonthChange(nextMonth(month))}
            />
          </View>
        </View>
        <View style={styles.week}>
          {WEEKDAY_LETTERS.map((letter, i) => (
            <Text key={i} style={styles.letter} accessibilityElementsHidden importantForAccessibility="no">
              {letter}
            </Text>
          ))}
        </View>
        {/* One row per week with flex: 1 slots. A wrapping grid of 100/7 % slots can round past 100 %
            in Yoga and push every seventh day onto the next line. */}
        {weeks(cells).map((week, w) => (
          <View key={`week-${w}`} style={styles.grid}>
            {week.map((cell, i) => (
              <View key={cell ? cell.date : `blank-${w}-${i}`} style={styles.slot}>
                {cell ? <Day cell={cell} pick={pick} selected={cell.date === selected} onSelect={onSelect} /> : null}
              </View>
            ))}
          </View>
        ))}
      </Card>
      {pick ? null : <Legend />}
    </View>
  );
}

function NavButton({
  icon,
  label,
  disabled,
  onPress,
}: {
  icon: 'back' | 'chevron';
  label: string;
  disabled?: boolean;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity
      style={styles.navButton}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
    >
      <Icon name={icon} size={20} color={disabled ? colors.border : colors.link} />
    </TouchableOpacity>
  );
}

/** Splits the cells into weeks of seven, padding the last week with blanks. */
function weeks<T>(cells: (T | null)[]): (T | null)[][] {
  const out: (T | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) {
    const week = cells.slice(i, i + 7);
    while (week.length < 7) week.push(null);
    out.push(week);
  }
  return out;
}

function Day({
  cell,
  pick,
  selected,
  onSelect,
}: {
  cell: GridCell;
  pick: boolean;
  selected: boolean;
  onSelect: (date: string) => void;
}) {
  const off = pick && cell.isFuture;
  const filled = pick ? selected : cell.isToday || cell.state === 'confirmed';
  const circle = [
    styles.circle,
    pick
      ? selected && styles.fillAction
      : cell.isToday
        ? styles.fillAction
        : cell.state === 'confirmed'
          ? styles.fillPeriod
          : cell.state === 'fertile'
            ? styles.fillFertile
            : cell.state === 'predicted' && styles.ringExpected,
    !pick && selected && !cell.isToday && styles.ringSelected,
  ];
  return (
    <TouchableOpacity
      style={styles.dayTouch}
      disabled={off}
      onPress={() => onSelect(cell.date)}
      accessibilityRole="button"
      accessibilityLabel={pick ? cell.date : cellLabel(cell)}
      accessibilityState={{ selected, disabled: off }}
    >
      <View style={circle}>
        <Text
          style={[
            styles.number,
            filled && styles.numberFilled,
            !filled && pick && cell.isToday && styles.numberToday,
            off && styles.numberOff,
          ]}
        >
          {cell.day}
        </Text>
      </View>
      <View style={[styles.dot, !pick && cell.logged && styles.dotLogged]} />
    </TouchableOpacity>
  );
}

const LEGEND: { state: Exclude<DayState, null>; swatch: ViewStyle }[] = [
  { state: 'confirmed', swatch: { backgroundColor: colors.periodConfirmed } },
  { state: 'predicted', swatch: { borderWidth: 2, borderStyle: 'dashed', borderColor: colors.link } },
  { state: 'fertile', swatch: { backgroundColor: colors.fertileAccent, borderWidth: 1, borderColor: colors.fertile } },
];

function Legend() {
  return (
    <View style={styles.legend} accessible accessibilityLabel="Legend: Period, Expected period, Fertile window">
      {LEGEND.map(({ state, swatch }) => (
        <View key={state} style={styles.legendItem}>
          <View style={[styles.swatch, swatch]} />
          <Text style={styles.legendText}>{state === 'predicted' ? 'Expected' : STATE_WORDS[state]}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { paddingHorizontal: spacing.sm + 2, paddingTop: spacing.md, paddingBottom: spacing.sm + 2, gap: 0 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingLeft: spacing.sm,
    paddingBottom: spacing.sm,
  },
  month: { fontSize: fontSize.title, fontWeight: '700', color: colors.text },
  nav: { flexDirection: 'row' },
  navButton: { width: MIN_TAP_TARGET, height: MIN_TAP_TARGET, alignItems: 'center', justifyContent: 'center' },
  week: { flexDirection: 'row', paddingBottom: spacing.xs },
  letter: { flex: 1, textAlign: 'center', fontSize: fontSize.caption, fontWeight: '600', color: colors.textSecondary },
  grid: { flexDirection: 'row' },
  slot: { flex: 1, alignItems: 'center' },
  // minHeight, not a fixed height: a day grows with large text.
  dayTouch: { minHeight: 50, alignItems: 'center', gap: spacing.xs, paddingTop: spacing.xs },
  circle: { minWidth: 38, minHeight: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  fillAction: { backgroundColor: colors.actionFill },
  fillPeriod: { backgroundColor: colors.periodConfirmed },
  fillFertile: { backgroundColor: colors.fertileAccent },
  ringExpected: { borderWidth: 2, borderStyle: 'dashed', borderColor: colors.link },
  ringSelected: { borderWidth: 2, borderColor: colors.text },
  number: { fontSize: fontSize.row, fontWeight: '400', color: colors.text },
  numberFilled: { fontWeight: '700', color: colors.textLight },
  numberToday: { fontWeight: '800', color: colors.link },
  numberOff: { color: colors.textDisabled },
  dot: { width: 5, height: 5, borderRadius: 3, backgroundColor: 'transparent' },
  dotLogged: { backgroundColor: colors.periodConfirmed },
  legend: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.lg,
    marginTop: spacing.sm + 2,
    paddingHorizontal: spacing.sm,
  },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  swatch: { width: 12, height: 12, borderRadius: radius.sm },
  legendText: { fontSize: fontSize.small, color: colors.textSecondary },
});
