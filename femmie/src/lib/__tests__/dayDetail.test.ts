import { cycleDayOn, dayCaption, dayRows } from '../dayDetail';
import type { DailyLog } from '../../types/logging';

const log = (date: string, entries: DailyLog['entries']): DailyLog => ({ date, entries } as DailyLog);

describe('dayCaption', () => {
  it('names the day and the cycle day', () => {
    expect(dayCaption('2026-12-06', 14)).toBe('Sunday 6 December · Cycle day 14');
  });
  it('drops the cycle day when it is unknown', () => {
    expect(dayCaption('2026-12-06', null)).toBe('Sunday 6 December');
  });
});

describe('cycleDayOn', () => {
  const logs = [log('2026-11-24', [{ categoryId: 'menstrual_flow', value: 'medium' }])];
  it('counts from the period start', () => {
    expect(cycleDayOn(logs, '2026-11-24')).toBe(1);
    expect(cycleDayOn(logs, '2026-12-06')).toBe(13);
  });
  it('is null before the first period and with no logs', () => {
    expect(cycleDayOn(logs, '2026-11-01')).toBeNull();
    expect(cycleDayOn([], '2026-12-06')).toBeNull();
  });
});

describe('dayRows', () => {
  it('says Nothing logged for an empty ordinary day', () => {
    expect(dayRows(null, undefined)).toEqual([{ key: 'none', label: 'Nothing logged', value: null }]);
  });
  it('names a predicted or fertile day that has no log', () => {
    expect(dayRows('predicted', undefined)).toEqual([{ key: 'state', label: 'Expected period', value: null }]);
    expect(dayRows('fertile', undefined)[0].label).toBe('Fertile window');
  });
  it('lists the logged entries with their value', () => {
    const rows = dayRows('confirmed', log('2026-12-06', [{ categoryId: 'menstrual_flow', value: 'medium' }]));
    expect(rows).toEqual([{ key: 'menstrual_flow', label: 'Flow', value: 'Medium' }]);
  });
  it('keeps the state row when a confirmed day has no flow entry of its own', () => {
    const rows = dayRows('confirmed', log('2026-12-06', [{ categoryId: 'mood', value: 'good' }]));
    expect(rows.map((r) => r.key)).toEqual(['state', 'mood']);
  });
});
