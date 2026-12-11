// Builds the Femmie Design System artifact files from the one handbook source.
// usage: node designsysteem/gen.mjs <outDir>   → writes <outDir>/project/...
// Values come from the app code (theme/colors.ts, theme/tokens.ts); usage text from tokens.mjs;
// cards from components.mjs + previews/; rules from .claude/rules/ui.md; brand, plan and screen flows from sections/.
import { writeFileSync, mkdirSync, readFileSync, existsSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { COLOR_USAGE, SPACING_USAGE, RADIUS_USAGE, TYPE_WEIGHT, TAP_TARGET_USAGE, FONT_STACK } from './tokens.mjs'
import { COMPONENTS } from './components.mjs'

const out = process.argv[2]
if (!out) throw new Error('usage: node designsysteem/gen.mjs <outDir>')
const here = (p) => new URL(p, import.meta.url)
const read = (p) => readFileSync(here(p), 'utf8')
const w = (p, s) => { const f = join(out, 'project', p); mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, s) }

// Every key in the code needs a usage line and the other way round, so the two cannot drift.
function withUsage(group, values, usage) {
  const missing = Object.keys(values).filter((k) => !(k in usage))
  const stale = Object.keys(usage).filter((k) => !(k in values))
  if (missing.length || stale.length) throw new Error(`${group}: no usage for [${missing}], no token for [${stale}] (designsysteem/tokens.mjs)`)
  return Object.entries(values)
}
const block = (src, name) => {
  const m = new RegExp(`export const ${name}[^=]*= \\{([\\s\\S]*?)\\}(?: as const)?;`).exec(src)
  if (!m) throw new Error(`no ${name} in the theme file`)
  return m[1]
}
const colorsTs = read('../femmie/src/theme/colors.ts')
const tokensTs = read('../femmie/src/theme/tokens.ts')
const palette = (name) => Object.fromEntries([...block(colorsTs, name).matchAll(/^\s+(\w+): '([^']+)'/gm)].map((m) => [m[1], m[2]]))
const colors = palette('lightColors')
const COLOR_DARK = palette('darkColors')
const numbers = (name) => Object.fromEntries([...block(tokensTs, name).matchAll(/^\s+(\w+): (\d+)/gm)].map((m) => [m[1], Number(m[2])]))
const tap = Number(/MIN_TAP_TARGET = (\d+)/.exec(tokensTs)[1])

w('tokens.json', JSON.stringify({
  name: 'Femmie', version: 1,
  color: { themes: [{ id: 'light', name: 'Light' }, { id: 'dark', name: 'Dark' }], tokens: withUsage('colors', colors, COLOR_USAGE).map(([name, value]) => ({ name, value, dark: COLOR_DARK[name], usage: COLOR_USAGE[name] })) },
  type: { fonts: [], families: { sans: FONT_STACK }, groups: [{ name: 'Text', family: 'sans',
    styles: withUsage('fontSize', numbers('fontSize'), TYPE_WEIGHT).map(([name, px]) => ({ name, fontSize: `${px}px`, fontWeight: TYPE_WEIGHT[name] })) }] },
  spacing: { tokens: [
    ...withUsage('spacing', numbers('spacing'), SPACING_USAGE).map(([k, px]) => ({ name: `space-${k}`, value: `${px}px`, usage: SPACING_USAGE[k] })),
    { name: 'tap-target-min', value: `${tap}px`, usage: TAP_TARGET_USAGE }] },
  radius: { tokens: withUsage('radius', numbers('radius'), RADIUS_USAGE).map(([k, px]) => ({ name: `radius-${k}`, value: `${px}px`, usage: RADIUS_USAGE[k] })) },
}, null, 1))

for (const c of COMPONENTS) {
  const src = `previews/${c.dir}.html`
  if (!existsSync(here(src))) throw new Error(`card ${c.name}: missing designsysteem/${src}`)
  w(`components/${c.dir}/preview.html`, read(src).replace(/subtitle="([^"]*)"/, `subtitle="${c.state} · $1"`))
  w(`components/${c.dir}/README.md`, `# ${c.name}\n\n${c.summary}\n\n- **File:** \`femmie/src/${c.file}\`\n- **Variants:** ${c.variants}\n- **Status:** ${c.state}\n${c.note ? `- ${c.note}\n` : ''}`)
}
w('components/Cover/preview.html', read('previews/Cover.html'))

const table = `| Component | File | Variants | Status | When to use |\n|---|---|---|---|---|\n${COMPONENTS.map((c) => `| \`${c.name}\` | \`femmie/src/${c.file}\` | ${c.variants} | ${c.state} | ${c.summary} |`).join('\n')}`
w('README.md', read('sections/README.md').replace('{{BLOCKS}}', table))
// Dark palette page (live, D-046), with contrast computed here from the hex values.
const lum = (h) => { const [r, g, b] = [1, 3, 5].map((i) => { const c = parseInt(h.slice(i, i + 2), 16) / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4 }); return 0.2126 * r + 0.7152 * g + 0.0722 * b }
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return ((x + 0.05) / (y + 0.05)).toFixed(2) }
const hex = (v) => /^#[0-9A-Fa-f]{6}$/.test(v)
const darkRows = withUsage('dark colours', COLOR_DARK, COLOR_USAGE).map(([k, d]) => {
  const on = (bg) => (hex(d) && hex(COLOR_DARK[bg]) ? ratio(d, COLOR_DARK[bg]) : '')
  return `| \`${k}\` | \`${colors[k]}\` | \`${d}\` | ${on('background')} | ${on('surface')} |`
})
w('dark-mode.md', `# Dark mode (live, redesign PR 10, D-046)

Status: **live**. The values below are read from \`colors.ts\` (\`lightColors\`, \`darkColors\`). Decision and rationale: \`femmie/specs/dark-mode.md\`; mockup: \`femmie/specs/mockups/dark-mode.html\`.

Follows the iOS system setting (no toggle, D-046). Ground \`#000000\`, surface \`#1C1C1E\` (iOS dark grouped ground and secondary grouped background). Brand pink and fertile blue stay; text, link and tints get dark values. Mechanism: each token in \`colors\` is \`DynamicColorIOS({ light, dark })\` on iOS and the light hex on Android (Android stays light). Tint a token with \`withAlpha(name, alpha)\`, never \`colors.x + '20'\`. The button fill \`actionFill\` stays \`#B8475F\` with white text in dark; only \`link\` lightens.

Contrast needs 4.5:1 for text and 3:1 for large text and icons. Both columns are live values.

| Token | Light | Dark | on ground | on surface |
|---|---|---|---|---|
${darkRows.join('\n')}

Not at 4.5:1: \`textDisabled\` (exempt, never information) and the decorative separators (\`border\`, \`switchTrackOff\`, \`sheetHandle\`), as in light. \`actionFill\` is a shape fill (3:1 needed); white text on it is 5.12:1.
`)
w('plan.md', read('sections/plan.md'))
w('flows.md', read('sections/flows.md'))
w('regels.md', '# Rules\n\n' + read('../.claude/rules/ui.md').replace(/^---[\s\S]*?---\s*/, '').replace(/^# .*\n+/, ''))

const rows = read('namen.tsv').trim().split('\n').map((r) => r.split('\t'))
  .map(([n, f, u]) => ({ n, f, u: Number(u) })).sort((a, b) => a.f.localeCompare(b.f) || a.n.localeCompare(b.n))
w('inventaris.md', read('inventaris.md').replace('{{TABLE}}', `| Name | File | Used by (other files) |\n|---|---|---|\n${rows.map((r) => `| \`${r.n}\` | \`${r.f}\` | ${r.u} |`).join('\n')}`).replace('{{COUNT}}', String(rows.length)))

console.log(`${COMPONENTS.length} cards, ${Object.keys(colors).length} colours, ${rows.length} components in the inventory`)
