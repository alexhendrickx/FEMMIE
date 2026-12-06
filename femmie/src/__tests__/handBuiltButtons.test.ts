/**
 * Ratchet guard: buttons are meant to come from the shared `Button` in components/Backup/ui.tsx.
 * Every screen that still defines its own button style is listed below with its count. The list
 * may only shrink: removing a copy forces you to lower the number, adding one fails the test.
 * Handbook: designsysteem/ (card "Button"), plan step 1.
 */
import fs from 'fs';
import path from 'path';

const root = path.join(__dirname, '../..');
const SHARED = 'src/components/Backup/ui.tsx';

function sourceFiles(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) return e.name === '__tests__' || e.name === 'node_modules' ? [] : sourceFiles(full);
    return /\.tsx$/.test(e.name) ? [full] : [];
  });
}

// A StyleSheet key that ends in Btn or Button and opens an object: `syncBtn: {`, `wipeBtn: {`.
const BUTTON_STYLE = /^\s+\w*(?:Btn|Button): *\{/gm;

function handBuilt(): Record<string, number> {
  const found: Record<string, number> = {};
  for (const file of [...sourceFiles(path.join(root, 'src')), path.join(root, 'App.tsx')]) {
    const rel = path.relative(root, file);
    if (rel === SHARED) continue;
    const n = (fs.readFileSync(file, 'utf8').match(BUTTON_STYLE) ?? []).length;
    if (n > 0) found[rel] = n;
  }
  return found;
}

// Today's offenders. Lower a number when you replace a copy with `Button`; never raise one.
const ALLOWED: Record<string, number> = {
  'App.tsx': 1,
  'src/components/DailyFlow/DailyFlow.tsx': 1,
  'src/components/HealthIntegration/HealthIntegrationScreen.tsx': 2,
  'src/components/Onboarding/Step3CycleDate.tsx': 2,
  'src/components/Onboarding/Step4CycleLength.tsx': 1,
  'src/components/PrivacyScreen/PrivacyScreen.tsx': 1,
  'src/components/PrivacyScreen/WipeConfirmSheet.tsx': 2,
  'src/components/common/Stepper.tsx': 1,
};

describe('hand-built buttons (ratchet)', () => {
  it('matches the allowlist exactly, so the list can only shrink', () => {
    expect(handBuilt()).toEqual(ALLOWED);
  });
});
