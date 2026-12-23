import type { SymbolViewProps } from 'expo-symbols';
import type { IconName } from '../types/icons';

/** An SF Symbol name (type only: nothing from expo-symbols is bundled by this file). */
type SFName = Extract<SymbolViewProps['name'], string>;

/**
 * iOS drawing per icon (D-037). Every name here exists in SF Symbols 3, so it shows on the iOS 16.4
 * deployment target. `null` means SF Symbols has no matching glyph, so iOS draws the SVG too: the
 * mood faces (SF has no neutral or sad face) and the flow drops (the four levels read as one set).
 */
export const SF_SYMBOLS: Record<IconName, SFName | null> = {
  moodGreat: null,
  moodGood: null,
  moodOkay: null,
  moodLow: null,
  moodBad: null,
  flowLight: null,
  flowMedium: null,
  flowHeavy: null,
  flowNone: null,
  energyEmpty: 'battery.0',
  energyLow: 'battery.25',
  energyOkay: 'battery.50',
  energyGood: 'battery.75',
  energyHigh: 'battery.100',
  sleep: 'moon',
  cramps: 'bolt',
  headache: 'brain.head.profile',
  bloating: 'wind',
  fatigue: 'moon.zzz',
  spotting: 'drop',
  clots: 'circle.fill',
  drop: 'drop',
  pulse: 'waveform.path.ecg',
  weight: 'scalemass',
  steps: 'figure.walk',
  chart: 'chart.bar',
  key: 'key',
  phone: 'iphone',
  block: 'nosign',
  trash: 'trash',
  warning: 'exclamationmark.triangle',
  lock: 'lock',
  cloud: 'icloud',
  cloudOff: 'icloud.slash',
  cloudCheck: 'checkmark.icloud',
  heart: 'heart',
  gear: 'gearshape',
  person: 'person',
  calendar: 'calendar',
  share: 'square.and.arrow.up',
  bell: 'bell',
  leaf: 'leaf',
  text: 'textformat',
  quote: 'text.quote',
  chevron: 'chevron.right',
  back: 'chevron.left',
  check: 'checkmark',
  close: 'xmark',
  dot: null,
};

const FACE = 'M12 3a9 9 0 110 18 9 9 0 010-18zM9 10h.01M15 10h.01';
const DROP = 'M12 4c2.6 3.4 4.7 5.8 4.7 8.6a4.7 4.7 0 01-9.4 0C7.3 9.8 9.4 7.4 12 4z';
const MOON = 'M20 14.5A8 8 0 019.5 4a8 8 0 1010.5 10.5z';
const CLOUD_OPEN = 'M17.5 19a4.5 4.5 0 000-9h-1.3A7 7 0 104 15.3';
const battery = (fill: number) => `M4 8h14v8H4zM20 11v2M6 10h${fill}v4H6z`;

/** Android drawing per icon: line paths on a 24 x 24 grid, stroked with the icon colour. */
export const SVG_PATHS: Record<IconName, string> = {
  moodGreat: `${FACE}M7.5 14.5c2.5 3 6.5 3 9 0`,
  moodGood: `${FACE}M8.5 15c2 1.6 5 1.6 7 0`,
  moodOkay: `${FACE}M8.5 15.5h7`,
  moodLow: `${FACE}M8.5 16.5c2-1.4 5-1.4 7 0`,
  moodBad: `${FACE}M7.5 17c2.5-2.6 6.5-2.6 9 0`,
  flowLight: DROP,
  flowMedium: `${DROP}M9.5 13h5`,
  flowHeavy: `${DROP}M9.5 12h5M10 15h4`,
  flowNone: `${DROP}M5 5l14 14`,
  energyEmpty: battery(1),
  energyLow: battery(4),
  energyOkay: battery(7),
  energyGood: battery(9),
  energyHigh: battery(10),
  sleep: MOON,
  cramps: 'M13 3L5 13h6l-1 8 8-10h-6z',
  headache: 'M8 21v-4.2A7.5 7.5 0 1119.5 10.5l1.5 3h-2v3.5h-3V21M10 8.5l2 2-2 2',
  bloating: 'M3 8h10a3 3 0 10-3-3M3 12h15a3 3 0 11-3 3M3 16h7',
  fatigue: `${MOON}M16 3h4l-4 4h4`,
  spotting: DROP,
  clots: 'M12 6a6 6 0 100 12 6 6 0 000-12z',
  drop: DROP,
  pulse: 'M3 12h4l2-6 4 12 2-6h6',
  weight: 'M5 4h14a1 1 0 011 1v14a1 1 0 01-1 1H5a1 1 0 01-1-1V5a1 1 0 011-1zM8 9a4 4 0 018 0l-2 2h-4z',
  steps:
    'M8 4c1.6 0 2.5 1.6 2.5 4s-1 4-2.5 4-2.5-1.6-2.5-4S6.4 4 8 4zM8 15v2M16 10c1.6 0 2.5 1.6 2.5 4s-1 4-2.5 4-2.5-1.6-2.5-4 .9-4 2.5-4zM16 20v1',
  chart: 'M5 20V10M12 20V4M19 20v-7',
  key: 'M15 3a6 6 0 11-5.2 9L3 18.8V21h2.2l1-1v-2h2l1-1v-2l1.3-1.3A6 6 0 0115 3zM16 8h.01',
  phone: 'M8 2h8a2 2 0 012 2v16a2 2 0 01-2 2H8a2 2 0 01-2-2V4a2 2 0 012-2zM11 19h2',
  block: 'M12 3a9 9 0 110 18 9 9 0 010-18zM5.6 5.6l12.8 12.8',
  trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6',
  warning: 'M12 3l10 18H2zM12 10v5M12 18h.01',
  lock: 'M6 11h12v10H6zM8 11V8a4 4 0 118 0v3',
  cloud: 'M7 18a5 5 0 01-.5-9.97A6 6 0 0118 9.5 4.25 4.25 0 0117.5 18z',
  cloudOff: `${CLOUD_OPEN}M3 3l18 18`,
  cloudCheck: `${CLOUD_OPEN}M9 15l2 2 4-4`,
  heart: 'M12 20s-8-4.6-8-10.5A4.5 4.5 0 0112 7a4.5 4.5 0 018 2.5C20 15.4 12 20 12 20z',
  gear: 'M12 9a3 3 0 100 6 3 3 0 000-6zM19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z',
  person: 'M12 12a4 4 0 100-8 4 4 0 000 8zM4 21a8 8 0 0116 0',
  calendar: 'M4 6h16v15H4zM4 10h16M8 3v4M16 3v4',
  share: 'M12 15V4M8 8l4-4 4 4M6 11H5v9h14v-9h-1',
  bell: 'M6 16v-5a6 6 0 0112 0v5l1.5 2h-15zM10 20.5h4',
  leaf: 'M5 19c0-9 5-14 14-14 0 9-4 14-12 14M5 19l7-7',
  text: 'M5 7V5h14v2M12 5v14M9 19h6',
  quote: 'M5 6h14M5 11h14M5 16h9',
  chevron: 'M9 5l7 7-7 7',
  back: 'M15 5l-7 7 7 7',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  close: 'M6 6l12 12M18 6L6 18',
  dot: 'M12 11a1 1 0 100 2 1 1 0 000-2z',
};
