import { CATEGORIES } from '../../data/categories';
import type { DailyLog } from '../../types/logging';
import {
  CSV_BOM,
  buildExportCsv,
  buildExportJson,
  csvCell,
  exportFileName,
  hasExportableData,
  readableValue,
} from '../exportData';

const NOW = new Date('2026-12-05T10:30:00Z');

const logs: Record<string, DailyLog> = {
  '2026-12-03': {
    date: '2026-12-03',
    cycleDay: 3,
    savedAt: '2026-12-03T20:00:00.000Z',
    entries: [
      { categoryId: 'menstrual_flow', value: 'very_heavy' },
      { categoryId: 'cramps', value: 4 },
      { categoryId: 'headache', value: true },
      { categoryId: 'clots', value: false },
      { categoryId: 'mood', value: 'okay' },
    ],
  },
  '2026-12-01': {
    date: '2026-12-01',
    cycleDay: 1,
    savedAt: '2026-12-01T20:00:00.000Z',
    entries: [{ categoryId: 'menstrual_flow', value: 'medium' }],
    seeded: true,
  },
  '2026-12-02': {
    date: '2026-12-02',
    cycleDay: 2,
    savedAt: '2026-12-02T20:00:00.000Z',
    entries: [{ categoryId: 'old_category', value: 2 }],
  },
};

