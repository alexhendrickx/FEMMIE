export const colors = {
  periodConfirmed: '#D95F78',
  periodPredicted: '#D95F78',
  fertile: '#5B8FD4',
  fertileAccent: '#B8D0F5',
  /** Fertile-family text: 4.57:1 or more on the ground, white and the fertile tints. */
  fertileText: '#356AAD',
  today: '#1A1A2E',
  text: '#1A1A2E',
  textLight: '#FFFFFF',
  textMuted: '#6B6B80',
  /** Things you cannot use: disabled days, a paused switch thumb, placeholders. Exempt from text contrast (WCAG 1.4.3). */
  textDisabled: '#9A9AAF',
  textSecondary: '#5A5A72',
  background: '#F2F2F7',
  surface: '#FFFFFF',
  border: '#EBEBF2',
  danger: '#C62828',
  success: '#2C7A57',
  link: '#B8475F',
  /** Fill of every call-to-action button. Same value as `link`: white on it is 5.12:1 (D-038). */
  actionFill: '#B8475F',
  /** Icon tile fills in list rows (white glyph on each: at least 3:1, see colorContrast.test.ts). */
  tileRed: '#E0294F',
  tileBlue: '#0071E3',
  tileGrey: '#6C6C70',
  tileIndigo: '#5E5CE6',
  tileGreen: '#248A3D',
  tileOrange: '#C93400',
  noticeBackground: '#FDEEF1',
  switchTrackOn: '#34C759',
  switchTrackOff: '#E3E3EA',
  sheetHandle: '#D0D0DC',
  overlay: 'rgba(0,0,0,0.35)',
  shadow: '#000',
} as const;

export type Colors = typeof colors;
