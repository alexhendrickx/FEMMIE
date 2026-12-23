import { popRoutes } from '../nativeStack';
import {
  finishSteps,
  initialYouStack,
  lockedKey,
  openBackup,
  openRecap,
  openView,
  pushStep,
  topIsStep,
  type YouStack,
} from '../youStack';

const keys = (s: YouStack) => s.routes.map((r) => r.key);
const settings = openView(initialYouStack, 'settings');

describe('youStack', () => {
  it('starts on the list', () => {
    expect(keys(initialYouStack)).toEqual(['list']);
  });

  it('opens one view on top of the list, and ignores a second open', () => {
    expect(keys(openView(initialYouStack, 'health'))).toEqual(['list', 'health']);
    expect(openView(settings, 'privacy')).toBe(settings);
  });

  it('opens Backup only from Settings', () => {
    expect(openBackup(initialYouStack, { kind: 'enable' })).toBe(initialYouStack);
    const s = openBackup(settings, { kind: 'enable' });
    expect(s.routes.map((r) => r.kind)).toEqual(['list', 'settings', 'step']);
    expect(topIsStep(s)).toBe(true);
    expect(topIsStep(settings)).toBe(false);
  });

  it('pushes a step the user can come back from', () => {
    const s = pushStep(openBackup(settings, { kind: 'enable' }), { kind: 'signIn' });
    expect(s.routes).toHaveLength(4);
    expect(popRoutes(s.routes, s.routes[3].key, 1)).toHaveLength(3);
  });

  it('does not push a step outside a Backup flow', () => {
    expect(pushStep(settings, { kind: 'signIn' })).toBe(settings);
  });

  it('a finished flow replaces its steps, so back never returns to a form', () => {
    let s = openBackup(settings, { kind: 'enable' });
    s = pushStep(s, { kind: 'signIn' });
    s = finishSteps(s, { kind: 'restored', days: 3 });
    expect(s.routes.map((r) => r.kind)).toEqual(['list', 'settings', 'step']);
    expect(s.routes[2]).toMatchObject({ step: { kind: 'restored', days: 3 } });
  });

  it('a finished flow with no next step lands on Settings', () => {
    const s = finishSteps(openBackup(settings, { kind: 'enable' }), null);
    expect(keys(s)).toEqual(['list', 'settings']);
  });

  it('never reuses a step key, also when the same kind comes twice', () => {
    let s = openBackup(settings, { kind: 'enable' });
    const first = s.routes[2].key;
    s = finishSteps(s, null);
    s = openBackup(s, { kind: 'enable' });
    expect(s.routes[2].key).not.toBe(first);
  });

  it('the long-press back menu can pop the steps and Settings in one go', () => {
    const s = pushStep(openBackup(settings, { kind: 'enable' }), { kind: 'signIn' });
    const top = s.routes[s.routes.length - 1].key;
    expect(popRoutes(s.routes, top, 3).map((r) => r.kind)).toEqual(['list']);
  });

  it('locks only the top Backup step while busy', () => {
    const step = openBackup(settings, { kind: 'enable' });
    expect(lockedKey(step, true)).toBe(step.routes[2].key);
    expect(lockedKey(step, false)).toBeNull();
    expect(lockedKey(settings, true)).toBeNull();
    expect(lockedKey(initialYouStack, true)).toBeNull();
    const next = pushStep(step, { kind: 'signIn' });
    expect(lockedKey(next, true)).toBe(next.routes[3].key);
    expect(lockedKey(next, true)).not.toBe(step.routes[2].key);
  });
});

describe('openRecap', () => {
  it('opens from the You list', () => {
    const s = openRecap(initialYouStack, 2026);
    expect(s.routes.map((r) => r.kind)).toEqual(['list', 'recap']);
    expect(s.routes[1]).toMatchObject({ kind: 'recap', year: 2026, title: 'Your year' });
  });
  it('opens from Settings, on top of it', () => {
    expect(openRecap(settings, 2025).routes.map((r) => r.kind)).toEqual(['list', 'settings', 'recap']);
  });
  it('replaces a recap that is already open instead of stacking a second', () => {
    const s = openRecap(openRecap(settings, 2025), 2026);
    expect(s.routes.map((r) => r.kind)).toEqual(['list', 'settings', 'recap']);
    expect(s.routes[2]).toMatchObject({ year: 2026 });
  });
  it('does not open from a Backup step or from Health', () => {
    const step = openBackup(settings, { kind: 'enable' });
    expect(openRecap(step, 2026)).toBe(step);
    const health = openView(initialYouStack, 'health');
    expect(openRecap(health, 2026)).toBe(health);
  });
  it('never locks the back button: the recap has no busy flow', () => {
    expect(lockedKey(openRecap(settings, 2026), true)).toBeNull();
  });
  it('a recap can be popped back to Settings, and Backup still opens only from Settings', () => {
    const s = openRecap(settings, 2026);
    expect(openBackup(s, { kind: 'enable' }).routes.map((r) => r.kind)).toEqual(['list', 'settings', 'step']);
  });
});
