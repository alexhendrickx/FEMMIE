/**
 * The doctor report as one HTML string (specs/doctor-report.md). Pure: no react-native or expo
 * imports. Inline CSS only, a system font stack, no image, script, link or remote resource.
 * Every value is HTML-escaped. It lists what she logged and never says what it means (D-029).
 */
import { PREDICTION_COPY } from './cycle';
import { formatDate, type ReportModel, type SymptomLine } from './doctorReport';

/** The colours the report prints in. The service passes `lightColors`: a report is always printed in light. */
export interface ReportPalette {
  text: string;
  textSecondary: string;
  periodConfirmed: string;
  border: string;
  noticeBackground: string;
  surface: string;
}

/** Every word of the report, in one place for the NL and FR translations (D-029). */
export const REPORT_COPY = {
  title: 'Cycle report',
  rangeJoin: 'to',
  madeOn: 'Made on {date}',
  disclaimer:
    'Made by Femmie from what the user logged. It describes her entries and is not medical advice or a diagnosis.',
  summaryTitle: 'Summary',
  summary: '{cycles} cycles. Cycle length: shortest {min} days, longest {max} days, median {median} days.',
  summaryPeriod: ' Average period length: {period} days.',
  periodsTitle: 'Periods',
  periodsEmpty: 'No periods logged in this range.',
  colStart: 'Period start',
  colPeriod: 'Period length',
  colCycle: 'Cycle length',
  days: '{n} days',
  estimated: 'estimated',
  longCycleMark: '*',
  longCycleNote: '* May include an unlogged period.',
  estimatedNote: 'Estimated: the start date was entered during setup, not logged on the day.',
  expectedTitle: 'Expected next period',
  expected: 'Next period expected between {from} and {to}',
  flowTitle: 'Flow',
  flowLine: 'Period starting {date}: heaviest flow logged {heaviest}. Days logged: {days}.',
  clots: 'Clots: {yes} yes, {no} no.',
  symptomsTitle: 'Symptoms and daily entries',
  symptomsIntro: 'Days logged in this range.',
  scale: '{days} logged, {high} rated 4 or 5 of 5',
  boolean: '{days} logged, {yes} marked yes',
  mood: '{days} logged: {levels}',
  count: '{days} logged',
  flowLevels: {
    spotting: 'spotting',
    light: 'light',
    medium: 'medium',
    heavy: 'heavy',
    very_heavy: 'very heavy',
  } as Record<string, string>,
} as const;

type CopyKey = keyof typeof REPORT_COPY;
export type ReportCopy = Record<Exclude<CopyKey, 'flowLevels'>, string> & { flowLevels: Record<string, string> };

/** HTML-escapes text for element content and attribute values. */
export function esc(value: string | number): string {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function fill(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_, k: string) => String(values[k] ?? ''));
}

const dayCount = (copy: ReportCopy, n: number) => (n === 1 ? '1 day' : fill(copy.days, { n }));

/** `3 Jan and 9 Jan 2027`: the year is written once when both days share it. */
function windowText(copy: ReportCopy, from: string, to: string): string {
  const sameYear = from.slice(0, 4) === to.slice(0, 4);
  const start = sameYear ? formatDate(from).replace(/ \d{4}$/, '') : formatDate(from);
  return fill(copy.expected, { from: start, to: formatDate(to) });
}

function symptomText(copy: ReportCopy, line: SymptomLine): string {
  switch (line.kind) {
    case 'scale':
      return fill(copy.scale, { days: dayCount(copy, line.days), high: line.high });
    case 'boolean':
      return fill(copy.boolean, { days: dayCount(copy, line.days), yes: line.yes });
    case 'mood':
      return fill(copy.mood, {
        days: dayCount(copy, line.days),
        levels: line.levels.map((l) => `${l.count} ${l.level}`).join(', '),
      });
    case 'count':
      return fill(copy.count, { days: dayCount(copy, line.days) });
  }
}

function css(p: ReportPalette): string {
  return `
@page { size: A4; margin: 14mm 14mm 16mm 14mm; }
* { box-sizing: border-box; }
body { margin: 0; color: ${p.text}; background: ${p.surface}; font-family: -apple-system, 'Helvetica Neue', Helvetica, Arial, sans-serif; font-size: 11pt; line-height: 1.4; }
h1 { font-size: 20pt; margin: 0 0 2pt 0; color: ${p.periodConfirmed}; }
h2 { font-size: 13pt; margin: 18pt 0 6pt 0; padding-bottom: 3pt; border-bottom: 1px solid ${p.border}; }
.meta { color: ${p.textSecondary}; margin: 0; }
p { margin: 4pt 0; }
table { width: 100%; border-collapse: collapse; }
th { text-align: left; font-weight: 600; color: ${p.textSecondary}; font-size: 10pt; }
th, td { padding: 4pt 6pt; border-bottom: 1px solid ${p.border}; }
thead { display: table-header-group; }
tr { page-break-inside: avoid; }
.tag { color: ${p.textSecondary}; font-style: italic; }
.note { color: ${p.textSecondary}; font-size: 9.5pt; }
.box { background: ${p.noticeBackground}; padding: 8pt 10pt; border-radius: 6pt; }
ul { margin: 4pt 0; padding-left: 16pt; }
li { margin: 2pt 0; }
.foot { margin-top: 24pt; padding-top: 6pt; border-top: 1px solid ${p.border}; color: ${p.textSecondary}; font-size: 8.5pt; text-align: center; page-break-inside: avoid; }
`;
}

