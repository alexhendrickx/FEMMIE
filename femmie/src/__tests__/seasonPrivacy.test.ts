/**
 * Source guards for the season card (specs/season-card.md, Privacy, AC 5): nothing about a season,
 * the choices or the image is logged, sent or tracked, and no number or date is drawn on the card.
 */
import fs from 'fs';
import path from 'path';
import { bandRuns, shareBand } from '../lib/recap';

const root = path.join(__dirname, '..');

function walk(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) return e.name === '__tests__' ? [] : walk(full);
    return /\.tsx?$/.test(e.name) ? [full] : [];
  });
}

/** Every file that handles a season or the card image. */
const FILES = [
  'lib/season.ts',
  'lib/seasonCard.ts',
  'lib/recap.ts',
  'lib/recapCard.ts',
  'lib/pngMetadata.ts',
  'theme/seasons.ts',
  'store/seasonStore.ts',
  'services/seasonShare.ts',
  ...(fs.existsSync(path.join(root, 'components/Season'))
    ? walk(path.join(root, 'components/Season')).map((f) => path.relative(root, f))
    : []),
];
const read = (f: string) => fs.readFileSync(path.join(root, f), 'utf8');

describe('season card privacy', () => {
  it('finds the season files', () => {
    expect(FILES.length).toBeGreaterThanOrEqual(9);
    for (const f of FILES) expect(fs.existsSync(path.join(root, f))).toBe(true);
  });
  it('calls no console method', () => {
    expect(FILES.filter((f) => /\bconsole\s*\./.test(read(f)))).toEqual([]);
  });
  it('makes no network call and has no analytics or crash breadcrumb', () => {
    expect(FILES.filter((f) => /fetch\(|XMLHttpRequest|supabase|analytics|breadcrumb|Sentry/i.test(read(f)))).toEqual(
      [],
    );
  });
  it('draws no date or cycle number: the card component reads no log, store or date helper', () => {
    const card = FILES.filter((f) => /^components\/Season\/(Season|Recap)Card/.test(f));
    expect(card.length).toBeGreaterThan(0);
    for (const f of card) {
      const imports = read(f).match(/from '[^']+'/g) ?? [];
      expect(
        imports.filter((i) => /store|services|health|utils|CycleCalendar|lib\/cycle|lib\/dayDetail/.test(i)),
      ).toEqual([]);
    }
  });
  it('draws no count on the recap card: it takes the year and the season days, nothing else', () => {
    const card = read('components/Season/RecapCard.tsx');
    expect(card).not.toMatch(/summary|loggedDays|cycles|seasonDays|length\}/);
    // The only text nodes: the brand, the year, the line and the endorsement.
    expect((card.match(/<SvgText\b/g) ?? []).length).toBe(4);
    expect(card).toMatch(/\{String\(year\)\}/);
    expect(card).toMatch(/RECAP_COPY\.cardLine/);
  });
  it('draws the shared band only from shareBand: blurred to months, gaps take a neighbour (D-049, D-050)', () => {
    const card = read('components/Season/RecapCard.tsx');
    expect(card).toMatch(/bandRects\(bandRuns\(shareBand\(days, year\)\)/);
    expect(card).not.toMatch(/blurByMonth|bandRuns\(days\b/);
    expect(card.match(/bandRuns\(/g)).toHaveLength(1);
    expect(card.match(/bandRects\(/g)).toHaveLength(1);
  });

  it('the shared band never shows a gap that could mean missed periods (D-050)', () => {
    const run = (n: number, v: 'winter' | 'summer' | 'between' | null) => Array(n).fill(v) as (typeof v)[];
    const cases = [
      [...run(31, 'winter'), ...run(59, 'between'), ...run(275, 'summer')], // mid-year
      [...run(31, 'winter'), ...run(334, null)], // end
      [...run(59, null), ...run(306, 'summer')], // start
      [...run(31, null), ...run(59, 'winter'), ...run(60, 'between'), ...run(30, 'summer'), ...run(185, null)], // two gaps + start
    ];
    for (const d of cases) {
      const out = shareBand(d as never, 2026);
      expect(out).toHaveLength(365);
      expect(out).not.toContain(null);
      expect(out).not.toContain('between');
      expect(bandRuns(out).every((r) => r.season !== null)).toBe(true);
    }
  });

  it('the recap screen offers Share only when the band has a season (D-050)', () => {
    const screen = read('components/Season/RecapScreen.tsx');
    expect(screen).toMatch(/canShareBand\(days, year\)/);
    expect(screen).toMatch(/shareable \?/);
  });

  it('keeps the counts on the in-app screen, outside the capture', () => {
    const screen = read('components/Season/RecapScreen.tsx');
    expect(screen).toMatch(/recapSummary/);
    expect(screen.match(/<RecapCard[^>]*summary/g)).toBeNull();
  });
  it('would catch a console call', () => {
    expect(/\bconsole\s*\./.test('console.log(season)')).toBe(true);
  });
});
