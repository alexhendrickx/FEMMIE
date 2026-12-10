/**
 * Source guards for the season card (specs/season-card.md, Privacy, AC 5): nothing about a season,
 * the choices or the image is logged, sent or tracked, and no number or date is drawn on the card.
 */
import fs from 'fs';
import path from 'path';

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
  'lib/pngMetadata.ts',
  'theme/seasons.ts',
  'store/seasonStore.ts',
  'services/seasonShare.ts',
  ...(fs.existsSync(path.join(root, 'components/Season')) ? walk(path.join(root, 'components/Season')).map((f) => path.relative(root, f)) : []),
];
const read = (f: string) => fs.readFileSync(path.join(root, f), 'utf8');

describe('season card privacy', () => {
  it('finds the season files', () => {
    expect(FILES.length).toBeGreaterThanOrEqual(7);
    for (const f of FILES) expect(fs.existsSync(path.join(root, f))).toBe(true);
  });
  it('calls no console method', () => {
    expect(FILES.filter((f) => /\bconsole\s*\./.test(read(f)))).toEqual([]);
  });
  it('makes no network call and has no analytics or crash breadcrumb', () => {
    expect(FILES.filter((f) => /fetch\(|XMLHttpRequest|supabase|analytics|breadcrumb|Sentry/i.test(read(f)))).toEqual([]);
  });
  it('draws no date or cycle number: the card component reads no log, store or date helper', () => {
    const card = FILES.filter((f) => f.startsWith('components/Season/SeasonCard'));
    expect(card.length).toBeGreaterThan(0);
    for (const f of card) {
      const imports = read(f).match(/from '[^']+'/g) ?? [];
      expect(imports.filter((i) => /store|services|health|utils|CycleCalendar|lib\/cycle|lib\/dayDetail/.test(i))).toEqual([]);
    }
  });
  it('would catch a console call', () => {
    expect(/\bconsole\s*\./.test("console.log(season)")).toBe(true);
  });
});
