/**
 * Onboarding is local-only: no account step. A new user goes privacy → last period →
 * cycle length → Today. Backup (and with it an account) comes later, from You.
 */
export const ONBOARDING_STEPS = ['privacy', 'cycleDate', 'cycleLength'] as const;

export type OnboardingStep = (typeof ONBOARDING_STEPS)[number];

/** Whether the app should show onboarding. Being signed in plays no part. */
export function shouldShowOnboarding({
  onboardingDone,
  hydrated,
}: {
  onboardingDone: boolean;
  hydrated: boolean;
}): boolean {
  return hydrated && !onboardingDone;
}

/**
 * D-007: where onboarding goes when "Restore from backup" ends.
 *   - `done`: backup is on and the phone holds logs, so the questions are not needed;
 *   - `questions`: backup is on but there was nothing to restore (an empty backup, or S8
 *     "start over"), so ask for the last period as usual;
 *   - `welcome`: backup is off (Back, wrong password, a recovery screen left), start again.
 */
export function afterRestore({ backupOn, dayCount }: { backupOn: boolean; dayCount: number }): 'done' | 'questions' | 'welcome' {
  if (!backupOn) return 'welcome';
  return dayCount > 0 ? 'done' : 'questions';
}
