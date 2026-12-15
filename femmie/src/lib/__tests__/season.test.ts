import { addDays } from '../cycle';
import {
  ENDORSEMENT,
  SEASON_COPY,
  SEASON_IDS,
  SEASON_SHEET_COPY,
  MAX_GAP_DAYS,
  seasonFor,
  seasonRowLabel,
  showSeasonDot,
  type SeasonId,
} from '../season';

const TODAY = '2026-12-10';
/** Starts that put today on the given cycle day of the last cycle. */
const startFor = (cycleDay: number) => addDays(TODAY, -(cycleDay - 1));
const only = (cycleDay: number, pref = 28) =>
  seasonFor({ starts: [startFor(cycleDay)], today: TODAY, cycleLengthPref: pref });

describe('seasonFor: the four phases (stated 28-day cycle)', () => {
  it.each([1, 3, 5])('cycle day %i is Winter', (d) => expect(only(d)).toBe('winter'));
  it.each([6, 9, 11])('cycle day %i is Spring', (d) => expect(only(d)).toBe('spring'));
  it.each([12, 14, 16])('cycle day %i is Summer', (d) => expect(only(d)).toBe('summer'));
  it.each([17, 22, 28])('cycle day %i is Autumn', (d) => expect(only(d)).toBe('autumn'));
});

describe('seasonFor: nothing to show', () => {
  it('is null with no period logged', () => {
    expect(seasonFor({ starts: [], today: TODAY, cycleLengthPref: 28 })).toBeNull();
  });
  it('is null when the last start is in the future', () => {
    expect(seasonFor({ starts: [addDays(TODAY, 3)], today: TODAY, cycleLengthPref: 28 })).toBeNull();
  });
});

describe('seasonFor: Between seasons', () => {
  it('past the end of the range for a stated length (day 33 of 28, window ends day 33 with radius 4)', () => {
    expect(only(32)).toBe('autumn');
    expect(only(34)).toBe('between');
  });
  it('past the gap threshold, whatever the history says', () => {
    expect(only(MAX_GAP_DAYS)).toBe('between'); // also past the range of a 28-day cycle
    expect(only(MAX_GAP_DAYS + 1, 90)).toBe('between');
  });
  it('MAX_GAP_DAYS is inclusive: day 60 of a 90-day cycle is a season, day 61 is not', () => {
    expect(only(MAX_GAP_DAYS, 90)).not.toBe('between');
    expect(only(MAX_GAP_DAYS, 90)).not.toBeNull();
    expect(only(MAX_GAP_DAYS + 1, 90)).toBe('between');
  });
  it('over 1.8 times her median cycle (a likely missed log)', () => {
    // Cycles of 28, 28, 28: median 28, limit 50.4.
    const starts = [
      addDays(TODAY, -(28 * 3 + 40)),
      addDays(TODAY, -(28 * 2 + 40)),
      addDays(TODAY, -(28 + 40)),
      addDays(TODAY, -40),
    ];
    expect(seasonFor({ starts, today: TODAY, cycleLengthPref: 28 })).toBe('between');
  });
  it('an irregular but plausible long cycle still gets a season', () => {
    // Cycles of 40 and 44: the range runs to day 44; day 38 is inside it and under 1.8 x 42.
    const last = addDays(TODAY, -37);
    const starts = [addDays(last, -84), addDays(last, -44), last];
    expect(seasonFor({ starts, today: TODAY, cycleLengthPref: 28 })).toBe('autumn');
  });
  it('a missing period inside a regular history is Between once the window has passed', () => {
    const last = addDays(TODAY, -35);
    const starts = [addDays(last, -56), addDays(last, -28), last];
    expect(seasonFor({ starts, today: TODAY, cycleLengthPref: 28 })).toBe('between');
  });
});

describe('seasonFor: uses the same typical length as the ring', () => {
  it('a 35-day history moves the phases later than the stated 28', () => {
    const last = addDays(TODAY, -(14 - 1)); // cycle day 14
    const starts = [addDays(last, -70), addDays(last, -35), last];
    expect(seasonFor({ starts, today: TODAY, cycleLengthPref: 28 })).toBe('spring'); // fertile starts day 19
  });
});

describe('copy', () => {
  const BANNED = /fertile|ovulat|period|PMS|hormone|symptom|pregnan|diagnos/i;
  const allCopy = [
    ...SEASON_IDS.flatMap((s) => [SEASON_COPY[s].name, SEASON_COPY[s].mood, seasonRowLabel(s)]),
    ENDORSEMENT,
    ...Object.values(SEASON_SHEET_COPY),
  ];
  it('uses no banned or diagnostic word', () => {
    expect(allCopy.filter((t) => BANNED.test(t))).toEqual([]);
  });
  it('has no digit on a card', () => {
    const card = [...SEASON_IDS.flatMap((s) => [SEASON_COPY[s].name, SEASON_COPY[s].mood]), ENDORSEMENT];
    expect(card.filter((t) => /\d/.test(t))).toEqual([]);
  });
  it('names every season', () => {
    const ids: SeasonId[] = ['winter', 'spring', 'summer', 'autumn', 'between'];
    expect([...SEASON_IDS]).toEqual(ids);
    expect(SEASON_COPY.between.name).toBe('Between seasons');
  });
});

describe('showSeasonDot', () => {
  it('no season gives no dot', () => expect(showSeasonDot(null, 'winter')).toBe(false));
  it('no season and none seen gives no dot', () => expect(showSeasonDot(null, null)).toBe(false));
  it('a season never seen gives a dot', () => expect(showSeasonDot('winter', null)).toBe(true));
  it('the same season gives no dot', () => expect(showSeasonDot('winter', 'winter')).toBe(false));
  it('a new season gives a dot', () => expect(showSeasonDot('spring', 'winter')).toBe(true));
});
