// Femmie tokens, copied from femmie/src/theme/colors.ts. Only colours exist as tokens today.
// Spacing, radius, type and shadow are NOT tokens: values are hard-coded per StyleSheet (see inventaris.md).
const c = (name, value, usage) => ({ name, value, usage })
export const COLORS = [
  c('periodConfirmed', '#D95F78', 'Primary accent: confirmed period, primary button, active pill and chip.'),
  c('periodPredicted', '#D95F78', 'Predicted period. Same value as periodConfirmed today.'),
  c('fertile', '#5B8FD4', 'Fertile window.'),
  c('fertileAccent', '#B8D0F5', 'Lighter fertile accent.'),
  c('today', '#1A1A2E', 'Today marker.'),
  c('text', '#1A1A2E', 'Main text.'),
  c('textLight', '#FFFFFF', 'Text on a coloured fill (primary and danger button).'),
  c('textMuted', '#9A9AAF', 'Hints and helper text.'),
  c('textSecondary', '#5A5A72', 'Secondary text, body in sheets.'),
  c('background', '#F7F7FA', 'Screen background.'),
  c('surface', '#FFFFFF', 'Cards, sheets, inputs.'),
  c('border', '#EBEBF2', 'Hairlines, input border, secondary button border, cancel button fill.'),
  c('danger', '#C62828', 'Errors and destructive actions (wipe).'),
  c('success', '#2E7D5B', 'Success.'),
  c('link', '#B8475F', 'Link button text.'),
  c('noticeBackground', '#FDEEF1', 'Background of a Notice.'),
  c('switchTrackOn', '#34C759', 'Switch track, on.'),
  c('switchTrackOff', '#E3E3EA', 'Switch track, off.'),
  c('sheetHandle', '#D0D0DC', 'Sheet grab handle.'),
  c('overlay', 'rgba(0,0,0,0.35)', 'Dim layer behind a sheet or modal.'),
]
export const SPACING = [], RADIUS = [], SHADOW = [], SIZE = []
export const TYPE = { families: { sans: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif' }, groups: [] }
