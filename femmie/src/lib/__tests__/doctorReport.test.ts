import { CATEGORIES } from '../../data/categories';
import { lightColors } from '../../theme/colors';
import type { DailyLog, EntryValue } from '../../types/logging';
import { addDays, cycleLengths, extractPeriodStarts, predictNextPeriod, predictFromCycleLength } from '../cycle';
import { buildReportModel, formatDate, localDate, reportFileName, reportPreview, reportRange } from '../doctorReport';
import { REPORT_COPY, esc, renderReportHtml } from '../doctorReportHtml';

type Entry = [string, EntryValue];
const day = (date: string, entries: Entry[], seeded = false): DailyLog => ({
  date,
  cycleDay: 1,
  savedAt: `${date}T08:00:00Z`,
  entries: entries.map(([categoryId, value]) => ({ categoryId, value })),
  ...(seeded ? { seeded: true as const } : {}),
});
const logsOf = (...days: DailyLog[]): Record<string, DailyLog> => Object.fromEntries(days.map((d) => [d.date, d]));

const TODAY = '2026-12-06';

/** A 3-day period (light, medium, heavy) starting on `start`. */
function period(start: string, extra: Entry[] = []): DailyLog[] {
  return [
    day(start, [['menstrual_flow', 'light'], ...extra]),
    day(addDays(start, 1), [['menstrual_flow', 'medium']]),
    day(addDays(start, 2), [['menstrual_flow', 'heavy']]),
  ];
}
/** Periods starting at `first` with the given gaps between starts. */
function history(first: string, gaps: number[]): Record<string, DailyLog> {
  const starts = [first];
  for (const g of gaps) starts.push(addDays(starts[starts.length - 1], g));
  return logsOf(...starts.flatMap((s) => period(s)));
}
/** 9 periods, 8 cycles of 28 days: the demo data of the flow table. */
const DEMO = history('2026-03-01', Array(8).fill(28));

const build = (logs: Record<string, DailyLog>, kind: Parameters<typeof reportRange>[0] = '12m', pref = 28) =>
  buildReportModel(logs, CATEGORIES, reportRange(kind, TODAY), TODAY, pref);
const html = (logs: Record<string, DailyLog>, kind: Parameters<typeof reportRange>[0] = '12m') =>
  renderReportHtml(build(logs, kind), lightColors);

describe('model matches lib/cycle', () => {
  it('gives the same period starts and cycle lengths as extractPeriodStarts and cycleLengths', () => {
    const m = build(DEMO);
    const starts = extractPeriodStarts(Object.values(DEMO));
    expect(m.periods.map((p) => p.start)).toEqual(starts);
    expect(m.periods.slice(0, -1).map((p) => p.cycleDays)).toEqual(cycleLengths(starts));
    expect(m.periods[m.periods.length - 1].cycleDays).toBeNull();
    expect(m.periods.every((p) => p.lengthDays === 3)).toBe(true);
    expect(m.cycles).toBe(8);
    expect(m.summary).toMatchObject({ cycles: 8, shortest: 28, longest: 28, median: 28, averagePeriodDays: 3 });
  });

  it('shows the preview for the flow table', () => {
    expect(reportPreview(build(DEMO), true)).toBe('9 periods, 8 cycles');
    expect(reportPreview(build(DEMO, '6m'), true)).toBe('5 periods, 4 cycles');
    expect(reportPreview(build({}), false)).toBe('Nothing to report yet.');
    expect(reportPreview(build(history('2026-11-01', [])), true)).toBe('1 period, no full cycle yet');
  });
});