/** The whole report as an HTML document. `copy` is swappable for translations. */
export function renderReportHtml(model: ReportModel, palette: ReportPalette, copy: ReportCopy = REPORT_COPY): string {
  const parts: string[] = [];
  const { range, periods, summary, prediction, flow, symptoms, flags } = model;

  const rangeText = `${model.rangeFrom ? formatDate(model.rangeFrom) : formatDate(range.to)} ${copy.rangeJoin} ${formatDate(range.to)}`;
  parts.push(
    `<h1>${esc(copy.title)}</h1>`,
    `<p class="meta">${esc(rangeText)}</p>`,
    `<p class="meta">${esc(fill(copy.madeOn, { date: formatDate(model.madeOn) }))}</p>`,
  );

  if (summary) {
    parts.push(
      `<h2>${esc(copy.summaryTitle)}</h2>`,
      `<p>${esc(
        fill(copy.summary, {
          cycles: summary.cycles,
          min: summary.shortest,
          max: summary.longest,
          median: summary.median,
        }) +
          (summary.averagePeriodDays === null ? '' : fill(copy.summaryPeriod, { period: summary.averagePeriodDays })),
      )}</p>`,
    );
  }

  parts.push(`<h2>${esc(copy.periodsTitle)}</h2>`);
  if (periods.length === 0) {
    parts.push(`<p>${esc(copy.periodsEmpty)}</p>`);
  } else {
    const rows = periods
      .map((p) => {
        const start =
          esc(formatDate(p.start)) + (p.estimated ? ` <span class="tag">(${esc(copy.estimated)})</span>` : '');
        const cycle =
          p.cycleDays === null ? '' : esc(dayCount(copy, p.cycleDays)) + (p.longCycle ? esc(copy.longCycleMark) : '');
        return `<tr><td>${start}</td><td>${p.lengthDays === null ? '' : esc(dayCount(copy, p.lengthDays))}</td><td>${cycle}</td></tr>`;
      })
      .join('');
    parts.push(
      `<table><thead><tr><th>${esc(copy.colStart)}</th><th>${esc(copy.colPeriod)}</th><th>${esc(copy.colCycle)}</th></tr></thead><tbody>${rows}</tbody></table>`,
    );
    if (flags.hasLongCycle) parts.push(`<p class="note">${esc(copy.longCycleNote)}</p>`);
    if (flags.hasEstimated) parts.push(`<p class="note">${esc(copy.estimatedNote)}</p>`);
  }

  if (prediction && prediction.windowStart && prediction.windowEnd) {
    parts.push(
      `<h2>${esc(copy.expectedTitle)}</h2>`,
      `<p class="box">${esc(windowText(copy, prediction.windowStart, prediction.windowEnd))}</p>`,
      `<p class="note">${esc(prediction.basis)}</p>`,
    );
    if (prediction.irregular) parts.push(`<p class="note">${esc(PREDICTION_COPY.irregularNote)}</p>`);
  }

  if (flow.some((f) => f.heaviest !== null)) {
    const items = flow
      .filter((f) => f.heaviest !== null)
      .map((f) => {
        const days = f.days.map((d) => `${d.count} ${copy.flowLevels[d.level] ?? d.level}`).join(', ');
        const line = fill(copy.flowLine, {
          date: formatDate(f.start),
          heaviest: copy.flowLevels[f.heaviest as string] ?? (f.heaviest as string),
          days,
        });
        const clots = f.clots
          ? ` ${fill(copy.clots, { yes: dayCount(copy, f.clots.yes), no: dayCount(copy, f.clots.no) })}`
          : '';
        return `<li>${esc(line + clots)}</li>`;
      })
      .join('');
    parts.push(`<h2>${esc(copy.flowTitle)}</h2>`, `<ul>${items}</ul>`);
  }

  if (symptoms.length) {
    const items = symptoms
      .map((s) => `<li><strong>${esc(s.label)}</strong>: ${esc(symptomText(copy, s))}</li>`)
      .join('');
    parts.push(
      `<h2>${esc(copy.symptomsTitle)}</h2>`,
      `<p class="note">${esc(copy.symptomsIntro)}</p>`,
      `<ul>${items}</ul>`,
    );
  }

  return (
    `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">` +
    `<meta name="viewport" content="width=device-width, initial-scale=1">` +
    `<title>${esc(copy.title)}</title><style>${css(palette)}</style></head><body>` +
    parts.join('') +
    `<div class="foot">${esc(copy.disclaimer)}</div></body></html>`
  );
}
