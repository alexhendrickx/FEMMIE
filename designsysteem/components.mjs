// One card per component whose StyleSheet was read. state: Live | Samenvoegen | Te bouwen | Weg.
// src: file under femmie/src. Previews are HTML redrawn from the StyleSheet values, not the real component.
const cap = (t) => `<div class="f-cap">${t}</div>`
export const COMPONENTS = [
  { name: 'Button', group: 'Knoppen', state: 'Live', src: 'components/Backup/ui.tsx', height: 380,
    summary: 'The one button with variants. Only the Backup flow uses it; every other screen hand-rolls its own.',
    body: `Variants: primary (fill \`periodConfirmed\`, white 16/600), secondary (1.5 border \`border\`), danger (1.5 border \`danger\`), link (\`LinkButton\`, \`link\` text). Height 50, \`compact\` 44, radius 12. Disabled is opacity 0.45; \`busy\` shows a spinner.\n\nMerge target: the hand-rolled buttons in DailyFlow (\`primaryBtn\`, radius 16), HealthIntegrationScreen (\`syncBtn\`, \`grantBtn\`, radius 10), PrivacyScreen (\`wipeBtn\`, radius 14), WipeConfirmSheet (\`confirmBtn\`, \`cancelBtn\`, radius 14) and Onboarding. They differ in radius (10/12/14/16), height and weight. Guarded by \`src/__tests__/handBuiltButtons.test.ts\` (ratchet).`,
    html: `${cap('primary · secondary · danger · link')}<div class="f-col"><div class="f-btn primary">Continue</div><div class="f-btn secondary">Not now</div><div class="f-btn danger">Delete</div><div class="f-btn link">Learn more</div></div>${cap('compact · disabled')}<div class="f-col"><div class="f-btn primary compact">Save</div><div class="f-btn primary off">Save</div></div>` },
  { name: 'Field', group: 'Invoer', state: 'Live', src: 'components/Backup/ui.tsx', height: 220,
    summary: 'Labelled text input, plus a read-only variant. The only text input in the app.',
    body: `Label 13/600, input min height 46, 1 border \`border\`, radius 10, padding 12, text 16, fill \`surface\`. \`ReadOnlyField\` uses \`background\` fill and \`textSecondary\` text.`,
    html: `<div class="f-field"><div class="f-label">Email</div><div class="f-input">name@example.com</div></div><div class="f-field"><div class="f-label">Recovery code</div><div class="f-input ro">ABCD-1234</div></div>` },
  { name: 'Notice', group: 'Feedback', state: 'Live', src: 'components/Backup/ui.tsx', height: 120,
    summary: 'Soft pink info block for a short remark; ErrorLine is the red text-only sibling.',
    body: `13/18 text on \`noticeBackground\`, radius 10, padding 10/12. \`ErrorLine\`: 13/600 \`danger\` text, no box.`,
    html: `<div class="f-notice">Your backup is encrypted before it leaves this phone.</div>` },
  { name: 'SectionCard', group: 'Lijsten en kaarten', state: 'Samenvoegen', src: 'components/PrivacyScreen/PrivacyScreen.tsx', height: 150,
    summary: 'White card with a light shadow. Defined as a style in PrivacyScreen and again in HealthIntegrationScreen; InfoCard, consent and insightCard are cousins.',
    body: `\`surface\`, radius 14, padding 16, gap 14, shadow #000 / 0.05 / radius 4 / elevation 2. Same style key \`sectionCard\` in two files. Proposal: one shared \`Card\` in \`components/common\`; see \`sections/plan.md\`.`,
    html: `<div class="f-card"><div class="f-label">Section title</div><div class="f-cap">Card content goes here.</div></div>` },
  { name: 'WipeConfirmSheet', group: 'Sheets en dialogen', state: 'Live', src: 'components/PrivacyScreen/WipeConfirmSheet.tsx', height: 360,
    summary: 'Bottom sheet that confirms deleting all data. One of four Modal-based sheets.',
    body: `Overlay \`overlay\`, sheet \`surface\`, top radius 22, padding 20/12/44, handle 36x4 \`sheetHandle\`, title 20/700, body 14/20 \`textSecondary\`. Confirm: \`danger\` fill, radius 14, 15/700. Cancel: \`border\` fill, \`textSecondary\` 15/600. Other sheets: YouSheet, CalendarModal, DailyFlow.`,
    html: `<div class="f-sheetwrap"><div class="f-sheet"><div class="f-handle"></div><div class="f-title">Delete everything?</div><div class="f-body">This removes all data from this phone.</div><div class="f-btn confirm">Delete</div><div class="f-btn cancel">Cancel</div></div></div>` },
]