describe('expected range', () => {
  it('equals predictNextPeriod, and an outlier cycle is excluded from the range but kept in the table with its footnote', () => {
    // 28, 28, 28, 28, then a 60 day gap (1.8 x 28 = 50.4).
    const logs = history('2026-02-01', [28, 28, 28, 28, 60]);
    const starts = extractPeriodStarts(Object.values(logs));
    const expected = predictNextPeriod(starts, TODAY);
    expect(expected.excludedCycles).toBe(1);
    const m = build(logs);
    expect(m.prediction).toEqual(expected);
    expect(m.periods).toHaveLength(starts.length);
    expect(m.periods.filter((p) => p.longCycle).map((p) => p.cycleDays)).toEqual([60]);
    const out = renderReportHtml(m, lightColors);
    expect(out).toContain('60 days*');
    expect(out).toContain('May include an unlogged period');
  });

  it('is the stated-length estimate, plus or minus 4 days, with 0 or 1 cycles, and has no summary line', () => {
    for (const logs of [history('2026-11-10', []), history('2026-10-10', [30])]) {
      const starts = extractPeriodStarts(Object.values(logs));
      const m = build(logs, '12m', 29);
      expect(m.prediction).toEqual(predictFromCycleLength(starts[starts.length - 1], 29, TODAY));
      expect(m.prediction!.kind).toBe('estimate');
      expect(m.summary).toBeNull();
      const out = renderReportHtml(m, lightColors);
      expect(out).not.toContain(REPORT_COPY.summaryTitle);
      expect(out).toContain('Based on the 29-day cycle you set');
    }
  });

  it('prints the window and the basis line', () => {
    const out = html(DEMO);
    // Last start 11 Oct 2026, every cycle 28 days: the window is 8 Nov 2026 plus or minus the minimum radius.
    expect(out).toContain('Next period expected between 6 Nov and 10 Nov 2026');
    expect(out).toMatch(/Based on your last 8 cycles/);
  });

  it('omits the range section with no logged period at all', () => {
    const m = build(logsOf(day('2026-11-01', [['cramps', 3]])));
    expect(m.prediction).toBeNull();
    expect(renderReportHtml(m, lightColors)).not.toContain(REPORT_COPY.expectedTitle);
  });

  it('says the range is wide for irregular cycles, without calling them irregular', () => {
    const out = html(history('2026-01-01', [24, 36, 25, 38, 26]));
    expect(out).toContain('Your cycles vary a lot, so this window is wide.');
    expect(out).not.toMatch(/irregular/i);
  });
});

describe('symptoms and flow: only what she logged', () => {
  const logs = {
    ...DEMO,
    ...logsOf(
      day('2026-10-12', [
        ['menstrual_flow', 'heavy'],
        ['clots', true],
        ['cramps', 5],
        ['mood', 'low'],
      ]),
      day('2026-10-13', [
        ['menstrual_flow', 'medium'],
        ['clots', false],
        ['cramps', 2],
        ['mood', 'low'],
        ['headache', true],
      ]),
      day('2026-09-01', [
        ['cramps', 4],
        ['mystery_category', 3],
      ]),
    ),
  };

  it('counts days logged and days rated 4 or 5, yes days, mood levels and clots', () => {
    const m = build(logs);
    expect(m.symptoms.find((s) => s.label === 'Cramps')).toEqual({ kind: 'scale', label: 'Cramps', days: 3, high: 2 });
    expect(m.symptoms.find((s) => s.label === 'Headache')).toEqual({
      kind: 'boolean',
      label: 'Headache',
      days: 1,
      yes: 1,
    });
    expect(m.symptoms.find((s) => s.label === 'Mood')).toMatchObject({
      kind: 'mood',
      days: 2,
      levels: [{ level: 'low', count: 2 }],
    });
    const out = renderReportHtml(m, lightColors);
    expect(out).toContain('3 days logged, 2 rated 4 or 5 of 5');
    expect(out).toContain('Clots: 1 day yes, 1 day no.');
    expect(out).toMatch(/heaviest flow logged heavy/);
  });

  it('leaves out categories that were never logged in the range', () => {
    const out = renderReportHtml(build(logs), lightColors);
    for (const label of ['Bloating', 'Fatigue', 'Sleep quality', 'Energy', 'Spotting'])
      expect(out).not.toContain(label);
    // A cramps day outside the range does not count.
    const old = logsOf(day('2025-01-01', [['cramps', 5]]), ...period('2026-11-01'));
    expect(renderReportHtml(build(old, '3m'), lightColors)).not.toContain('Cramps');
  });

  it('skips an entry with an unknown category id and a value of the wrong type, without a crash', () => {
    const odd = logsOf(
      day('2026-11-01', [
        ['menstrual_flow', 'light'],
        ['mystery_category', 3],
        ['cramps', 'loud' as unknown as EntryValue],
      ]),
    );
    const out = renderReportHtml(build(odd), lightColors);
    expect(out).not.toContain('mystery');
    expect(out).not.toContain('Cramps');
  });

  it('lists no flow section when no flow is logged, but still the symptoms', () => {
    const m = build(logsOf(day('2026-11-20', [['cramps', 4]])));
    const out = renderReportHtml(m, lightColors);
    expect(out).toContain('No periods logged in this range.');
    expect(out).not.toContain('>Flow<');
    expect(out).toContain('Cramps');
  });
});

