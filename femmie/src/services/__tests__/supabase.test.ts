/**
 * Tests for the Supabase client configuration.
 *
 * The first test is a source-text assertion: the Supabase URL and anon key are never
 * hardcoded, only read from EXPO_PUBLIC_SUPABASE_URL / EXPO_PUBLIC_SUPABASE_ANON_KEY.
 * The rest cover the outage-safe fetch (E2) and the session storage key.
 */
import fs from 'fs';
import path from 'path';

process.env.EXPO_PUBLIC_SUPABASE_URL = 'https://testref.supabase.co';
process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY = 'anon-test-key';

jest.mock('expo-secure-store', () => ({
  WHEN_UNLOCKED_THIS_DEVICE_ONLY: 'x',
  getItemAsync: jest.fn(async () => null),
  setItemAsync: jest.fn(async () => {}),
  deleteItemAsync: jest.fn(async () => {}),
}));

// eslint-disable-next-line @typescript-eslint/no-var-requires
const { outageSafeFetch, AUTH_STORAGE_KEY, REQUEST_TIMEOUT_MS } = require('../supabase');

describe('supabase.ts configuration', () => {
  it('never hardcodes a Supabase URL or key — both come from process.env', () => {
    const source = fs.readFileSync(path.join(__dirname, '../supabase.ts'), 'utf8');
    expect(source).toContain('process.env.EXPO_PUBLIC_SUPABASE_URL');
    expect(source).toContain('process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY');
    expect(source).not.toMatch(/https:\/\/[a-z0-9]+\.supabase\.co/);
  });

  it('pins the storage key to the value supabase-js computes by default', () => {
    expect(AUTH_STORAGE_KEY).toBe('sb-testref-auth-token');
  });
});

describe('outageSafeFetch', () => {
  const realFetch = global.fetch;
  afterEach(() => {
    global.fetch = realFetch;
    jest.useRealTimers();
  });

  const respond = (status: number) => {
    global.fetch = jest.fn(async () => new Response('{}', { status })) as typeof fetch;
  };

  it('turns a 540 into 503 and leaves 401 and 200 alone', async () => {
    respond(540);
    expect((await outageSafeFetch('https://x.test')).status).toBe(503);
    respond(401);
    expect((await outageSafeFetch('https://x.test')).status).toBe(401);
    respond(200);
    expect((await outageSafeFetch('https://x.test')).status).toBe(200);
  });

  it('leaves the 5xx statuses auth-js already treats as an outage alone', async () => {
    for (const status of [500, 502, 504, 525]) {
      respond(status);
      expect((await outageSafeFetch('https://x.test')).status).toBe(status);
    }
  });

  it('rejects after 30 seconds when the request hangs', async () => {
    jest.useFakeTimers();
    global.fetch = jest.fn(() => new Promise(() => {})) as typeof fetch;
    const result = outageSafeFetch('https://x.test');
    const assertion = expect(result).rejects.toMatchObject({ name: 'AbortError' });
    jest.advanceTimersByTime(REQUEST_TIMEOUT_MS);
    await assertion;
  });
});
