/**
 * Design guard (decision D-024). Keeps the building blocks in
 * docs/BUILDING-BLOCKS.md from being hand-rolled again.
 *
 * Every allowlist is a ratchet: it may only shrink. Fix an offender, then
 * delete its line. Never add a line to get a build green; use the building block.
 */
import * as fs from 'fs';
import * as path from 'path';

const SRC = path.resolve(__dirname, '..');
const APP = path.resolve(SRC, '..', 'App.tsx');
const COMMON = `components${path.sep}common${path.sep}`;

function walk(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) return e.name === '__tests__' ? [] : walk(full);
    return /\.tsx?$/.test(e.name) ? [full] : [];
  });
}

/** Component files and the app shell, as { path relative to src, source }. */
const FILES = [...walk(path.join(SRC, 'components')), APP].map((f) => ({
  rel: path.relative(SRC, f),
  source: fs.readFileSync(f, 'utf8'),
}));

const rel = (p: string) => p.split(path.sep).join('/');

/** Offending files (outside common/) with the number of matches. */
function offenders(pattern: RegExp): Record<string, number> {
  const out: Record<string, number> = {};
  for (const { rel: file, source } of FILES) {
    if (file.startsWith(COMMON)) continue;
    const hits = source.match(pattern)?.length ?? 0;
    if (hits > 0) out[rel(file)] = hits;
  }
  return out;
}

/** The ratchet: offenders must equal the allowlist, so it can only shrink. */
function expectRatchet(found: Record<string, number>, allowed: Record<string, number>) {
  const grew = Object.entries(found).filter(([f, n]) => n > (allowed[f] ?? 0));
  const shrunk = Object.entries(allowed).filter(([f, n]) => (found[f] ?? 0) < n);
  expect({ newOffenders: grew }).toEqual({ newOffenders: [] });
  // A fixed offender must leave the allowlist.
  expect({ staleAllowlist: shrunk }).toEqual({ staleAllowlist: [] });
}

