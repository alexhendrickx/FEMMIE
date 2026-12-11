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
  const m = new RegExp(`export const ${name} = \\{([\\s\\S]*?)\\} as const`).exec(src)
  if (!m) throw new Error(`no ${name} in the theme file`)
  return m[1]
}
const colorsTs = read('../femmie/src/theme/colors.ts')
const tokensTs = read('../femmie/src/theme/tokens.ts')
const colors = Object.fromEntries([...block(colorsTs, 'colors').matchAll(/^\s+(\w+): '([^']+)'/gm)].map((m) => [m[1], m[2]]))
const numbers = (name) => Object.fromEntries([...block(tokensTs, name).matchAll(/^\s+(\w+): (\d+)/gm)].map((m) => [m[1], Number(m[2])]))
const tap = Number(/MIN_TAP_TARGET = (\d+)/.exec(tokensTs)[1])

w('tokens.json', JSON.stringify({
  name: 'Femmie', version: 1,
  color: { themes: [{ id: 'light', name: 'Light' }], tokens: withUsage('colors', colors, COLOR_USAGE).map(([name, value]) => ({ name, value, usage: COLOR_USAGE[name] })) },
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
w('plan.md', read('sections/plan.md'))
w('flows.md', read('sections/flows.md'))
w('regels.md', '# Rules\n\n' + read('../.claude/rules/ui.md').replace(/^---[\s\S]*?---\s*/, '').replace(/^# .*\n+/, ''))

const rows = read('namen.tsv').trim().split('\n').map((r) => r.split('\t'))
  .map(([n, f, u]) => ({ n, f, u: Number(u) })).sort((a, b) => a.f.localeCompare(b.f) || a.n.localeCompare(b.n))
w('inventaris.md', read('inventaris.md').replace('{{TABLE}}', `| Name | File | Used by (other files) |\n|---|---|---|\n${rows.map((r) => `| \`${r.n}\` | \`${r.f}\` | ${r.u} |`).join('\n')}`).replace('{{COUNT}}', String(rows.length)))

console.log(`${COMPONENTS.length} cards, ${Object.keys(colors).length} colours, ${rows.length} components in the inventory`)
