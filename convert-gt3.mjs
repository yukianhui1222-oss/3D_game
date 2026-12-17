// One-time conversion of this specific triangulated, Z-up Porsche OBJ export.
// Usage: node convert-gt3.mjs /path/to/Blender_Ready
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { Document, NodeIO } from '@gltf-transform/core'
import { EXTMeshoptCompression, KHRMeshQuantization } from '@gltf-transform/extensions'
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer'

const source = process.argv[2]
if (!source) throw Error('Pass the folder containing Porsche_911_GT3_RS.obj and textures/')
const doc = new Document(),
  scene = doc.createScene('Porsche 911 GT3 RS'),
  buffer = doc.createBuffer()
doc.createExtension(EXTMeshoptCompression).setRequired(true)
doc.createExtension(KHRMeshQuantization).setRequired(true)
await Promise.all([MeshoptEncoder.ready, MeshoptSimplifier.ready])
const textures = new Map()
function texture(name) {
  if (!textures.has(name)) {
    const file = name.startsWith('Global') ? name : 'Porsche_911GT3RS992_2023_' + name
    const data = readFileSync(join(source, 'textures', file + '.png'))
    textures.set(name, doc.createTexture(name).setImage(data).setMimeType('image/png'))
  }
  return textures.get(name)
}
function material(name, hex, metal, rough, map) {
  const m = doc.createMaterial(name).setMetallicFactor(metal).setRoughnessFactor(rough)
  const rgb = [16, 8, 0].map((n) => (((hex >> n) & 255) / 255) ** 2.2)
  m.setBaseColorFactor([...rgb, 1])
  if (map) m.setBaseColorTexture(texture(map))
  return m
}
const paint = material('Paint', 0xe4edff, 0.29, 0.22)
const trim = material('Trim', 0x262733, 0.19, 0.52)
const badge = material('Badge', 0xffffff, 0.2, 0.36, 'BadgeA_DiffuseAOSO')
const carbon = material('Carbon', 0x343540, 0.34, 0.36)
const detailed = material('Details', 0xffffff, 0.25, 0.4, 'Global_Texture_Coloured_Diffuse')
const glass = material('Glass', 0x23304a, 0.44, 0.14)
const lens = material('Lens', 0xaaccff, 0.15, 0.16)
  .setAlphaMode('BLEND')
  .setBaseColorFactor([0.4, 0.6, 1, 0.17])
const light = material('Light', 0xffffff, 0.15, 0.22, 'LightA_Diffuse')
light.setEmissiveTexture(texture('LightA_Emissive')).setEmissiveFactor([1, 1, 1])
const rear = material('Rear', 0xff1649, 0.11, 0.25).setEmissiveFactor([1, 0.008, 0.045])
const plate = material('Plate', 0xffffff, 0, 0.46, 'ManufacturerPlateB_Diffuse')
const wheel = material('Tyre', 0xffffff, 0.11, 0.66, 'Wheel1G_DiffuseAOSO')
const rim = material('Forged', 0xc8b394, 0.6, 0.29)
const caliper = material('Caliper', 0xffb00c, 0.16, 0.27)
const text = material('Script', 0xffffff, 0.2, 0.4, 'TexturedA_Diffuse')
const parts = new Map()
const groups = readFileSync(join(source, 'Porsche_911_GT3_RS.obj'), 'utf8')
  .replaceAll('\r', '')
  .split('\no ')
  .slice(1)
if (groups.length !== 25) throw Error('Unexpected source meshes')
let vertices = 0,
  uvs = 0
