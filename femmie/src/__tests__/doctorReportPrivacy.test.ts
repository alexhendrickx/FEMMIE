/**
 * Source guards for the doctor report (specs/doctor-report.md, Privacy rules and acceptance criteria):
 * made on the phone, nothing sent, nothing logged, no framework in the pure layer, no double tap.
 */
import fs from 'fs';
import path from 'path';

const root = path.join(__dirname, '..');
const read = (f: string) => fs.readFileSync(path.join(root, f), 'utf8');

const LIB = ['lib/doctorReport.ts', 'lib/doctorReportHtml.ts'];
const FILES = [...LIB, 'services/doctorReport.ts', 'components/You/DoctorReportSheet.tsx'];

describe('doctor report privacy', () => {
  it('finds its files', () => {
    for (const f of FILES) expect(fs.existsSync(path.join(root, f))).toBe(true);
  });
  it('calls no console method', () => {
    expect(FILES.filter((f) => /\bconsole\s*\./.test(read(f)))).toEqual([]);
  });
  it('makes no network call and has no analytics, Supabase or crash breadcrumb', () => {
    expect(FILES.filter((f) => /fetch\(|XMLHttpRequest|supabase|analytics|breadcrumb|Sentry/i.test(read(f)))).toEqual(
      [],
    );
  });
  it('keeps the pure layer free of react-native, expo and the stores', () => {
    for (const f of LIB) {
      const imports = read(f).match(/from '[^']+'/g) ?? [];
      expect(imports.filter((i) => /react-native|expo|store|services|theme\/colors/.test(i))).toEqual([]);
    }
  });
  it('reads no account, key or email', () => {
    expect(
      FILES.slice(0, 3).filter((f) => /email|session|secretKey|recovery|encryptionStore|authService/i.test(read(f))),
    ).toEqual([]);
  });
  it('never writes an HTML file: the HTML goes to the printer as a string', () => {
    expect(read('services/doctorReport.ts')).not.toMatch(/\.html|writeAsString|\.write\(/);
  });
  it('the sheet ignores a second tap while a report is being made', () => {
    expect(read('components/You/DoctorReportSheet.tsx')).toMatch(
      /const run = async \(\) => \{\s*if \(inFlight\.current \|\| busy \|\| !hasData\) return;\s*inFlight\.current = true;/,
    );
  });
  it('the sheet shows the file warning and keeps the range stateless (reset on close)', () => {
    const sheet = read('components/You/DoctorReportSheet.tsx');
    expect(sheet).toMatch(/The file is not encrypted/);
    expect(sheet).toMatch(/setKind\(DEFAULT_RANGE\)/);
  });
  it('would catch a network call', () => {
    expect(/fetch\(/.test("fetch('https://x')")).toBe(true);
  });
});
