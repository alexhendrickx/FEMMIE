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
 * D-007 / D-012: where onboarding goes when "Restore from backup" ends. Backup on with at
 * least one day restored goes straight to Today; anything else (an empty backup, S8
 * "start over", or Back) asks the two cycle questions. S8 "Not now" returns to the welcome
 * step without this rule (D-013).
 */
export function afterRestore({ backupOn, dayCount }: { backupOn: boolean; dayCount: number }): 'done' | 'questions' {
  return backupOn && dayCount > 0 ? 'done' : 'questions';
}
