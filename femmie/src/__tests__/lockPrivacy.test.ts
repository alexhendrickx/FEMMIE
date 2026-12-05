import * as fs from 'fs';
import * as path from 'path';
import { CATEGORIES } from '../data/categories';

const read = (rel: string) => fs.readFileSync(path.resolve(__dirname, '..', rel), 'utf8');

describe('LockScreen shows no data', () => {
  const src = read('components/AppLock/LockScreen.tsx');
  it('imports no store, service or health data', () => {
    const imports = src.match(/from '[^']+'/g) ?? [];
    expect(imports.filter((i) => /store|services|data\/|health|context/.test(i))).toEqual([]);
  });
  it('calls no hook that reads state', () => expect(src).not.toMatch(/use[A-Z]\w*Store|useAuth/));
});

describe('the daily reminder leaks no health text', () => {
  const src = read('utils/notifications.ts');
  const title = /title: '([^']+)'/.exec(src)![1];
  const body = /body: '([^']+)'/.exec(src)![1];
  it('keeps the agreed copy', () => {
    expect(title).toBe('How was your day?');
    expect(body).toBe('Take a moment to log how you felt today.');
  });
  it('contains none of the category labels', () => {
    for (const c of CATEGORIES) {
      expect(`${title} ${body}`.toLowerCase()).not.toContain(c.label.toLowerCase());
    }
  });
});
