import { popRoutes } from '../nativeStack';
import { finishSteps, initialYouStack, lockedKey, openBackup, openView, pushStep, topIsStep, type YouStack } from '../youStack';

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
