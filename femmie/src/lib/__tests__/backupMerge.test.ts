import {
  PAD_BLOCK,
  PUSH_CHUNK,
  PULL_PAGE,
  applySeedRule,
  buildEnvelope,
  chunk,
  mergeRemote,
  newestLogDate,
  parseEnvelope,
  selectDirty,
} from '../backupMerge';
import type { DailyLog } from '../../types/logging';
import type { BackupRecord } from '../../types/backup';

const log = (date: string, savedAt: string, extra: Partial<DailyLog> = {}): DailyLog => ({
  date,
  cycleDay: 1,
  entries: [{ categoryId: 'menstrual_flow', value: 'medium' }],
  savedAt,
  ...extra,
});
const rec = (date: string, savedAt: string, withLog = true): BackupRecord => ({
  date,
  savedAt,
  log: withLog ? log(date, savedAt) : null,
});
const empty = { logs: {}, tombstones: {} };

describe('envelope', () => {
  it('pads to a multiple of 512 bytes and parses back', () => {
    const r = rec('2026-11-03', '2026-11-03T10:00:00.000Z');
    const text = buildEnvelope(r);
    expect(new TextEncoder().encode(text).length % PAD_BLOCK).toBe(0);
    expect(parseEnvelope(text)).toEqual(r);
  });

  it('pads multi-byte content by byte length, and a tombstone round-trips', () => {
    const r = {
      ...rec('2026-11-03', '2026-11-03T10:00:00.000Z'),
      log: log('2026-11-03', 'x', { entries: [{ categoryId: 'é€', value: 'a' as never }] }),
    };
    expect(new TextEncoder().encode(buildEnvelope(r)).length % PAD_BLOCK).toBe(0);
    const tomb = rec('2026-11-04', '2026-11-04T10:00:00.000Z', false);
    expect(parseEnvelope(buildEnvelope(tomb))).toEqual(tomb);
  });

  it('rejects invalid JSON, wrong versions, bad dates and a log for another day', () => {
    expect(parseEnvelope('{nope')).toBeNull();
    expect(parseEnvelope(JSON.stringify({ v: 2, date: '2026-11-03', savedAt: 'x', log: null }))).toBeNull();
    expect(parseEnvelope(JSON.stringify({ v: 1, date: '03-11-2026', savedAt: 'x', log: null }))).toBeNull();
    expect(
      parseEnvelope(JSON.stringify({ v: 1, date: '2026-11-03', savedAt: 'x', log: log('2026-11-04', 'x') })),
    ).toBeNull();
  });

  it('exposes the documented limits', () => {
    expect([PUSH_CHUNK, PULL_PAGE]).toEqual([100, 500]);
  });
});

