/**
 * WCAG contrast on both palettes (D-038, D-046). Pure maths on the plain hex palettes.
 * Normal text needs 4.5:1, large text and graphics 3:1.
 */
import { lightColors, darkColors, ColorName } from '../theme/colors';

import { SEASON_IDS } from '../lib/season';
import { darkSeasons, lightSeasons } from '../theme/seasons';
function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const mix = (fg: string, alpha: number, bg: string) =>
  '#' +
  [1, 3, 5]
    .map((i) =>
      Math.round(parseInt(fg.slice(i, i + 2), 16) * alpha + parseInt(bg.slice(i, i + 2), 16) * (1 - alpha))
        .toString(16)
        .padStart(2, '0'),
    )
    .join('');

describe('palettes', () => {
  it('give every token a light and a dark value (same key sets)', () => {
    expect(Object.keys(darkColors).sort()).toEqual(Object.keys(lightColors).sort());
    for (const [name, v] of [...Object.entries(lightColors), ...Object.entries(darkColors)]) {
      expect({ name, ok: typeof v === 'string' && v.length > 0 }).toEqual({ name, ok: true });
    }
  });
  it('uses #000000 ground and #1C1C1E surface in dark (iOS grouped lists)', () => {
    expect(darkColors.background).toBe('#000000');
    expect(darkColors.surface).toBe('#1C1C1E');
  });
});

describe.each([
  ['light', lightColors],
  ['dark', darkColors],
] as const)('%s palette contrast', (scheme, c: Record<ColorName, string>) => {
  const text = ['text', 'textSecondary', 'link', 'danger', 'success', 'fertileText', 'textMuted'] as const;

  it.each(text)('%s text on the ground passes 4.5:1', (name) => {
    expect(contrast(c[name], c.background)).toBeGreaterThanOrEqual(4.5);
  });
  it.each(text)('%s text on the surface passes 4.5:1', (name) => {
    expect(contrast(c[name], c.surface)).toBeGreaterThanOrEqual(4.5);
  });
  it('keeps the link and the error readable on the notice fill', () => {
    expect(contrast(c.link, c.noticeBackground)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(c.danger, c.noticeBackground)).toBeGreaterThanOrEqual(4.5);
  });
  it('keeps fertileText readable on the fertile tints', () => {
    expect(contrast(c.fertileText, mix(c.fertile, 0x20 / 255, c.surface))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(c.fertileText, mix(c.fertile, 0x15 / 255, c.background))).toBeGreaterThanOrEqual(4.5);
    if (scheme === 'dark') expect(contrast(c.fertileText, c.fertileAccent)).toBeGreaterThanOrEqual(4.5); // dark accent is a fill under text; in light it is a calendar tint only
  });
  it('keeps the status colours readable on the surface', () => {
    expect(contrast(c.warning, c.surface)).toBeGreaterThanOrEqual(4.5);
  });
  it('keeps white text on the action fill at 4.5:1', () => {
    expect(contrast(c.textLight, c.actionFill)).toBeGreaterThanOrEqual(4.5);
  });
  it('keeps the action fill visible as a shape (3:1 on the ground in light, 3:1 on the surface in dark)', () => {
    expect(contrast(c.actionFill, scheme === 'dark' ? c.surface : c.background)).toBeGreaterThanOrEqual(3);
  });
  it('documents why the period pink is not a button fill', () => {
    expect(contrast(c.textLight, c.periodConfirmed)).toBeLessThan(4.5);
  });
  it('keeps the lock wordmark (large bold text, brand pink) at 3:1 on the ground', () => {
    expect(contrast(c.periodConfirmed, c.background)).toBeGreaterThanOrEqual(3);
  });
  it('keeps muted text lighter than secondary text in contrast, so the hierarchy stays', () => {
    expect(contrast(c.textMuted, c.surface)).toBeLessThan(contrast(c.textSecondary, c.surface));
  });
  it('keeps disabled below muted, so a disabled day reads as disabled', () => {
    expect(contrast(c.textDisabled, c.surface)).toBeLessThan(contrast(c.textMuted, c.surface));
  });
  it('keeps the checkbox outline (graphics) at 3:1 on the surface', () => {
    expect(contrast(c.textSecondary, c.surface)).toBeGreaterThanOrEqual(3);
  });
  it.each(['tileRed', 'tileBlue', 'tileGrey', 'tileIndigo', 'tileGreen', 'tileOrange'] as const)(
    'white glyph on %s passes 3:1 (graphics) and the tile stands off the surface at 3:1',
    (name) => {
      expect(contrast(c.textLight, c[name])).toBeGreaterThanOrEqual(3);
      expect(contrast(c[name], c.surface)).toBeGreaterThanOrEqual(3);
    },
  );
  it('keeps the notice fill distinct from the ground', () => {
    expect(c.noticeBackground).not.toBe(c.background);
  });
});

describe('dark-only decisions (D-046)', () => {
  it('keeps the button fill brand pink in dark and lightens only the link', () => {
    expect(darkColors.actionFill).toBe(lightColors.actionFill);
    expect(darkColors.link).toBe('#EE7C93');
  });
  it('keeps actionFill equal to link in light', () => {
    expect(lightColors.actionFill).toBe(lightColors.link);
  });
});

// The season card (specs/season-card.md, D-048): every text and ring pair against both gradient
// stops. Text 4.5:1, the ring (a graphic) 3:1. The tile carries a white glyph (3:1) in the row.

describe.each([
  ['light', lightSeasons, lightColors],
  ['dark', darkSeasons, darkColors],
] as const)('season card %s set', (_scheme, seasons, ui: Record<ColorName, string>) => {
  describe.each(SEASON_IDS.map((id) => [id] as const))('%s', (id) => {
    const s = seasons[id];
    it.each(['a', 'b'] as const)('text passes 4.5:1 on stop %s', (stop) => {
      expect(contrast(s.text, s[stop])).toBeGreaterThanOrEqual(4.5);
    });
    it.each(['a', 'b'] as const)('secondary text passes 4.5:1 on stop %s', (stop) => {
      expect(contrast(s.secondary, s[stop])).toBeGreaterThanOrEqual(4.5);
    });
    it.each(['a', 'b'] as const)('the ring passes 3:1 on stop %s', (stop) => {
      expect(contrast(s.ring, s[stop])).toBeGreaterThanOrEqual(3);
    });
    it('keeps a white glyph on the row tile at 3:1, and the tile off the surface at 3:1', () => {
      expect(contrast('#FFFFFF', s.tile)).toBeGreaterThanOrEqual(3);
      expect(contrast(s.tile, ui.surface)).toBeGreaterThanOrEqual(3);
    });
  });
});

describe('season card sets', () => {
  it('give every season the same keys in light and dark', () => {
    expect(Object.keys(darkSeasons).sort()).toEqual(Object.keys(lightSeasons).sort());
    for (const id of SEASON_IDS) expect(Object.keys(darkSeasons[id])).toEqual(Object.keys(lightSeasons[id]));
  });
});
