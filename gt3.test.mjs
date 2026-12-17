import test from 'node:test'
import assert from 'node:assert/strict'
import { NodeIO } from '@gltf-transform/core'
import { EXTMeshoptCompression, KHRMeshQuantization } from '@gltf-transform/extensions'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'

test('GT3 RS has embedded textures, painted body and independently centred wheel meshes', async () => {
  await MeshoptDecoder.ready
  const io = new NodeIO()
    .registerExtensions([EXTMeshoptCompression, KHRMeshQuantization])
    .registerDependencies({ 'meshopt.decoder': MeshoptDecoder })
  const root = (await io.read('gt3rs.glb')).getRoot()
  const parts = new Map(root.listNodes().map((n) => [n.getName(), n]))
  assert.ok(parts.has('Chassis'))
  for (const name of ['Paint', 'Rear', 'Light', 'Glass'])
    assert.ok(root.listMaterials().some((m) => m.getName() === name))
  assert.equal(root.listTextures().length, 7)
  for (const texture of root.listTextures()) assert.ok(texture.getImage()?.byteLength)
  for (const corner of ['FL', 'FR', 'RL', 'RR']) {
    const node = parts.get(corner + 'Wheel')
    const [x, y, z] = node.getTranslation()
    assert.deepEqual(parts.get(corner + 'Brake').getTranslation(), [x, y, z])
    assert.equal(x < 0, corner[1] === 'L')
    assert.equal(z < 0, corner[0] === 'F')
    let bottom = Infinity
    for (const prim of node.getMesh().listPrimitives()) {
      const position = prim.getAttribute('POSITION')
      const positions = position.getArray()
      for (let i = 1; i < positions.length; i += 3) bottom = Math.min(bottom, y + positions[i])
      assert.ok(Math.max(...prim.getIndices().getArray()) < position.getCount())
    }
    assert.ok(Math.abs(bottom) < 0.005)
  }
})
