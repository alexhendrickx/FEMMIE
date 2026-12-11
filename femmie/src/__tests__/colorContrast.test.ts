/**
 * WCAG contrast for the call-to-action fill (D-038). Pure maths on the theme colours.
 * Normal text needs 4.5:1.
 */
import { colors } from '../theme/colors';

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

describe('daily log contrast', () => {
  it('keeps the eyebrow (link) and the picked chip text readable at 4.5:1', () => {
    expect(contrast(colors.link, colors.background)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(colors.link, colors.noticeBackground)).toBeGreaterThanOrEqual(4.5);
  });
  it('keeps secondary copy and the question readable on the ground', () => {
    expect(contrast(colors.textSecondary, colors.background)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(colors.text, colors.surface)).toBeGreaterThanOrEqual(4.5);
  });
});

describe('call-to-action contrast', () => {
  it('white text on the action fill passes 4.5:1', () => {
    expect(contrast(colors.textLight, colors.actionFill)).toBeGreaterThanOrEqual(4.5);
  });
  it('keeps the action fill equal to the link colour', () => {
    expect(colors.actionFill).toBe(colors.link);
  });
  it('documents why the period pink is not a button fill', () => {
    expect(contrast(colors.textLight, colors.periodConfirmed)).toBeLessThan(4.5);
  });
});

describe('icon tile contrast', () => {
  const tiles = ['tileRed', 'tileBlue', 'tileGrey', 'tileIndigo', 'tileGreen', 'tileOrange'] as const;
  it.each(tiles)('white glyph on %s passes 3:1 (graphics)', (name) => {
    expect(contrast(colors.textLight, colors[name])).toBeGreaterThanOrEqual(3);
  });
});

describe('ground contrast (redesign PR 9, ground #F2F2F7)', () => {
  it('keeps fertileText readable on the fertile tints', () => {
    const tint = (alpha: number, bg: string) =>
      '#' + [1, 3, 5].map((i) => Math.round(parseInt(colors.fertile.slice(i, i + 2), 16) * alpha + parseInt(bg.slice(i, i + 2), 16) * (1 - alpha)).toString(16).padStart(2, '0')).join('');
    expect(contrast(colors.fertileText, tint(0x20 / 255, colors.surface))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(colors.fertileText, tint(0x15 / 255, colors.background))).toBeGreaterThanOrEqual(4.5);
  });
  const text = ['text', 'textSecondary', 'link', 'danger', 'success', 'fertileText'] as const;
  it.each(text)('%s text on the ground passes 4.5:1', (name) => {
    expect(contrast(colors[name], colors.background)).toBeGreaterThanOrEqual(4.5);
  });
  it.each(text)('%s text on a white surface passes 4.5:1', (name) => {
    expect(contrast(colors[name], colors.surface)).toBeGreaterThanOrEqual(4.5);
  });
  it('keeps the link and the error readable on the notice fill', () => {
    expect(contrast(colors.link, colors.noticeBackground)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(colors.danger, colors.noticeBackground)).toBeGreaterThanOrEqual(4.5);
  });
  it('keeps the lock wordmark (large bold text, brand pink) at 3:1 on the ground', () => {
    expect(contrast(colors.periodConfirmed, colors.background)).toBeGreaterThanOrEqual(3);
  });
  it('keeps muted text (section labels, captions) at 4.5:1 on the ground and white', () => {
    expect(contrast(colors.textMuted, colors.background)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(colors.textMuted, colors.surface)).toBeGreaterThanOrEqual(4.5);
  });
  it('keeps muted text lighter than secondary text, so the hierarchy stays', () => {
    expect(contrast(colors.textMuted, colors.surface)).toBeLessThan(contrast(colors.textSecondary, colors.surface));
  });
  it('keeps disabled lighter than muted, so a disabled day reads as disabled', () => {
    expect(contrast(colors.textDisabled, colors.surface)).toBeLessThan(contrast(colors.textMuted, colors.surface));
  });
  it('keeps the checkbox outline (graphics) at 3:1 on white', () => {
    expect(contrast(colors.textSecondary, colors.surface)).toBeGreaterThanOrEqual(3);
  });
});
