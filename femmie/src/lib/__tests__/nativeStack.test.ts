import { backTitleFor, popRoutes } from '../nativeStack';

const r = (key: string, title = key) => ({ key, title });
const abc = [r('a'), r('b'), r('c')];

describe('popRoutes', () => {
  it('drops the top route after one system pop', () => {
    expect(popRoutes(abc, 'c', 1).map((x) => x.key)).toEqual(['a', 'b']);
  });
  it('drops several after the long-press back menu', () => {
    expect(popRoutes(abc, 'c', 2).map((x) => x.key)).toEqual(['a']);
  });
  it('never drops the root, even on overshoot', () => {
    expect(popRoutes(abc, 'c', 9).map((x) => x.key)).toEqual(['a']);
    expect(popRoutes([r('a')], 'a', 1)).toHaveLength(1);
  });
  it('ignores an unknown key', () => {
    expect(popRoutes(abc, 'zzz', 1)).toBe(abc);
  });
  it('ignores a single pop reported for a screen that is not on top (stale or duplicate event)', () => {
    expect(popRoutes(abc, 'b', 1)).toBe(abc);
  });
  it('ignores a count that is not a positive integer', () => {
    expect(popRoutes(abc, 'c', 0)).toBe(abc);
    expect(popRoutes(abc, 'c', -1)).toBe(abc);
    expect(popRoutes(abc, 'c', 1.5)).toBe(abc);
    expect(popRoutes(abc, 'c', NaN)).toBe(abc);
  });
});

describe('backTitleFor', () => {
  it('is the title of the route below, none on the root', () => {
    const routes = [r('l', 'You'), r('s', 'Settings'), r('b', 'Backup')];
    expect(backTitleFor(routes, 0)).toBeUndefined();
    expect(backTitleFor(routes, 1)).toBe('You');
    expect(backTitleFor(routes, 2)).toBe('Settings');
  });
});
