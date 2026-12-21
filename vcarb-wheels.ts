import * as T from 'three'

// VCARB01 exports only tyre rubber as wheel nodes. The other parts share
// material batches with the chassis. Classify whole connected pieces in
// the export's local units so a wishbone crossing the hub stays intact.
export function rigVcarbWheels(group: T.Group, wheels: T.Object3D[]) {
  const root = group.getObjectByName('VCARB_ROOT')
  if (!root || wheels.length !== 4) return
  const inverse = root.matrixWorld.clone().invert()
  const centers = wheels.map(w => w.getWorldPosition(new T.Vector3()).applyMatrix4(inverse))
  for (const batch of [1, 2, 4, 5, 6]) {
    const mesh = root.getObjectByName('model_' + batch)
    if (!(mesh instanceof T.Mesh)) continue
    const geometry: T.BufferGeometry = mesh.geometry
    const positions = geometry.getAttribute('position')
    const indices = geometry.index!.array
    const parent = Int32Array.from({ length: positions.count }, (_, i) => i)
    function find(i: number) {
      while (parent[i] !== i) i = parent[i] = parent[parent[i]]
      return i
    }
    for (let i = 0; i < indices.length; i += 3) {
      const first = find(indices[i])
      parent[find(indices[i + 1])] = first
      parent[find(indices[i + 2])] = first
    }
    // A component may move only if every vertex belongs to the same axle end.
    // Bins 0–3 spin, 4–5 steer with the upright, 6 stays on the chassis.
    const chassis = 6
    const bins = Array.from({ length: 7 }, () => [] as number[])
    const targets = new Int8Array(positions.count).fill(-1)
    for (let i = 0; i < positions.count; i++) {
      const key = find(i)
      const x = positions.getX(i), y = positions.getY(i), z = positions.getZ(i)
      const rear = y > 0
      const axle = (rear ? 2 : 0) + (x > 0 ? 1 : 0)
      const center = centers[axle]
      const radius = Math.hypot(y - center.y, z - center.z)
      const lateral = Math.abs(x)
      let bin = chassis
      if (rear) {
        if (lateral >= 88 && radius < 43) bin = axle
      } else if (lateral >= 84 && radius < 65) {
        // The inner brake ducts and curved tyre deflectors steer but do not roll.
        bin = lateral >= 99 && radius < 43 ? axle : axle + 4
      }
      targets[key] = Math.max(targets[key], bin)
    }
    for (const index of indices) bins[targets[find(index)]].push(index)
    geometry.setIndex(bins[chassis])
    for (let bin = 0; bin < chassis; bin++) {
      if (!bins[bin].length) continue
      const part = new T.BufferGeometry()
      for (const [name, attr] of Object.entries(geometry.attributes)) part.setAttribute(name, attr)
      part.setIndex(bins[bin])
      // Shared vertex buffers still contain the chassis. Cull only the indexed part.
      const bounds = new T.Box3()
      const point = new T.Vector3()
      for (const i of bins[bin]) bounds.expandByPoint(point.fromBufferAttribute(positions, i))
      part.boundingBox = bounds
      part.boundingSphere = bounds.getBoundingSphere(new T.Sphere())
      const piece = new T.Mesh(part, mesh.material)
      piece.name = (bin < 4 ? 'VCARB_RIM_' : 'VCARB_UPRIGHT_') + bin % 4 + '_' + batch
      root.add(piece)
      const wheel = wheels[bin % 4]
      const pivot = bin < 4 ? wheel : wheel.parent!
      pivot.attach(piece)
    }
  }
}