describe('the stated last period', () => {
  it('is not reported as flow or as a period length: only the start date is hers', () => {
    const m = build(logsOf(day('2026-11-10', [['menstrual_flow', 'medium']], true)));
    expect(m.periods[0]).toMatchObject({ start: '2026-11-10', lengthDays: null });
    expect(m.flow[0].heaviest).toBeNull();
    const out = renderReportHtml(m, lightColors);
    expect(out).not.toContain('>Flow<');
    expect(out).not.toContain('medium');
  });
  it('keeps the logged days of a period that also has a seeded start', () => {
    const logs = logsOf(
      day('2026-11-10', [['menstrual_flow', 'medium']], true),
      day('2026-11-11', [['menstrual_flow', 'heavy']]),
    );
    const m = build(logs);
    expect(m.periods[0].lengthDays).toBe(2);
    expect(m.flow[0]).toMatchObject({ heaviest: 'heavy', days: [{ level: 'heavy', count: 1 }] });
  });
  it('leaves the average period length out when no period has a logged day', () => {
    const logs = logsOf(
      day('2026-08-01', [['menstrual_flow', 'medium']], true),
      day('2026-08-29', [['menstrual_flow', 'medium']], true),
      day('2026-09-26', [['menstrual_flow', 'medium']], true),
    );
    const m = build(logs);
    expect(m.summary).toMatchObject({ cycles: 2, averagePeriodDays: null });
    expect(renderReportHtml(m, lightColors)).not.toContain('Average period length');
  });
});

describe('estimated days', () => {
  it('marks a seeded start as estimated and explains it', () => {
    const logs = logsOf(day('2026-11-10', [['menstrual_flow', 'medium']], true));
    const m = build(logs);
    expect(m.periods[0].estimated).toBe(true);
    const out = renderReportHtml(m, lightColors);
    expect(out).toContain('(estimated)');
    expect(out).toContain('Estimated: the start date was entered during setup');
  });
  it('does not mark logged days', () => {
    const out = html(DEMO);
    expect(out).not.toContain('(estimated)');
    expect(out).not.toContain('Estimated:');
  });
});

describe('empty store', () => {
  it('builds an empty model and a report that still renders', () => {
    const m = build({});
    expect(m.flags.empty).toBe(true);
    expect(m.periods).toEqual([]);
    expect(m.summary).toBeNull();
    const out = renderReportHtml(m, lightColors);
    expect(out).toContain('No periods logged in this range.');
    expect(out).toContain(esc(REPORT_COPY.disclaimer));
  });
});

