// What each token is for. The VALUES are not here: gen.mjs reads them from
// femmie/src/theme/colors.ts and femmie/src/theme/tokens.ts, so a value lives in one place.
// gen.mjs fails when a token in the code has no line here, or a line here has no token.
export const COLOR_USAGE = {
  periodConfirmed: 'Brand pink: primary buttons, confirmed period, active pill and chip.',
  periodPredicted: 'Predicted period days. Same value as periodConfirmed today.',
  fertile: 'Fertile window, read badges, section actions. Information, never an action.',
  fertileAccent: 'Soft fertile tint.',
  today: 'Today marker.',
  text: 'Primary text.',
  textLight: 'Text on a filled button (primary and danger).',
  textMuted: 'Section labels, captions, disabled fills.',
  textSecondary: 'Body copy, hints, body in sheets.',
  background: 'Screen background.',
  surface: 'Cards, sheets, inputs.',
  border: 'Dividers, input and card borders, secondary button border, cancel button fill.',
  danger: 'Destructive actions (wipe) and errors.',
  success: 'Success text.',
  link: 'Text links and link buttons.',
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
}
export const RADIUS_USAGE = {
  sm: 'Badges.',
  md: 'Inputs, notices.',
  button: 'Backup Button, settings rows.',
  card: 'Cards.',
  cta: 'PrimaryButton.',
  panel: 'Large panels, calendar.',
}
// Weights are not tokens in the code; these are the weights the screens use at each size.
export const TYPE_WEIGHT = { caption: 700, small: 400, body: 400, button: 700, title: 700, heading: 700 }
export const TAP_TARGET_USAGE = 'Smallest tap target, in points.'
export const FONT_STACK = '-apple-system, BlinkMacSystemFont, "SF Pro Text", system-ui, sans-serif'
