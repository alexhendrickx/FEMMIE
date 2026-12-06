export const colors = {
  periodConfirmed: '#D95F78',
  periodPredicted: '#D95F78',
  fertile: '#5B8FD4',
  fertileAccent: '#B8D0F5',
  today: '#1A1A2E',
  text: '#1A1A2E',
  textLight: '#FFFFFF',
  textMuted: '#9A9AAF',
  textSecondary: '#5A5A72',
  background: '#F7F7FA',
  surface: '#FFFFFF',
  border: '#EBEBF2',
  danger: '#C62828',
  success: '#2E7D5B',
  link: '#B8475F',
  /** Fill of every call-to-action button. Same value as `link`: white on it is 5.12:1 (D-038). */
  actionFill: '#B8475F',
  noticeBackground: '#FDEEF1',
  switchTrackOn: '#34C759',
  switchTrackOff: '#E3E3EA',
  sheetHandle: '#D0D0DC',
  overlay: 'rgba(0,0,0,0.35)',
  shadow: '#000',
} as const;

export type Colors = typeof colors;