for (const [id, group] of groups.entries()) {
  const v = [],
    n = [],
    uv = []
  for (const line of group.split('\n')) {
    if (line.startsWith('v ')) v.push(line.slice(2).split(' ').map(Number))
    if (line.startsWith('vt ')) uv.push(line.slice(3).split(' ').map(Number))
    if (line.startsWith('vn ')) n.push(line.slice(3).split(' ').map(Number))
    if (!line.startsWith('f ') || id === 22) continue // Cabin is occluded by smoked glass.
    const f = line
      .slice(2)
      .trim()
      .split(/ +/)
      .map((t) => t.split('/').map(Number))
    if (f.length !== 3) throw Error('Expected triangulated faces')
    const [X, Y, Z] = v[f[0][0] - vertices - 1]
    const [u, t] = uv[f[0][1] - uvs - 1] ?? [0, 0]
    let name = 'Chassis',
      pivot = [0, 0, 0],
      m = trim
    if (id <= 1) m = badge
    if (id === 3 || id === 13) m = carbon
    if (id === 14) m = detailed
    if (id === 15) m = text
    if (id === 16) m = light
    if (id === 17) m = plate
    if (id === 18) m = X > 1.4 || X < -1.7 || Z < 0.75 ? lens : glass
    if (id === 19) m = rear
    if (id === 20) m = paint
    if (id === 21) m = trim
    if (id === 23 || id === 24) {
      const front = X > 0,
        right = Y < 0
      name = (front ? 'F' : 'R') + (right ? 'R' : 'L') + (id === 23 ? 'Wheel' : 'Brake')
      pivot = [
        (right ? 1 : -1) * (front ? 0.804 : 0.787),
        front ? 0.352 : 0.371,
        front ? -1.24174 : right ? 1.21007 : 1.21126,
      ]
      m = id === 24 ? caliper : u > 0.96 && t > 0.55 && t < 0.64 ? rim : wheel
    }
    const key = name + '.' + m.getName()
    if (!parts.has(key)) parts.set(key, { name, pivot, m, unique: new Map(), rows: [], indices: [] })
    const part = parts.get(key)
    for (const [vi, ti, ni] of f) {
      const [x, y, z] = v[vi - vertices - 1],
        [a, b, c] = n[ni - vertices - 1]
      const [s, r] = m.getBaseColorTexture() ? uv[ti - uvs - 1] : [0, 0]
      // Convert to Three's -Z forward, +Y up. Quantize before welding.
      const row = [-y - pivot[0], z - pivot[1], -x - pivot[2], -b, c, -a, s, 1 - r].map((num, i) => {
        const scale = i < 3 ? 16384 : i < 6 ? 127 : 8192
        return Math.round(num * scale) / scale
      })
      const hash = row.join(',')
      if (!part.unique.has(hash)) {
        part.unique.set(hash, part.rows.length)
        part.rows.push(row)
      }
      part.indices.push(part.unique.get(hash))
    }
  }
  vertices += v.length
  uvs += uv.length
}
function attr(type, array) {
  return doc.createAccessor().setType(type).setArray(array).setBuffer(buffer)
}
const nodes = new Map()
let triangles = 0
for (const { name, pivot, m, rows, indices } of parts.values()) {
  if (!nodes.has(name)) {
    const node = doc.createNode(name).setTranslation(pivot).setMesh(doc.createMesh(name))
    nodes.set(name, node)
    scene.addChild(node)
  }
  let idx = new Uint32Array(indices)
  if (idx.length > 3000) {
    const ratio = m === paint ? 0.75 : m === light ? 0.34 : 0.52
    const pos = new Float32Array(rows.flatMap((r) => r.slice(0, 3)))
    ;[idx] = MeshoptSimplifier.simplify(idx, pos, 3, Math.floor((idx.length * ratio) / 3) * 3, 0.0017)
  }
  const [remap, count] = MeshoptEncoder.reorderMesh(idx, true, true)
  const sorted = Array(count)
  rows.forEach((r, i) => {
    if (remap[i] < count) sorted[remap[i]] = r
  })
  const prim = doc
    .createPrimitive()
    .setMaterial(m)
    .setAttribute('POSITION', attr('VEC3', new Float32Array(sorted.flatMap((r) => r.slice(0, 3)))))
    .setAttribute(
      'NORMAL',
      attr(
        'VEC3',
        new Int8Array(sorted.flatMap((r) => r.slice(3, 6).map((k) => Math.round(k * 127)))),
      ).setNormalized(true),
    )
    .setIndices(attr('SCALAR', count < 65536 ? new Uint16Array(idx) : idx))
  if (m.getBaseColorTexture())
    prim.setAttribute('TEXCOORD_0', attr('VEC2', new Float32Array(sorted.flatMap((r) => r.slice(6)))))
  nodes.get(name).getMesh().addPrimitive(prim)
  triangles += idx.length / 3
}
console.log(triangles, 'triangles,', nodes.size, 'nodes,', textures.size, 'embedded textures')
const io = new NodeIO()
  .registerExtensions([EXTMeshoptCompression, KHRMeshQuantization])
  .registerDependencies({ 'meshopt.encoder': MeshoptEncoder })
await io.write('gt3rs.glb', doc)
