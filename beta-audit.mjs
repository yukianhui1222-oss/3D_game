// Run against a production web build. Validate runtime files, including GLB
// containers that can otherwise appear as a successful HTTP 200 with HTML.
import { strict as assert } from 'node:assert'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'

const root = 'dist'
const models = ['w17','rb22','mcl40','sf26','r26','amr26','mac26','vf26','fw48','a526','vcarb03']
const html = readFileSync(join(root, 'index.html'), 'utf8')
const files = readdirSync(root, {recursive: true, withFileTypes: true})
  .filter(f => f.isFile()).map(f => relative(root, join(f.parentPath, f.name)).replaceAll('\\', '/'))
const size = file => statSync(join(root, file)).size
const required = file => assert.ok(files.includes(file) && size(file) > 0, 'Missing or empty: ' + file)
const entries = [...html.matchAll(/(?:src|href)="\.\/(assets\/[^"]+)"/g)].map(m => m[1])
assert.ok(entries.some(f => f.endsWith('.js')) && entries.some(f => f.endsWith('.css')), 'Missing web entry')
entries.forEach(required)
for (const name of ['menu-bgm.mp3','menu-bgm-2.mp3']) required(name)
const js = files.filter(f => f.endsWith('.js')).map(f => readFileSync(join(root, f), 'utf8')).join('\n')
for (const name of [...models,'shanghai-landmarks']) {
  const file = name + '.glb'
  required(file)
  assert.ok(js.includes(file), 'Model not referenced: ' + file)
  const buf = readFileSync(join(root, file))
  assert.equal(buf.toString('ascii', 0, 4), 'glTF', file)
  assert.equal(buf.readUInt32LE(4), 2, file)
  assert.equal(buf.readUInt32LE(8), buf.length, 'Truncated ' + file)
  const gltf = JSON.parse(buf.toString('utf8', 20, 20 + buf.readUInt32LE(12)))
  assert.ok(gltf.meshes?.length && gltf.scenes?.length, 'Missing geometry: ' + file)
  for (const part of [...gltf.buffers, ...(gltf.images ?? [])])
    if (part.uri && !part.uri.startsWith('data:')) required(part.uri)
}
for (const name of ['a525.glb','vcarb01.glb'])
  assert.ok(!files.includes(name) && !js.includes(name), 'Retired model: ' + name)
for (const name of ['@fontsource/rajdhani','@fontsource/orbitron','Meshoptimizer','Rapier 3D','@supabase/supabase-js'])
  assert.ok(html.includes(name), 'Missing attribution: ' + name)
assert.ok(!files.some(f => /(^|\/)\.env|\.(blend\d*|map|pem|key)$/i.test(f)), 'Unexpected development file')
const mb = bytes => (bytes / 1e6).toFixed(2) + ' MB'
const total = files.reduce((n,f) => n + size(f), 0)
console.log('Web package:', files.length, 'files,', mb(total))
console.log('11 cars:', mb(models.reduce((n,id) => n + size(id + '.glb'), 0)))
console.log('Largest file:', files.sort((a,b) => size(b) - size(a))[0])
assert.ok(total <= 310e6, 'Beta package exceeds 310 MB. Review new payloads.')
console.log('Runtime checks passed. Distribution permissions still need a separate review.')