/** A small RFC 4180 parser for the round trip. */
function parseCsv(text: string): string[][] {
  const body = text.replace(CSV_BOM, '');
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < body.length; i++) {
    const c = body[i];
    if (quoted) {
      if (c === '"' && body[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') {
      row.push(cell);
      cell = '';
    } else if (c === '\r') continue;
    else if (c === '\n') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else cell += c;
  }
  return rows;
}

describe('exportFileName', () => {
  it('uses the local date', () => {
    const local = new Date(2026, 11, 5, 23, 59);
    expect(exportFileName('json', local)).toBe('femmie-export-2026-12-05.json');
    expect(exportFileName('csv', local)).toBe('femmie-export-2026-12-05.csv');
  });
  it('matches the documented pattern', () =>
    expect(exportFileName('json', NOW)).toMatch(/^femmie-export-\d{4}-\d{2}-\d{2}\.(json|csv)$/));
});

describe('buildExportJson', () => {
  const out = JSON.parse(buildExportJson({ logs, cycleLengthPref: 30 }, NOW));
  it('has the format header and settings', () => {
    expect(out).toMatchObject({
      format: 'femmie-export',
      version: 1,
      exportedAt: '2026-12-05T10:30:00.000Z',
      settings: { cycleLengthPref: 30 },
    });
  });
  it('lists the days ascending with raw values', () => {
    expect(out.days.map((d: { date: string }) => d.date)).toEqual(['2026-12-01', '2026-12-02', '2026-12-03']);
    expect(out.days[2].entries).toContainEqual({ categoryId: 'menstrual_flow', value: 'very_heavy' });
    expect(out.days[2].entries).toContainEqual({ categoryId: 'headache', value: true });
  });
  it('marks only a seeded day as estimated', () => {
    expect(out.days[0].estimated).toBe(true);
    expect('estimated' in out.days[1]).toBe(false);
  });
  it('has no tombstones, email, key or recovery field', () => {
    for (const field of ['tombstones', 'email', 'key', 'recovery', 'synced', 'token']) {
      expect(Object.keys(out)).not.toContain(field);
    }
  });
  it('is valid for an empty store', () => {
    expect(JSON.parse(buildExportJson({ logs: {}, cycleLengthPref: 28 }, NOW)).days).toEqual([]);
  });
});

describe('no key material in the output', () => {
  // Everything secret the app holds is deliberately dropped by the builder, even when it is
  // sitting in the same objects the service reads from. Plant fake secrets and scan both formats.
  const secrets = [
    'SECRET-DEK-BASE64',
    'SECRET-BACKUP-KEY',
    'RECOVERY-CODE-1234',
    'someone@example.com',
    'refresh-token-xyz',
  ];
  const poisoned = {
    logs,
    cycleLengthPref: 28,
    tombstones: { '2026-11-30': '2026-12-01T00:00:00Z' },
    email: secrets[3],
    dek: secrets[0],
    backupKey: secrets[1],
    recoveryCode: secrets[2],
    session: { refresh_token: secrets[4] },
    synced: { abc: 'hash' },
  };
  it('keeps every secret and tombstone out of JSON and CSV', () => {
    const json = buildExportJson(poisoned, NOW);
    const csv = buildExportCsv(poisoned.logs, CATEGORIES);
    for (const text of [json, csv]) {
      for (const secret of secrets) expect(text).not.toContain(secret);
      expect(text).not.toContain('2026-11-30');
      expect(text).not.toMatch(/tombstone|dek|backupKey|recovery|refresh_token|synced/i);
    }
  });
});

describe('csvCell and readableValue', () => {
  it('quotes commas, quotes and line breaks', () => {
    expect(csvCell('a,b')).toBe('"a,b"');
    expect(csvCell('say "hi"')).toBe('"say ""hi"""');
    expect(csvCell('a\nb')).toBe('"a\nb"');
  });
  it('defuses formula starts', () => {
    for (const bad of ['=SUM(A1)', '+1', '-1', '@x']) expect(csvCell(bad).startsWith("'")).toBe(true);
  });
  it('leaves plain values and empty cells alone', () => {
    expect(csvCell('light')).toBe('light');
    expect(csvCell(3)).toBe('3');
    expect(csvCell(undefined)).toBe('');
  });
  it('renders readable values', () => {
    expect(readableValue('very_heavy')).toBe('very heavy');
    expect(readableValue(true)).toBe('yes');
    expect(readableValue(false)).toBe('no');
    expect(readableValue(4)).toBe(4);
    expect(readableValue(7.5)).toBe(7.5);
  });
});

describe('buildExportCsv', () => {
  const csv = buildExportCsv(logs, CATEGORIES);
  const rows = parseCsv(csv);
  const header = rows[0];
  const col = (name: string) => header.indexOf(name);

  it('starts with a BOM and uses CRLF', () => {
    expect(csv.startsWith(CSV_BOM)).toBe(true);
    expect(csv).toContain('\r\n');
  });
  it('has the header: date, cycle_day, category labels, an unknown id, saved_at', () => {
    expect(header.slice(0, 3)).toEqual(['date', 'cycle_day', 'Flow']);
    expect(header).toContain('Sleep quality');
    expect(header[header.length - 2]).toBe('old_category');
    expect(header[header.length - 1]).toBe('saved_at');
  });
  it('has one row per day, ascending, and a seeded day is an ordinary row', () => {
    expect(rows.length).toBe(4);
    expect(rows.slice(1).map((r) => r[0])).toEqual(['2026-12-01', '2026-12-02', '2026-12-03']);
    expect(csv).not.toMatch(/estimated/i);
  });
  it('round trips numbers, flags and text back to the stored days', () => {
    const day = rows.find((r) => r[0] === '2026-12-03')!;
    expect(Number(day[1])).toBe(3);
    expect(day[col('Flow')]).toBe('very heavy');
    expect(Number(day[col('Cramps')])).toBe(4);
    expect(day[col('Headache')]).toBe('yes');
    expect(day[col('Clots')]).toBe('no');
    expect(day[col('Mood')]).toBe('okay');
    expect(day[col('Fatigue')]).toBe('');
    expect(day[col('saved_at')]).toBe('2026-12-03T20:00:00.000Z');
  });
  it('gives an unknown category its own column without crashing', () => {
    const day = rows.find((r) => r[0] === '2026-12-02')!;
    expect(Number(day[col('old_category')])).toBe(2);
  });
  it('is just a header for an empty store', () => {
    expect(parseCsv(buildExportCsv({}, CATEGORIES))).toHaveLength(1);
  });
});

describe('hasExportableData', () => {
  it('is false for an empty store and true with a day', () => {
    expect(hasExportableData({})).toBe(false);
    expect(hasExportableData(logs)).toBe(true);
  });
});