describe('hardcoded colours', () => {
  // Hex values outside src/theme/. Add the colour to colors.ts instead.
  const ALLOWED_HEX: Record<string, number> = {
    'components/HealthIntegration/AuditLog.tsx': 3, // audit status colours
    'components/PrivacyScreen/PrivacyScreen.tsx': 1, // '#4CAF8020' badge tint
  };
  it('has no new hex colour in a component', () => {
    expectRatchet(offenders(/#[0-9a-fA-F]{3,8}\b/g), ALLOWED_HEX);
  });
  it('keeps the allowlist small', () => {
    expect(Object.values(ALLOWED_HEX).reduce((a, b) => a + b, 0)).toBeLessThanOrEqual(4);
  });
});

describe('PrimaryButton', () => {
  // A hand-rolled CTA: pink fill, 16 radius, 17 or 18 vertical padding.
  const HAND_ROLLED = /borderRadius:\s*16,\s*paddingVertical:\s*1[78]/g;
  const ALLOWED: Record<string, number> = {};
  it('is the only place that styles the pink call to action', () => {
    expectRatchet(offenders(HAND_ROLLED), ALLOWED);
  });
});

describe('hand-built buttons', () => {
  // A StyleSheet key that ends in Btn or Button and opens an object: `syncBtn: {`, `wipeBtn: {`.
  // Lower a number when a copy moves onto a shared button (plan step 1 in designsysteem/sections/plan.md).
  const BUTTON_STYLE = /^\s+\w*(?:Btn|Button): *\{/gm;
  const ALLOWED: Record<string, number> = {
    '../App.tsx': 1, // avatarButton
    'components/Backup/ui.tsx': 2, // dangerButton, linkButton: variants of the shared Backup Button
    'components/DailyFlow/DailyFlow.tsx': 1, // primaryBtn: layout passed to PrimaryButton
    'components/HealthIntegration/HealthIntegrationScreen.tsx': 2, // syncBtn, grantBtn
    'components/Onboarding/Step3CycleDate.tsx': 2, // navBtn, skipBtn
    'components/Onboarding/Step4CycleLength.tsx': 1, // stepBtn
    'components/PrivacyScreen/PrivacyScreen.tsx': 1, // wipeBtn
    'components/PrivacyScreen/WipeConfirmSheet.tsx': 2, // confirmBtn, cancelBtn
  };
  it('adds no new button style outside common/', () => {
    expectRatchet(offenders(BUTTON_STYLE), ALLOWED);
  });
});

describe('SectionLabel', () => {
  // A hand-rolled section label: bold, muted, upper-case.
  const HAND_ROLLED = /fontWeight:\s*'700',\s*color:\s*colors\.textMuted,\s*textTransform:\s*'uppercase'/g;
  const ALLOWED: Record<string, number> = {
    'components/Agenda/Agenda.tsx': 1, // monthHeader, letterSpacing 0.5
    'components/TodayOutlook/TodayOutlookCard.tsx': 1, // card title, letterSpacing 0.5
  };
  it('is the only place that styles a muted upper-case label', () => {
    expectRatchet(offenders(HAND_ROLLED), ALLOWED);
  });
});

describe('SettingsToggleRow', () => {
  // A raw <Switch> outside common/ is a hand-rolled toggle row.
  const HAND_ROLLED = /<Switch\b/g;
  const ALLOWED: Record<string, number> = {
    'components/HealthIntegration/DataTypeRow.tsx': 1, // sync row with direction badge
    'components/Backup/ui.tsx': 1, // ConsentRow, a checkbox-style consent card
  };
  it('is the only place that renders a settings switch', () => {
    expectRatchet(offenders(HAND_ROLLED), ALLOWED);
  });
});

describe('SettingsLinkRow', () => {
  // A hand-rolled chevron text node outside common/ is a hand-rolled navigation row.
  const HAND_ROLLED = />\s*›\s*</g;
  const ALLOWED: Record<string, number> = {
    'components/You/YouSheet.tsx': 1, // the You list rows (icon rows, a different list style)
    'components/Onboarding/Step3CycleDate.tsx': 1, // inline step arrow
  };
  it('is the only place that renders a settings chevron in JSX', () => {
    expectRatchet(offenders(HAND_ROLLED), ALLOWED);
  });
  it('is used by the Export row in Settings', () => {
    const settings = FILES.find((f) => rel(f.rel) === 'components/You/SettingsScreen.tsx')!.source;
    expect(settings).toMatch(/<SettingsLinkRow\b/);
  });
});

describe('LockScreen', () => {
  const lock = FILES.find((f) => rel(f.rel) === 'components/AppLock/LockScreen.tsx')!.source;
  it('reads no store, service or health data (it shows on a locked phone)', () => {
    const imports = lock.match(/from '[^']+'/g) ?? [];
    expect(imports.filter((i) => /store|services|health|context/.test(i))).toEqual([]);
  });
  it('uses PrimaryButton for the unlock action', () => {
    expect(lock).toMatch(/<PrimaryButton\b/);
  });
  it('is the only place that renders the lock title', () => {
    expect(offenders(/Femmie is locked/g)).toEqual({});
  });
});

describe('guard self-check', () => {
  it('finds the component files', () => {
    expect(FILES.length).toBeGreaterThan(20);
    expect(FILES.some((f) => rel(f.rel) === 'components/common/PrimaryButton.tsx')).toBe(true);
  });
  it('would catch a hand-rolled button', () => {
    const sample = "btn: { backgroundColor: colors.periodConfirmed, borderRadius: 16,\n    paddingVertical: 18 }";
    expect(sample.match(/borderRadius:\s*16,\s*paddingVertical:\s*1[78]/g)).toHaveLength(1);
  });
});

describe('one handbook', () => {
  // The handbook is designsysteem/ (cards, tokens, plan) plus the guide docs/BUILDING-BLOCKS.md.
  const repo = path.resolve(SRC, '..', '..');
  const cards = fs.readFileSync(path.join(repo, 'designsysteem', 'components.mjs'), 'utf8');
  const guide = fs.readFileSync(path.join(repo, 'docs', 'BUILDING-BLOCKS.md'), 'utf8');
  const cardFiles = [...cards.matchAll(/file: '([^']+)'/g)].map((m) => m[1]);
  const cardNames = [...cards.matchAll(/name: '([^']+)'/g)].map((m) => m[1]);

  it('has a card for every shared component in common/', () => {
    const common = FILES.map((f) => rel(f.rel)).filter((f) => f.startsWith('components/common/'));
    expect(common.filter((f) => !cardFiles.includes(f))).toEqual([]);
  });
  it('points every card at a file that exists', () => {
    expect(cardFiles.filter((f) => !fs.existsSync(path.join(SRC, f)))).toEqual([]);
  });
  it('names every card in the building-block guide', () => {
    expect(cardNames.filter((n) => !guide.includes(`\`${n}\``))).toEqual([]);
  });
  it('keeps no second copy of the tokens, cards or rules', () => {
    const copies = ['docs/design-system.json', 'designsysteem/sections/regels.md', 'femmie/src/__tests__/handBuiltButtons.test.ts'];
    expect(copies.filter((f) => fs.existsSync(path.join(repo, f)))).toEqual([]);
  });
});
