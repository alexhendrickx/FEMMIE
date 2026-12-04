import { ONBOARDING_STEPS, afterRestore, shouldShowOnboarding } from '../onboarding';

describe('onboarding', () => {
  it('has three local steps and no account step', () => {
    expect(ONBOARDING_STEPS).toEqual(['privacy', 'cycleDate', 'cycleLength']);
  });

  it('is skipped once done, with no account involved', () => {
    expect(shouldShowOnboarding({ onboardingDone: true, hydrated: true })).toBe(false);
  });

  it('shows for a fresh install once storage has hydrated', () => {
    expect(shouldShowOnboarding({ onboardingDone: false, hydrated: true })).toBe(true);
  });

  it('waits for hydration so a returning user never sees it flash', () => {
    expect(shouldShowOnboarding({ onboardingDone: false, hydrated: false })).toBe(false);
  });
});

describe('afterRestore (D-007, D-012)', () => {
  it('a restored backup with days goes straight to Today', () => {
    expect(afterRestore({ backupOn: true, dayCount: 120 })).toBe('done');
    expect(afterRestore({ backupOn: true, dayCount: 1 })).toBe('done');
  });
  it('an empty backup asks the cycle questions', () => {
    expect(afterRestore({ backupOn: true, dayCount: 0 })).toBe('questions');
  });
  it('Back without a backup asks the cycle questions', () => {
    expect(afterRestore({ backupOn: false, dayCount: 0 })).toBe('questions');
  });
});