describe('mergeRemote', () => {
  it('takes the server record when there is no local version', () => {
    const r = mergeRemote(empty, [rec('2026-11-01', '2026-11-01T10:00:00.000Z')], {});
    expect(Object.keys(r.logs)).toEqual(['2026-11-01']);
    expect(r.synced['2026-11-01']).toBe('2026-11-01T10:00:00.000Z');
    expect(r.changed).toBe(true);
  });

  it('newer wins in both directions and a tie goes to the server', () => {
    const local = { logs: { '2026-11-01': log('2026-11-01', '2026-11-01T11:00:00.000Z') }, tombstones: {} };
    const older = mergeRemote(local, [rec('2026-11-01', '2026-11-01T10:00:00.000Z')], {});
    expect(older.logs['2026-11-01'].savedAt).toBe('2026-11-01T11:00:00.000Z');
    expect(older.synced['2026-11-01']).toBe('2026-11-01T10:00:00.000Z');
    expect(older.changed).toBe(false);

    const newer = mergeRemote(local, [rec('2026-11-01', '2026-11-01T12:00:00.000Z')], {});
    expect(newer.logs['2026-11-01'].savedAt).toBe('2026-11-01T12:00:00.000Z');

    const server = {
      ...rec('2026-11-01', '2026-11-01T11:00:00.000Z'),
      log: log('2026-11-01', '2026-11-01T11:00:00.000Z', { cycleDay: 9 }),
    };
    expect(mergeRemote(local, [server], {}).logs['2026-11-01'].cycleDay).toBe(9);
  });

  it('a tombstone at 12:00 removes an 11:00 log; a 13:00 log survives it; ties keep the server copy', () => {
    const day = '2026-11-01';
    const withLog = { logs: { [day]: log(day, '2026-11-01T11:00:00.000Z') }, tombstones: {} };
    const gone = mergeRemote(withLog, [rec(day, '2026-11-01T12:00:00.000Z', false)], {});
    expect(gone.logs[day]).toBeUndefined();
    expect(gone.tombstones[day]).toBe('2026-11-01T12:00:00.000Z');

    const survivor = { logs: { [day]: log(day, '2026-11-01T13:00:00.000Z') }, tombstones: {} };
    const kept = mergeRemote(survivor, [rec(day, '2026-11-01T12:00:00.000Z', false)], {});
    expect(kept.logs[day].savedAt).toBe('2026-11-01T13:00:00.000Z');
    expect(selectDirty(kept, kept.synced).map((d) => d.date)).toEqual([day]);

    const tombLocal = { logs: {}, tombstones: { [day]: '2026-11-01T12:00:00.000Z' } };
    const revived = mergeRemote(tombLocal, [rec(day, '2026-11-01T13:00:00.000Z')], {});
    expect(revived.logs[day]).toBeDefined();
    expect(revived.tombstones[day]).toBeUndefined();
    const tie = mergeRemote(tombLocal, [rec(day, '2026-11-01T12:00:00.000Z')], {});
    expect(tie.logs[day]).toBeDefined();
  });

  it('treats an unparseable savedAt as oldest', () => {
    const day = '2026-11-01';
    const local = { logs: { [day]: log(day, '2020-01-01T00:00:00.000Z') }, tombstones: {} };
    const r = mergeRemote(local, [{ ...rec(day, 'garbage'), log: log(day, 'garbage', { cycleDay: 7 }) }], {});
    expect(r.logs[day].cycleDay).toBe(1);
    const badLocal = { logs: { [day]: log(day, 'garbage') }, tombstones: {} };
    expect(mergeRemote(badLocal, [rec(day, '2020-01-01T00:00:00.000Z')], {}).logs[day].savedAt).toBe(
      '2020-01-01T00:00:00.000Z',
    );
  });

  it('a seeded local log loses to any server record for its day', () => {
    const day = '2026-11-01';
    const local = { logs: { [day]: log(day, '2026-12-01T00:00:00.000Z', { seeded: true }) }, tombstones: {} };
    const r = mergeRemote(local, [rec(day, '2026-11-01T10:00:00.000Z')], {});
    expect(r.logs[day].seeded).toBeUndefined();
    expect(r.logs[day].savedAt).toBe('2026-11-01T10:00:00.000Z');
  });
});

describe('selectDirty and chunk', () => {
  it('returns days whose savedAt differs from synced, newest first, tombstones included', () => {
    const local = {
      logs: {
        '2026-11-01': log('2026-11-01', '2026-11-01T10:00:00.000Z'),
        '2026-11-02': log('2026-11-02', '2026-11-02T10:00:00.000Z'),
      },
      tombstones: { '2026-11-03': '2026-11-03T10:00:00.000Z' },
    };
    const synced = { '2026-11-01': '2026-11-01T10:00:00.000Z' };
    expect(selectDirty(local, synced).map((d) => d.date)).toEqual(['2026-11-03', '2026-11-02']);
    expect(selectDirty(local, synced)[0].log).toBeNull();
  });

  it('chunks into groups of at most the size', () => {
    expect(chunk([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
    expect(chunk([], 2)).toEqual([]);
  });
});

describe('applySeedRule', () => {
  const seed = log('2026-10-01', 't', { seeded: true });

  it('removes an unsynced seed on or before the newest server log, with no tombstone', () => {
    const r = applySeedRule({ '2026-10-01': seed }, {}, '2026-11-03');
    expect(r.removed).toEqual(['2026-10-01']);
    expect(r.logs).toEqual({});
  });

  it('keeps it when every backup log is older or the backup is empty', () => {
    expect(applySeedRule({ '2026-10-01': seed }, {}, '2026-09-01').removed).toEqual([]);
    expect(applySeedRule({ '2026-10-01': seed }, {}, null).removed).toEqual([]);
  });

  it('keeps seeds with a server record, and logs that are not seeds', () => {
    expect(applySeedRule({ '2026-10-01': seed }, { '2026-10-01': 'x' }, '2026-11-03').removed).toEqual([]);
    expect(applySeedRule({ '2026-10-01': log('2026-10-01', 't') }, {}, '2026-11-03').removed).toEqual([]);
  });

  it('newestLogDate ignores tombstones', () => {
    expect(newestLogDate([rec('2026-11-01', 'x'), rec('2026-12-01', 'y', false)])).toBe('2026-11-01');
    expect(newestLogDate([])).toBeNull();
  });
});
