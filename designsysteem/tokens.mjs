// What each token is for. The VALUES are not here: gen.mjs reads them from
// femmie/src/theme/colors.ts and femmie/src/theme/tokens.ts, so a value lives in one place.
// gen.mjs fails when a token in the code has no line here, or a line here has no token.
export const COLOR_USAGE = {
  periodConfirmed: 'Brand pink: ring, calendar, confirmed period, active pill and chip. Not a button fill: white on it is 3.58:1.',
  periodPredicted: 'Predicted period days. Same value as periodConfirmed today.',
  fertile: 'Fertile window, read badges, section actions as dots and fills. Information, never an action. Never text: use fertileText.',
  fertileAccent: 'Soft fertile tint.',
  fertileText: 'Fertile-family text (labels, badges). Use instead of fertile whenever it is text.',
  today: 'Today marker.',
  text: 'Primary text.',
  textLight: 'Text on a filled button (primary and danger).',
  textMuted: 'Section labels, captions, chevrons, disabled fills. 4.66:1 on the ground (D-043).',
  textDisabled: 'Disabled days, a paused switch thumb, placeholders. Never information.',
  textSecondary: 'Body copy, hints, body in sheets.',
  background: 'Screen background (iOS grouped ground, #F2F2F7). Muted text on it is 2.47:1, so it never carries information.',
  surface: 'Cards, sheets, inputs.',
  border: 'Dividers, input and card borders, secondary button border, cancel button fill.',
  danger: 'Destructive actions (wipe) and errors.',
  success: 'Success text and check icons. 4.67:1 on the ground.',
  link: 'Text links and link buttons. Pink text on the grey ground should use this, not periodConfirmed (4.58:1 on the ground).',
  actionFill: 'Fill of every call-to-action button (the only one). Same value as link; white on it is 5.12:1 (D-038).',
  tileRed: 'Icon tile fill in a list row: Health. White glyph on it is 4.57:1.',
  tileBlue: 'Icon tile fill in a list row: Privacy, App lock. White glyph 4.70:1.',
  tileGrey: 'Icon tile fill in a list row: Settings. White glyph 5.23:1.',
  tileIndigo: 'Icon tile fill in a list row: Daily reminder. White glyph 5.06:1.',
  tileGreen: 'Icon tile fill in a list row: Export my data. White glyph 4.40:1.',
  tileOrange: 'Icon tile fill in a list row: Mute phase content. White glyph 5.28:1.',
  noticeBackground: 'Notice box fill.',
  switchTrackOn: 'Switch track, on.',
  switchTrackOff: 'Switch track, off.',
  sheetHandle: 'Bottom sheet grab handle.',
  overlay: 'Dim layer behind a sheet or modal.',
  shadow: 'Shadow colour for cards and sheets.',
}
export const SPACING_USAGE = {
  xs: 'Tight gaps inside a row.',
  sm: 'Label to content.',
  md: 'Row padding, icon gaps.',
  lg: 'Card padding.',
  xl: 'Screen padding.',
  xxl: 'Space between sections.',
  xxxl: 'Space between the blocks of a long screen (privacy, daily-log done step, onboarding).',
}
export const RADIUS_USAGE = {
  sm: 'Badges.',
  md: 'Inputs, notices.',
  button: 'Settings rows.',
  card: 'Cards.',
  cta: 'Option cards in the daily log (redesign PR 4). No button uses it any more.',
  panel: 'Large panels, calendar.',
  sheet: 'Top corners of `Sheet`.',
  control: 'Buttons. Grouped list cards use card (also 14).',
  tile: 'Icon tiles in list rows (29 pt, `TILE_SIZE`).',
}
// Weights are not tokens in the code; these are the weights the screens use at each size.
export const TYPE_WEIGHT = { caption: 700, small: 400, body: 400, button: 700, title: 700, heading: 700, row: 400, option: 600, largeTitle: 700, question: 800 }
export const TAP_TARGET_USAGE = 'Smallest tap target, in points.'
export const FONT_STACK = '-apple-system, BlinkMacSystemFont, "SF Pro Text", system-ui, sans-serif'

// PROPOSED dark values (specs/dark-mode.md, redesign PR 10). Not in the app yet: gen.mjs prints them on the
// page dark-mode.md, and fails when a key here has no token in colors.ts or the other way round.
// Hex only, same keys as COLOR_USAGE. Ground #000000, surface #1C1C1E.
export const COLOR_DARK = {
  periodConfirmed: '#D95F78', periodPredicted: '#D95F78', fertile: '#5B8FD4', fertileAccent: '#243B5E', fertileText: '#8AB4F0',
  today: '#F2F2F7', text: '#FFFFFF', textLight: '#FFFFFF', textMuted: '#8E8E9C', textDisabled: '#5E5E6C', textSecondary: '#B4B4C0',
  background: '#000000', surface: '#1C1C1E', border: '#38383A', danger: '#FF6B6B', success: '#4CC38A', link: '#EE7C93', actionFill: '#B8475F',
  tileRed: '#E0294F', tileBlue: '#0071E3', tileGrey: '#6C6C70', tileIndigo: '#5E5CE6', tileGreen: '#248A3D', tileOrange: '#C93400',
  noticeBackground: '#2E1A20', switchTrackOn: '#30D158', switchTrackOff: '#39393D', sheetHandle: '#48484A',
  overlay: 'rgba(0,0,0,0.55)', shadow: '#000',
}
