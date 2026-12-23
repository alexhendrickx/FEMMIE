/**
 * The closed list of icon names the app draws (D-037). One name, two drawings: an SF Symbol on
 * iOS and a matching line SVG on Android (`theme/iconGlyphs.ts`, `components/common/Icon.tsx`).
 * Add a name here and in both maps, never an emoji.
 */
export const ICON_NAMES = [
  // Mood faces
  'moodGreat',
  'moodGood',
  'moodOkay',
  'moodLow',
  'moodBad',
  // Flow drops
  'flowLight',
  'flowMedium',
  'flowHeavy',
  'flowNone',
  // Energy levels
  'energyEmpty',
  'energyLow',
  'energyOkay',
  'energyGood',
  'energyHigh',
  // Sleep and symptoms
  'sleep',
  'cramps',
  'headache',
  'bloating',
  'fatigue',
  'spotting',
  'clots',
  'drop',
  // Health data
  'pulse',
  'weight',
  'steps',
  'chart',
  // Privacy and settings
  'key',
  'phone',
  'block',
  'trash',
  'warning',
  'lock',
  'cloud',
  'cloudOff',
  'cloudCheck',
  'heart',
  'gear',
  'person',
  'calendar',
  'share',
  'bell',
  // Season card
  'leaf',
  'text',
  'quote',
  // Controls
  'chevron',
  'back',
  'check',
  'close',
  'dot',
] as const;

export type IconName = (typeof ICON_NAMES)[number];