describe('words the report must never print', () => {
  const rich = {
    ...DEMO,
    ...logsOf(
      day('2026-10-12', [
        ['menstrual_flow', 'heavy'],
        ['clots', true],
        ['cramps', 5],
        ['mood', 'low'],
        ['spotting', true],
      ]),
    ),
  };
  const out = html(rich);
  const withoutDisclaimer = out.replace(esc(REPORT_COPY.disclaimer), '');

  it('ends with the disclaimer, once, as the last element', () => {
    expect(out.split(esc(REPORT_COPY.disclaimer))).toHaveLength(2);
    expect(out).toMatch(new RegExp(`<div class="foot">${esc(REPORT_COPY.disclaimer)}</div></body></html>$`));
  });
  it('names no condition and gives no verdict', () => {
    expect(withoutDisclaimer).not.toMatch(/normal|diagnos|pcos|ovulat|fertil|irregular|endometri|pregnan|healthy/i);
  });
  it('carries no email, account id or key', () => {
    expect(out).not.toMatch(/[\w.+-]+@[\w-]+\.[\w.]+/);
    expect(out).not.toMatch(/account|e-?mail|recovery|key/i);
  });
  it('loads nothing remote and runs nothing', () => {
    expect(out).not.toMatch(/http|<script|<link|@import|url\(|<img|<iframe/i);
  });
});

describe('escaping', () => {
  it('escapes < & and quotes in every value', () => {
    expect(esc(`<b>"Tom" & 'Jerry'</b>`)).toBe('&lt;b&gt;&quot;Tom&quot; &amp; &#39;Jerry&#39;&lt;/b&gt;');
    const evil = [
      {
        id: 'cramps',
        label: `<script>alert("x")</script> & 'q'`,
        group: 'symptoms',
        inputType: 'scale',
        icon: 'cramps',
      },
    ] as const;
    const model = buildReportModel(
      logsOf(day('2026-11-02', [['cramps', 4]])),
      evil as unknown as typeof CATEGORIES,
      reportRange('6m', TODAY),
      TODAY,
      28,
    );
    const out = renderReportHtml(model, lightColors);
    expect(out).not.toContain('<script');
    expect(out).toContain('&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt; &amp; &#39;q&#39;');
  });
  it('escapes the copy it is given', () => {
    const out = renderReportHtml(build(DEMO), lightColors, { ...REPORT_COPY, title: '<i>"Cycle" & co</i>' });
    expect(out).toContain('&lt;i&gt;&quot;Cycle&quot; &amp; co&lt;/i&gt;');
  });
});

describe('date range', () => {
  it('selects 3, 6, 12 months and all time, and includes a start on the first day', () => {
    expect(reportRange('3m', TODAY)).toEqual({ from: '2026-09-06', to: TODAY });
    expect(reportRange('6m', TODAY)).toEqual({ from: '2026-06-06', to: TODAY });
    expect(reportRange('12m', TODAY)).toEqual({ from: '2025-12-06', to: TODAY });
    expect(reportRange('all', TODAY)).toEqual({ from: null, to: TODAY });
    expect(reportRange('6m', '2026-08-31').from).toBe('2026-02-28'); // clamped to the month's length
    expect(reportRange('3m', '2026-01-15').from).toBe('2025-10-15'); // across a year
  });
  it('counts a period that starts exactly on the first day, not the day before, and not one after today', () => {
    const logs = logsOf(...period('2026-06-05'), ...period('2026-06-24'), ...period('2026-12-07'));
    const m = build(logs, '6m');
    expect(m.periods.map((p) => p.start)).toEqual(['2026-06-24']);
    const edge = logsOf(...period('2026-06-06'), ...period('2026-07-10'));
    expect(build(edge, '6m').periods.map((p) => p.start)).toEqual(['2026-06-06', '2026-07-10']);
  });
  it('all time lists every period and heads the report with her first logged day', () => {
    const m = build(DEMO, 'all');
    expect(m.periods).toHaveLength(9);
    expect(renderReportHtml(m, lightColors)).toContain('1 Mar 2026 to 6 Dec 2026');
  });
  it('heads a ranged report with the range', () => {
    expect(html(DEMO, '6m')).toContain('6 Jun 2026 to 6 Dec 2026');
  });
  it('a period in range keeps its cycle length when the next start is later', () => {
    const m = build(DEMO, '6m');
    expect(m.periods[0].start).toBe('2026-06-21');
    expect(m.periods[0].cycleDays).toBe(28);
  });
});

describe('file name', () => {
  it('is femmie-report-YYYY-MM-DD.pdf in the local date, not the UTC date', () => {
    // 01:30 local on 7 Dec is still 6 Dec in UTC for a positive offset: build it from local parts.
    const local = new Date(2026, 11, 7, 1, 30);
    expect(reportFileName(local)).toBe('femmie-report-2026-12-07.pdf');
    expect(localDate(new Date(2027, 0, 1, 23, 59))).toBe('2027-01-01');
  });
});

describe('formatDate', () => {
  it('reads the stored string', () => {
    expect(formatDate('2026-01-09')).toBe('9 Jan 2026');
  });
});
