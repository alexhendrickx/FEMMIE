// Builds the Femmie design system files (project/...) from tokens.mjs and components.mjs.
// usage: node designsysteem/gen.mjs <outDir>
import { writeFileSync, mkdirSync, readFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { COLORS, SPACING, RADIUS, SHADOW, SIZE, TYPE } from './tokens.mjs'
import { COMPONENTS } from './components.mjs'

const out = process.argv[2]
const here = (p) => new URL(p, import.meta.url)
const w = (p, s) => { const f = join(out, 'project', p); mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, s) }

w('tokens.json', JSON.stringify({
  name: 'Femmie', version: 1,
  meta: { source: 'code', paths: { tokens: ['femmie/src/theme/colors.ts'] }, synced: '2026-12-06' },
  color: { themes: [{ id: 'light', name: 'Light' }], tokens: COLORS },
  type: { fonts: [], families: TYPE.families, groups: TYPE.groups },
  spacing: { tokens: SPACING }, radius: { tokens: RADIUS }, shadow: { tokens: SHADOW }, size: { tokens: SIZE },
}, null, 2))

const lines = ['/* Femmie, generated from tokens.json */', ':root, [data-theme="light"] {']
for (const t of COLORS) lines.push(`  --${t.name}: ${t.value};`)
lines.push('}', ':root {')
for (const [k, v] of Object.entries(TYPE.families)) lines.push(`  --font-${k}: ${v};`)
lines.push('}')
const tokensCss = lines.join('\n') + '\n'
w('tokens.css', tokensCss)

const bundleCss = readFileSync(here('./bundle.css'), 'utf8')
w('components/bundle.css', bundleCss)
for (const c of COMPONENTS) {
  w(`components/${c.name}/README.md`, `${c.summary}\n\n**State:** ${c.state} · **Source:** \`femmie/src/${c.src}\`\n\n${c.body}\n\n_Preview: redrawn by hand from the StyleSheet, not the real component._\n`)
  w(`components/${c.name}/preview.html`, `<!-- @dsCard group="${c.group}" height=${c.height} subtitle="${c.state}" -->\n<div class="f-root">\n${c.html}\n</div>\n`)
}

w('README.md', readFileSync(here('./sections/README.md'), 'utf8'))
for (const s of ['regels', 'plan']) w(`${s}.md`, readFileSync(here(`./sections/${s}.md`), 'utf8'))

const rows = readFileSync(here('./namen.tsv'), 'utf8').trim().split('\n').map((r) => r.split('\t'))
  .map(([n, f, u]) => ({ n, f, u: Number(u) })).sort((a, b) => a.f.localeCompare(b.f) || a.n.localeCompare(b.n))
w('inventaris.md', readFileSync(here('./inventaris.md'), 'utf8').replace('{{TABLE}}', `| Name | File | Used by (other files) |\n|---|---|---|\n${rows.map((r) => `| \`${r.n}\` | \`${r.f}\` | ${r.u} |`).join('\n')}`).replace('{{COUNT}}', String(rows.length)))

w('components/Cover/preview.html', readFileSync(here('./cover.html'), 'utf8'))
const sheet = `<!doctype html><meta charset="utf-8"><title>contact</title><style>${tokensCss}${bundleCss} body{background:#ddd;margin:0;padding:16px;display:grid;grid-template-columns:repeat(3,380px);gap:16px} .cell{background:#fff;border-radius:8px;overflow:hidden} .cell h4{margin:0;padding:6px 10px;font:600 12px sans-serif;background:#222;color:#fff}</style>
${COMPONENTS.map((c) => `<div class="cell"><h4>${c.group} · ${c.name} · ${c.state}</h4><div class="f-root">${c.html}</div></div>`).join('\n')}`
writeFileSync(join(out, 'contact.html'), sheet)
console.log(`${COMPONENTS.length} cards, ${COLORS.length} colours, ${rows.length} components in the inventory`)
