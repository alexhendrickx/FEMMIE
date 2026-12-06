// Lists every exported component in femmie/src/components with the number of OTHER files that mention it.
// Run from femmie/: node ../designsysteem/namen.mjs > ../designsysteem/namen.tsv
import {readdirSync,readFileSync,statSync} from 'node:fs'
import {join} from 'node:path'
const walk=d=>readdirSync(d).flatMap(f=>{const p=join(d,f);return statSync(p).isDirectory()?walk(p):[p]})
const all=[...walk('src'),'App.tsx'].filter(f=>/\.tsx?$/.test(f)&&!f.includes('__tests__'))
const src=Object.fromEntries(all.map(f=>[f,readFileSync(f,'utf8')]))
const out=[]
for(const f of all.filter(f=>f.startsWith('src/components/')&&f.endsWith('.tsx'))){
  for(const m of src[f].matchAll(/^export (?:default )?(?:function|const) ([A-Z][A-Za-z0-9]*)/gm)){
    const n=m[1];const users=all.filter(g=>g!==f&&new RegExp('\\b'+n+'\\b').test(src[g])&&!/index\.ts$/.test(g))
    out.push([n,f.replace('src/',''),users.length])}}
console.log(out.map(r=>r.join('\t')).join('\n'))
