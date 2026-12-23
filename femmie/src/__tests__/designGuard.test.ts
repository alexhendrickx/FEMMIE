/**
 * Design guard (decision D-024). Keeps the building blocks in
 * docs/BUILDING-BLOCKS.md from being hand-rolled again.
 *
 * Every allowlist is a ratchet: it may only shrink. Fix an offender, then
 * delete its line. Never add a line to get a build green; use the building block.
 */
import * as fs from 'fs';
import * as path from 'path';
import { ICON_NAMES } from '../types/icons';
import { SF_SYMBOLS, SVG_PATHS } from '../theme/iconGlyphs';
import { CATEGORIES } from '../data/categories';
import { HEALTH_DATA_TYPES } from '../health/dataTypes';
import { privacyCopy } from '../lib/privacyCopy';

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

/** Offending files (outside common/, unless `includeCommon`) with the number of matches. */
function offenders(pattern: RegExp, includeCommon = false): Record<string, number> {
  const out: Record<string, number> = {};
  for (const { rel: file, source } of FILES) {
    if (!includeCommon && file.startsWith(COMMON)) continue;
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
  const ALLOWED_HEX: Record<string, number> = {};
  it('has no new hex colour in a component', () => {
    expectRatchet(offenders(/#[0-9a-fA-F]{3,8}\b/g), ALLOWED_HEX);
  });
  it('keeps the allowlist small', () => {
    expect(Object.values(ALLOWED_HEX).reduce((a, b) => a + b, 0)).toBe(0);
  });
  // A token is a DynamicColorIOS object on iOS (D-046): string maths on it breaks. Tint with withAlpha().
  it('never adds an alpha suffix or other string maths to a token (use withAlpha)', () => {
    expectRatchet(offenders(/colors\.\w+\s*\+\s*['"`]/g, true), {});
    expectRatchet(offenders(/\b\w*[cC]olor\s*\+\s*'[0-9a-fA-F]{2}'/g, true), {});
    expectRatchet(offenders(/`\$\{colors\./g, true), {});
  });
  it('would catch the alpha trick', () => {
    expect("a: colors.fertile + '20'".match(/colors\.\w+\s*\+\s*['\"`]/g)).toHaveLength(1);
  });
});

describe('Button', () => {
  // The call-to-action fill (D-038) belongs to the one Button in common/. A hand-rolled CTA also
  // shows as a 16 radius with 17 or 18 vertical padding.
  const HAND_ROLLED = /borderRadius:\s*16,\s*paddingVertical:\s*1[78]/g;
  const ALLOWED: Record<string, number> = {};
  it('is the only place that styles the pink call to action', () => {
    expectRatchet(offenders(HAND_ROLLED), ALLOWED);
  });
  // common/ is exempt: Button, and NativeStack, which tints the native bar's back chevron and bar buttons (D-044).
  it('is the only place that uses the call-to-action fill', () => {
    expectRatchet(offenders(/colors\.actionFill\b/g), {
      'components/Shell/AppShell.tsx': 1, // the system tab bar's tint (D-036)
    });
  });
});

describe('hand-built buttons', () => {
  // A StyleSheet key that ends in Btn or Button and opens an object: `syncBtn: {`, `wipeBtn: {`.
  // Lower a number when a copy moves onto a shared button (plan step 1 in designsysteem/sections/plan.md).
  const BUTTON_STYLE = /^\s+\w*(?:Btn|Button): *\{/gm;
  const ALLOWED: Record<string, number> = {
    'components/Onboarding/Step4CycleLength.tsx': 1, // stepBtn: round minus and plus
    'components/PrivacyScreen/WipeConfirmSheet.tsx': 1, // confirmBtn: the solid red destructive confirm
  };
  it('adds no new button style outside common/', () => {
    expectRatchet(offenders(BUTTON_STYLE), ALLOWED);
  });
});

describe('SectionLabel', () => {
  // A hand-rolled section label: bold, muted, upper-case.
  const HAND_ROLLED = /fontWeight:\s*'700',\s*color:\s*colors\.textMuted,\s*textTransform:\s*'uppercase'/g;
  const ALLOWED: Record<string, number> = {};
  it('is the only place that styles a muted upper-case label', () => {
    expectRatchet(offenders(HAND_ROLLED), ALLOWED);
  });
});

describe('SettingsRow', () => {
  // A raw <Switch> outside common/ is a hand-rolled toggle row.
  const SWITCH = /<Switch\b/g;
  const ALLOWED_SWITCH: Record<string, number> = {
    'components/HealthIntegration/DataTypeRow.tsx': 1, // sync row with direction badge
    'components/Backup/ui.tsx': 1, // ConsentRow, a checkbox-style consent card
  };
  it('is the only place that renders a settings switch', () => {
    expectRatchet(offenders(SWITCH), ALLOWED_SWITCH);
  });
  // A hand-rolled chevron text node outside common/ is a hand-rolled navigation row.
  const CHEVRON = />\s*›\s*</g;
  const ALLOWED_CHEVRON: Record<string, number> = {};
  it('is the only place that renders a settings chevron in JSX', () => {
    expectRatchet(offenders(CHEVRON), ALLOWED_CHEVRON);
  });
  it('is used by the Settings rows and the You list', () => {
    const settings = FILES.find((f) => rel(f.rel) === 'components/You/SettingsScreen.tsx')!.source;
    const you = FILES.find((f) => rel(f.rel) === 'components/You/YouScreen.tsx')!.source;
    expect(settings.match(/<SettingsRow\b/g)).toHaveLength(6);
    expect(you).toMatch(/<SettingsRow\b/);
  });
  it('keeps the old SettingsToggleRow and SettingsLinkRow gone', () => {
    expect(offenders(/SettingsToggleRow|SettingsLinkRow/g)).toEqual({});
  });
});

describe('Card', () => {
  // The old per-screen white card style (PrivacyScreen and HealthIntegrationScreen each had one).
  const HAND_ROLLED = /^\s+sectionCard: *\{/gm;
  const ALLOWED: Record<string, number> = {};
  it('is the only place that styles the white section card', () => {
    expectRatchet(offenders(HAND_ROLLED), ALLOWED);
  });
  it('is used by Privacy, Health, Settings, the You list and the Today outlook', () => {
    for (const f of [
      'PrivacyScreen/PrivacyScreen',
      'HealthIntegration/HealthIntegrationScreen',
      'You/SettingsScreen',
      'You/YouScreen',
      'TodayOutlook/TodayOutlookCard',
    ]) {
      const source = FILES.find((x) => rel(x.rel) === `components/${f}.tsx`)!.source;
      expect(source).toMatch(/<Card\b/);
    }
  });
});

describe('WeekStrip', () => {
  // A hand-built week row: a `weekDays`, `weekStrip` or `dayCircle` style key outside the block.
  const HAND_ROLLED = /^\s+(?:weekDays|weekStrip|dayCircle)\w*: *\{/gm;
  it('is the only place that draws the days of the week', () => {
    expectRatchet(offenders(HAND_ROLLED), {});
  });
  it('is used by Today, with its dates from lib/weekStrip', () => {
    const today = FILES.find((f) => rel(f.rel) === 'components/Shell/TodayScreen.tsx')!.source;
    expect(today).toMatch(/<WeekStrip\b/);
    const strip = FILES.find((f) => rel(f.rel) === 'components/common/WeekStrip.tsx')!.source;
    expect(strip).toMatch(/lib\/weekStrip/);
  });
});

describe('MonthGrid', () => {
  // A hand-built month grid: a style key for the day cells or the month header outside the block.
  const HAND_ROLLED = /^\s+(?:cellWrap|cellSelected|cellText\w*|monthHeader|monthLabel|navChevron): *\{/gm;
  it('is the only place that draws a month of days', () => {
    expectRatchet(offenders(HAND_ROLLED), {});
  });
  it('is used by the Calendar (display) and onboarding step 2 (pick), with its days from lib/monthGrid', () => {
    const calendar = FILES.find((f) => rel(f.rel) === 'components/Calendar/CalendarScreen.tsx')!.source;
    const step = FILES.find((f) => rel(f.rel) === 'components/Onboarding/Step3CycleDate.tsx')!.source;
    const grid = FILES.find((f) => rel(f.rel) === 'components/common/MonthGrid.tsx')!.source;
    expect(calendar).toMatch(/<MonthGrid\b[^>]*mode="display"/);
    expect(step).toMatch(/<MonthGrid\b[^>]*mode="pick"/);
    expect(grid).toMatch(/lib\/monthGrid/);
  });
  it('replaced Agenda: no second list of days in the Calendar', () => {
    expect(FILES.filter((f) => /Agenda/.test(f.rel))).toEqual([]);
    expect(offenders(/<Agenda\b/g)).toEqual({});
  });
});

describe('CycleRing', () => {
  const ring = FILES.find((f) => rel(f.rel) === 'components/CycleRing/CycleRing.tsx')!.source;
  it('takes its arcs from the pure model in lib/ringSegments', () => {
    expect(ring).toMatch(/lib\/ringSegments/);
  });
  it('says it opens the calendar (the old label said "today\'s log")', () => {
    expect(ring).toMatch(/accessibilityLabel="Open calendar"/);
    expect(offenders(/Open today's log/g)).toEqual({});
  });
});

describe('Sheet', () => {
  // A Modal outside common/ is a hand-built sheet. DailyFlow is the full-screen log, not a sheet.
  const ALLOWED: Record<string, number> = { 'components/DailyFlow/DailyFlow.tsx': 1 };
  it('is the only place that opens a modal sheet', () => {
    expectRatchet(offenders(/<Modal\b/g), ALLOWED);
  });
  it('is used by Export and the delete confirmation, as a native form sheet item of the stack (D-045)', () => {
    for (const f of ['You/ExportSheet', 'You/DoctorReportSheet', 'PrivacyScreen/WipeConfirmSheet']) {
      const source = FILES.find((x) => rel(x.rel) === `components/${f}.tsx`)!.source;
      expect(source).toMatch(/<Sheet\b/);
    }
    const sheet = FILES.find((f) => rel(f.rel) === 'components/common/Sheet.tsx')!.source;
    expect(sheet).toMatch(/useSheetRegistration/);
    const stack = FILES.find((f) => rel(f.rel) === 'components/common/NativeStack.tsx')!.source;
    expect(stack).toMatch(/stackPresentation="formSheet"/);
    expect(stack).toMatch(/sheetAllowedDetents="fitToContents"/);
  });
});

describe('SeasonCard', () => {
  // The season card is one component: the preview and the shared image draw the same SVG.
  const card = () => FILES.find((f) => rel(f.rel) === 'components/Season/SeasonCard.tsx')!.source;
  const sheet = () => FILES.find((f) => rel(f.rel) === 'components/Season/SeasonSheet.tsx')!.source;
  it('is drawn once, from theme/seasons and lib/seasonCard, with no colour or layout literal', () => {
    expect(card()).toMatch(/theme\/seasons/);
    expect(card()).toMatch(/lib\/seasonCard/);
    expect(card().match(/<Svg\s/g)).toHaveLength(1);
    // The recap card is the one other drawing: its own block, with its own guard below.
    expect(
      Object.keys(offenders(/<Svg\s/g))
        .filter((f) => f.startsWith('components/Season/'))
        .sort(),
    ).toEqual(['components/Season/RecapCard.tsx', 'components/Season/SeasonCard.tsx']);
  });
  it('is shown twice by the share sheet, as the preview and as the capture, with the same props', () => {
    expect(sheet().match(/<SeasonCard\b/g)).toHaveLength(2);
    expect(sheet().match(/\{\.\.\.cardProps\}/g)).toHaveLength(2);
  });
  it('shares through the one Sheet, with Button and SettingsRow switches (no Modal, no raw Switch)', () => {
    expect(sheet()).toMatch(/<Sheet\b/);
    expect(sheet()).toMatch(/<SettingsRow\b/);
    expect(sheet()).toMatch(/<Button\b/);
  });
  it('has a handbook card', () => {
    const cards = fs.readFileSync(path.join(path.resolve(SRC, '..', '..'), 'designsysteem', 'components.mjs'), 'utf8');
    expect(cards).toContain("file: 'components/Season/SeasonCard.tsx'");
  });
});

describe('RecapCard', () => {
  // The yearly recap: a screen on the You stack with the same card shown twice (preview and capture).
  const card = () => FILES.find((f) => rel(f.rel) === 'components/Season/RecapCard.tsx')!.source;
  const screen = () => FILES.find((f) => rel(f.rel) === 'components/Season/RecapScreen.tsx')!.source;
  it('is drawn once, from theme/seasons and lib/recapCard, with no colour or layout literal', () => {
    expect(card()).toMatch(/theme\/seasons/);
    expect(card()).toMatch(/lib\/recapCard/);
    expect(card().match(/<Svg\s/g)).toHaveLength(1);
  });
  it('is shown twice by the recap screen, as the preview and as the capture, with the same data', () => {
    expect(screen().match(/<RecapCard\b/g)).toHaveLength(2);
    expect(screen().match(/year=\{year\} days=\{days\} scheme=\{scheme\}/g)).toHaveLength(2);
  });
  it('is built from Button, LinkButton and Card, and the capture is hidden from accessibility', () => {
    expect(screen()).toMatch(/<Button\b/);
    expect(screen()).toMatch(/<LinkButton\b/);
    expect(screen()).toMatch(/<Card\b/);
    expect(screen()).toMatch(/accessibilityElementsHidden/);
    expect(screen()).toMatch(/no-hide-descendants/);
  });
  it('opens from the You list and from Settings "Your data", both through the one stack route', () => {
    const you = FILES.find((f) => rel(f.rel) === 'components/You/YouScreen.tsx')!.source;
    const settings = FILES.find((f) => rel(f.rel) === 'components/You/SettingsScreen.tsx')!.source;
    expect(you).toMatch(/<RecapScreen\b/);
    expect(you).toMatch(/openRecap/);
    expect(settings).toMatch(/onOpenRecap\(year\)/);
  });
  it('has a handbook card', () => {
    const cards = fs.readFileSync(path.join(path.resolve(SRC, '..', '..'), 'designsysteem', 'components.mjs'), 'utf8');
    expect(cards).toContain("file: 'components/Season/RecapCard.tsx'");
  });
});

describe('DoctorReportSheet', () => {
  // Built like ExportSheet from the existing blocks: no new primitive, no hand-built chip or button.
  const sheet = () => FILES.find((f) => rel(f.rel) === 'components/You/DoctorReportSheet.tsx')!.source;
  it('is made of Sheet, Button, Notice and the OptionCard chip, with no Modal', () => {
    expect(sheet()).toMatch(/<Sheet\b/);
    expect(sheet()).toMatch(/<Button\b/);
    expect(sheet()).toMatch(/<Notice\b/);
    expect(sheet()).toMatch(/<OptionCard\b[^>]*variant="chip"/);
    expect(sheet()).not.toMatch(/<Modal\b|<Switch\b|TouchableOpacity|Pressable/);
  });
  it('opens from a SettingsRow in the "Your data" card, under "Export my data"', () => {
    const settings = FILES.find((f) => rel(f.rel) === 'components/You/SettingsScreen.tsx')!.source;
    expect(settings).toMatch(/label="Export my data"[\s\S]*label="Doctor report"[\s\S]*<DoctorReportSheet\b/);
  });
  it('is no new block: it has a flow section in the handbook, not a card', () => {
    const flows = fs.readFileSync(
      path.join(path.resolve(SRC, '..', '..'), 'designsysteem', 'sections', 'flows.md'),
      'utf8',
    );
    expect(flows).toContain('components/You/DoctorReportSheet.tsx');
  });
});

describe('BackLink', () => {
  // A hand-built back control: the chevron text outside common/, or a back style key.
  it('is the only place that draws "‹ Back"', () => {
    expectRatchet(offenders(/‹/g), {});
    expectRatchet(offenders(/^\s+(?:back|backLink|backText|headerAction)\w*: *\{/gm), {});
  });
  // The You tab and its Backup steps use the system back (NativeStack). The steps keep the in-screen
  // link only for onboarding, which hosts them in `BackupFlow`.
  it('is used by the onboarding restore and the Backup steps shown in onboarding', () => {
    for (const f of [
      'Onboarding/OnboardingScreen',
      'Backup/CantUnlockStep',
      'Backup/EnableBackupStep',
      'Backup/RecoveryCodeEntryStep',
    ]) {
      const source = FILES.find((x) => rel(x.rel) === `components/${f}.tsx`)!.source;
      expect(source).toMatch(/<BackLink\b/);
    }
  });
});

describe('NativeStack', () => {
  // The native navigation stack (D-044) is one wrapper. Screens hand over routes and never touch
  // react-native-screens themselves.
  it('is the only file that imports react-native-screens', () => {
    expectRatchet(offenders(/from 'react-native-screens'/g, true), { 'components/common/NativeStack.tsx': 1 });
  });
});

describe('Stepper', () => {
  // A hand-built segmented progress bar: a style key such as `progressTrack` or `progressSeg`.
  const HAND_ROLLED = /^\s+progress(?:Seg|Track|Bar)\w*: *\{/gm;
  const ALLOWED: Record<string, number> = {};
  it('is the only place that draws segmented progress', () => {
    expectRatchet(offenders(HAND_ROLLED), ALLOWED);
  });
  it('is used by the daily log header and the onboarding header', () => {
    const flow = FILES.find((f) => rel(f.rel) === 'components/DailyFlow/DailyFlow.tsx')!.source;
    const onboarding = FILES.find((f) => rel(f.rel) === 'components/Onboarding/OnboardingScreen.tsx')!.source;
    expect(flow).toMatch(/<Stepper\b[^>]*variant="log"/);
    expect(onboarding).toMatch(/<Stepper\b/);
  });
});

describe('OptionCard', () => {
  // Hand-built answer cards and chips from before the daily log restyle.
  const HAND_ROLLED = /^\s+(?:moodItem|bigPill|symptomChip)\w*: *\{/gm;
  const ALLOWED: Record<string, number> = {};
  it('is the only place that styles a daily-log answer', () => {
    expectRatchet(offenders(HAND_ROLLED), ALLOWED);
  });
  it('is used for every answer of the daily log, cards and chips', () => {
    const flow = FILES.find((f) => rel(f.rel) === 'components/DailyFlow/DailyFlow.tsx')!.source;
    expect(flow).toMatch(/<OptionCard\b/);
    expect(flow).toMatch(/variant="chip"/);
  });
});

describe('LockScreen', () => {
  const lock = FILES.find((f) => rel(f.rel) === 'components/AppLock/LockScreen.tsx')!.source;
  it('reads no store, service or health data (it shows on a locked phone)', () => {
    const imports = lock.match(/from '[^']+'/g) ?? [];
    expect(imports.filter((i) => /store|services|health|context/.test(i))).toEqual([]);
  });
  it('uses Button for the unlock action', () => {
    expect(lock).toMatch(/<Button\b/);
  });
  it('is the only place that renders the lock title', () => {
    expect(offenders(/Femmie is locked/g)).toEqual({});
  });
});

describe('Icon', () => {
  // Emoji are not icons (D-037): they differ per OS version, ignore the icon colour and do not scale.
  // A true emoji is Extended_Pictographic (the plain digits and ✓ ✕ are not).
  const EMOJI = /[\p{Extended_Pictographic}\uFE0F]/gu;
  const ALLOWED: Record<string, number> = {};
  it('is the only way a component draws a symbol: no emoji in component source', () => {
    expectRatchet(offenders(EMOJI), ALLOWED);
  });
  it('would catch an emoji, and not a plain character', () => {
    expect('label 🌙'.match(EMOJI)).toHaveLength(1);
    expect('Step 2 of 5 \u2713 \u203A'.match(EMOJI)).toBeNull();
  });
  it('draws every name on iOS (SF Symbol or none) and on Android (a path)', () => {
    expect(Object.keys(SF_SYMBOLS).sort()).toEqual([...ICON_NAMES].sort());
    expect(Object.keys(SVG_PATHS).sort()).toEqual([...ICON_NAMES].sort());
    expect(ICON_NAMES.filter((n) => !SVG_PATHS[n].startsWith('M'))).toEqual([]);
  });
  it('keeps the data that feeds icons on the closed list', () => {
    const known = new Set<string>(ICON_NAMES);
    const used = [
      ...CATEGORIES.map((c) => c.icon),
      ...HEALTH_DATA_TYPES.map((t) => t.icon),
      ...(['none', 'on', 'paused'] as const).flatMap((st) => {
        const c = privacyCopy(st);
        return [...c.stores, ...c.where].map((r) => r.icon);
      }),
    ];
    expect(used.filter((n) => !known.has(n))).toEqual([]);
  });
});

describe('fertile as text', () => {
  // colors.fertile is 2.98:1 on the ground: text uses colors.fertileText.
  it('uses fertileText for every fertile-coloured text', () => {
    expectRatchet(offenders(/\bcolor: colors\.fertile\b/g, true), {});
  });
});

describe('layout tokens', () => {
  // A literal number of 2 or more on a font size, radius, padding, margin or gap. Use `spacing`,
  // `radius` or `fontSize` from theme/tokens.ts (D-041: snap to the nearest step). 0, 1 and
  // computed values (`spacing.sm + 2`) are not matched. common/ is included.
  const LITERAL =
    /\b(?:fontSize|border\w*Radius|padding\w*|margin\w*|gap|rowGap|columnGap):\s*-?(?:[2-9]|\d{2,})(?:\.\d+)?(?=\s*[,}\n])/g;
  // What stays literal on purpose. It may only shrink.
  const ALLOWED: Record<string, number> = {
    'components/TodayOutlook/TodayOutlookCard.tsx': 1, // borderRadius 3: half of the 6 pt bullet
    'components/HealthIntegration/HealthIntegrationScreen.tsx': 1, // paddingBottom 48: scroll end
    'components/CycleRing/CycleRing.tsx': 1, // fontSize 64: the ring number
    'components/PrivacyScreen/PrivacyScreen.tsx': 1, // paddingBottom 60: scroll end
    'components/common/WeekStrip.tsx': 2, // borderRadius 17 (half of the 34 circle), 3 (5 pt dot)
    'components/common/MonthGrid.tsx': 2, // borderRadius 19 (half of the 38 circle), 3 (5 pt dot)
    'components/common/Stepper.tsx': 2, // borderRadius 2 and 3: segment ends
    'components/Backup/ui.tsx': 1, // paddingBottom 40: scroll end
    'components/Onboarding/Step1Privacy.tsx': 1, // fontSize 40: the welcome title
    'components/DailyFlow/DailyFlow.tsx': 1, // paddingBottom 40: scroll end
    'components/Onboarding/Step4CycleLength.tsx': 3, // fontSize 64 (big number), marginTop -4, borderRadius 28 (half of the 56 step button)
  };
  it('has no new literal font size, radius, padding, margin or gap', () => {
    expectRatchet(offenders(LITERAL, true), ALLOWED);
  });
  it('would catch a literal, and not a token, a hairline or a computed value', () => {
    expect('a: { padding: 12, gap: 6 }'.match(LITERAL)).toHaveLength(2);
    expect('a: { fontSize: 64,\n marginTop: -4 }'.match(LITERAL)).toHaveLength(2);
    expect(
      'a: { padding: spacing.md, gap: 0, marginTop: 1, paddingHorizontal: spacing.sm + 2 }'.match(LITERAL),
    ).toBeNull();
  });
});

describe('guard self-check', () => {
  it('finds the component files', () => {
    expect(FILES.length).toBeGreaterThan(20);
    expect(FILES.some((f) => rel(f.rel) === 'components/common/Button.tsx')).toBe(true);
  });
  it('would catch a hand-rolled button', () => {
    const sample = 'btn: { backgroundColor: colors.periodConfirmed, borderRadius: 16,\n    paddingVertical: 18 }';
    expect(sample.match(/borderRadius:\s*16,\s*paddingVertical:\s*1[78]/g)).toHaveLength(1);
  });
});

describe('TabBar', () => {
  // The tab bar is the system one (D-036), through react-native-bottom-tabs, pinned exactly. A
  // hand-built bar shows as a `tabBar`, `tabItem` or `tabButton` style key.
  const HAND_BUILT = /^\s+(?:tabBar|tabItem|tabButton|tabLabel)\w*: *\{/gm;
  it('is not hand-built anywhere in the app', () => {
    expectRatchet(offenders(HAND_BUILT), {});
  });
  it('is the native TabView, with Today, Calendar and You (the lock gate wraps it: __tests__/lockGate.test.tsx)', () => {
    const shell = FILES.find((f) => rel(f.rel) === 'components/Shell/AppShell.tsx')!.source;
    expect(shell).toMatch(/from 'react-native-bottom-tabs'/);
    expect(shell).toMatch(/<TabView\b/);
    for (const title of ['Today', 'Calendar', 'You']) expect(shell).toContain(`title: '${title}'`);
    const app = FILES.find((f) => rel(f.rel) === '../App.tsx')!.source;
    expect(app).toMatch(/<AppShell \/>/);
  });
  it('keeps the library pinned to one exact version and its config plugin', () => {
    const pkg = JSON.parse(fs.readFileSync(path.resolve(SRC, '..', 'package.json'), 'utf8'));
    expect(pkg.dependencies['react-native-bottom-tabs']).toMatch(/^\d+\.\d+\.\d+$/);
    const app = JSON.parse(fs.readFileSync(path.resolve(SRC, '..', 'app.json'), 'utf8'));
    expect(app.expo.plugins).toContain('react-native-bottom-tabs');
  });
  it('mounts the app-level effects once, in the shell, not in a tab', () => {
    const shell = FILES.find((f) => rel(f.rel) === 'components/Shell/AppShell.tsx')!.source;
    expect(shell.match(/<AppEffects\b/g)).toHaveLength(1);
    expect(offenders(/startBackupWatch|startAutoBackup|deleteExportLeftoversQuietly/g)).toEqual({
      'components/Shell/AppEffects.tsx': expect.any(Number),
    });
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
    const copies = [
      'docs/design-system.json',
      'designsysteem/sections/regels.md',
      'femmie/src/__tests__/handBuiltButtons.test.ts',
    ];
    expect(copies.filter((f) => fs.existsSync(path.join(repo, f)))).toEqual([]);
  });
});
