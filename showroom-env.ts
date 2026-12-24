import * as THREE from 'three'

function makeLedRibbonTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 2048
  canvas.height = 192
  const ctx = canvas.getContext('2d')!

  ctx.fillStyle = '#070a12'
  ctx.fillRect(0, 0, canvas.width, canvas.height)

  // Subtle scanlines
  ctx.fillStyle = 'rgba(255,255,255,0.03)'
  for (let y = 0; y < canvas.height; y += 6) {
    ctx.fillRect(0, y, canvas.width, 2)
  }

  // Top & bottom neon accent rails
  const grad = ctx.createLinearGradient(0, 0, canvas.width, 0)
  grad.addColorStop(0, '#e10600')
  grad.addColorStop(0.5, '#00e5ff')
  grad.addColorStop(1, '#e10600')
  ctx.fillStyle = grad
  ctx.fillRect(0, 8, canvas.width, 6)
  ctx.fillRect(0, canvas.height - 14, canvas.width, 6)

  // Broadcast text
  ctx.font = '900 54px Orbitron, Arial, sans-serif'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = '#ffffff'
  ctx.fillText('2026 FORMULA 1', 70, 98)

  ctx.fillStyle = '#e10600'
  ctx.fillText('///', 690, 98)

  ctx.fillStyle = '#00e5ff'
  ctx.fillText('NEON RUSH', 840, 98)

  ctx.fillStyle = '#e10600'
  ctx.fillText('///', 1290, 98)

  ctx.font = '700 40px Rajdhani, Arial, sans-serif'
  ctx.fillStyle = '#cbd5e1'
  ctx.fillText('PADDOCK SHOWROOM', 1430, 98)

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.wrapS = THREE.RepeatWrapping
  tex.repeat.set(-4, 1)
  tex.offset.set(1, 0)
  return tex
}

function buildTyreRack(
  steelMat: THREE.Material,
  rubberMat: THREE.Material,
  compoundColor: number,
): THREE.Group {
  const g = new THREE.Group()
  const postGeo = new THREE.BoxGeometry(0.08, 1.55, 0.08)
  const railGeo = new THREE.BoxGeometry(2.1, 0.07, 0.07)
  for (const x of [-1.02, 1.02]) {
    for (const z of [-0.32, 0.32]) {
      const post = new THREE.Mesh(postGeo, steelMat)
      post.position.set(x, 0.775, z)
      g.add(post)
    }
  }
  for (const y of [0.35, 1.15]) {
    for (const z of [-0.26, 0.26]) {
      const rail = new THREE.Mesh(railGeo, steelMat)
      rail.position.set(0, y, z)
      g.add(rail)
    }
  }

  const tyreGeo = new THREE.CylinderGeometry(0.34, 0.34, 0.32, 20)
  tyreGeo.rotateZ(Math.PI / 2)
  const bandGeo = new THREE.TorusGeometry(0.24, 0.022, 8, 20)
  bandGeo.rotateY(Math.PI / 2)
  const bandMat = new THREE.MeshBasicMaterial({ color: compoundColor })

  for (const y of [0.68, 1.48]) {
    for (let i = 0; i < 4; i++) {
      const x = -0.68 + i * 0.45
      const tyre = new THREE.Mesh(tyreGeo, rubberMat)
      tyre.position.set(x, y, 0)
      g.add(tyre)

      const band = new THREE.Mesh(bandGeo, bandMat)
      band.position.set(x + 0.165, y, 0)
      g.add(band)
    }
  }
  return g
}

function buildToolCabinet(
  redMat: THREE.Material,
  darkMat: THREE.Material,
  chromeMat: THREE.Material,
): THREE.Group {
  const g = new THREE.Group()
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.35, 1.05, 0.68), redMat)
  body.position.y = 0.62
  g.add(body)

  const top = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.06, 0.72), darkMat)
  top.position.y = 1.17
  g.add(top)

  const handleGeo = new THREE.BoxGeometry(0.95, 0.04, 0.04)
  for (let i = 0; i < 4; i++) {
    const h = new THREE.Mesh(handleGeo, chromeMat)
    h.position.set(0, 0.32 + i * 0.21, 0.36)
    g.add(h)
  }

  const wheelGeo = new THREE.CylinderGeometry(0.08, 0.08, 0.06, 12)
  wheelGeo.rotateZ(Math.PI / 2)
  for (const x of [-0.55, 0.55]) {
    for (const z of [-0.24, 0.24]) {
      const w = new THREE.Mesh(wheelGeo, darkMat)
      w.position.set(x, 0.08, z)
      g.add(w)
    }
  }
  return g
}

function buildWingStand(
  darkMat: THREE.Material,
  carbonMat: THREE.Material,
  accentColor: number,
): THREE.Group {
  const g = new THREE.Group()
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.08, 0.7), darkMat)
  base.position.y = 0.04
  g.add(base)

  const uprightGeo = new THREE.BoxGeometry(0.08, 1.45, 0.08)
  for (const x of [-0.62, 0.62]) {
    const u = new THREE.Mesh(uprightGeo, darkMat)
    u.position.set(x, 0.76, 0)
    g.add(u)
  }

  const accentMat = new THREE.MeshBasicMaterial({ color: accentColor })
  const wingGeo = new THREE.BoxGeometry(1.85, 0.28, 0.08)
  const endplateGeo = new THREE.BoxGeometry(0.06, 0.34, 0.22)
  for (const y of [0.65, 1.25]) {
    const wing = new THREE.Mesh(wingGeo, carbonMat)
    wing.position.set(0, y, 0.06)
    wing.rotation.x = -0.22
    g.add(wing)

    for (const side of [-0.94, 0.94]) {
      const ep = new THREE.Mesh(endplateGeo, accentMat)
      ep.position.set(side, y, 0.06)
      g.add(ep)
    }
  }
  return g
}

function buildCoolingUnit(darkMat: THREE.Material, accentMat: THREE.Material): THREE.Group {
  const g = new THREE.Group()
  const housing = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.85, 18), darkMat)
  housing.position.y = 0.425
  g.add(housing)

  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.025, 8, 20), accentMat)
  ring.rotation.x = Math.PI / 2
  ring.position.y = 0.82
  g.add(ring)

  const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, 0.32, 16), darkMat)
  nozzle.rotation.x = Math.PI / 2.6
  nozzle.position.set(0, 0.78, 0.24)
  g.add(nozzle)
  return g
}

export function buildShowroomEnvironment(grp: THREE.Group, count: number, teamHexes: number[]) {
  // Extended dark outer paddock floor apron (r = 20..28)
  const outerApron = new THREE.Mesh(
    new THREE.RingGeometry(19.9, 28.2, 96),
    new THREE.MeshStandardMaterial({ color: 0x070a11, roughness: 0.55, metalness: 0.35 }),
  )
  outerApron.rotation.x = -Math.PI / 2
  outerApron.position.y = 0.005
  grp.add(outerApron)

  // Subtle perimeter cyan guide line at r = 20.1
  const perimeterRing = new THREE.Mesh(
    new THREE.RingGeometry(20.05, 20.18, 96),
    new THREE.MeshBasicMaterial({ color: 0x00e5ff, transparent: true, opacity: 0.42, side: THREE.DoubleSide }),
  )
  perimeterRing.rotation.x = -Math.PI / 2
  perimeterRing.position.y = 0.015
  grp.add(perimeterRing)

  // 1. Curved 360° F1 LED Ribbon Backdrop (2026 FORMULA 1 /// NEON RUSH)
  const ledTex = makeLedRibbonTexture()
  const ledBanner = new THREE.Mesh(
    new THREE.CylinderGeometry(26.4, 26.4, 1.85, 72, 1, true),
    new THREE.MeshBasicMaterial({ map: ledTex, side: THREE.BackSide }),
  )
  ledBanner.position.y = 9.1
  grp.add(ledBanner)

  // Overhead circular lighting truss rings (r = 14.2 and r = 22.8, y = 10.7)
  const trussMat = new THREE.MeshStandardMaterial({ color: 0x1b2232, roughness: 0.4, metalness: 0.8 })
  for (const r of [14.2, 22.8]) {
    const trussRing = new THREE.Mesh(new THREE.TorusGeometry(r, 0.16, 8, 72), trussMat)
    trussRing.rotation.x = Math.PI / 2
    trussRing.position.y = 10.7
    grp.add(trussRing)
  }

  const steelMat = new THREE.MeshStandardMaterial({ color: 0x262f42, roughness: 0.38, metalness: 0.82 })
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x111622, roughness: 0.45, metalness: 0.65 })
  const carbonMat = new THREE.MeshStandardMaterial({ color: 0x181d26, roughness: 0.32, metalness: 0.55 })
  const rubberMat = new THREE.MeshStandardMaterial({ color: 0x14161b, roughness: 0.78, metalness: 0.08 })
  const redMat = new THREE.MeshStandardMaterial({ color: 0xc81010, roughness: 0.34, metalness: 0.48 })
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.2, metalness: 0.92 })
  const cyanStripMat = new THREE.MeshBasicMaterial({ color: 0x00e5ff })
  const redStripMat = new THREE.MeshBasicMaterial({ color: 0xe10600 })

  const pillarGeo = new THREE.BoxGeometry(0.45, 10.8, 0.55)
  const ledStripGeo = new THREE.BoxGeometry(0.08, 8.8, 0.08)
  const beamGeo = new THREE.BoxGeometry(0.18, 0.22, 8.8)
  const coneGeo = new THREE.ConeGeometry(2.6, 8.2, 16, 1, true)
  const coneMat = new THREE.MeshBasicMaterial({
    color: 0xdbeafe,
    transparent: true,
    opacity: 0.038,
    depthWrite: false,
    side: THREE.DoubleSide,
  })
  const bayTickGeo = new THREE.PlaneGeometry(0.12, 3.2)
  const compoundColors = [0xff2a2a, 0xffd000, 0xf8fafc, 0x00b7ff]

  for (let k = 0; k < count; k++) {
    const theta = (k / count) * Math.PI * 2
    const gapTheta = ((k + 0.5) / count) * Math.PI * 2
    const teamHex = teamHexes[k] ?? 0xe10600

    // Paddock bay vertical pillar + LED light strip between bays
    const px = Math.sin(gapTheta) * 25.0
    const pz = Math.cos(gapTheta) * 25.0
    const pillar = new THREE.Mesh(pillarGeo, steelMat)
    pillar.position.set(px, 5.4, pz)
    pillar.rotation.y = gapTheta
    grp.add(pillar)

    const strip = new THREE.Mesh(ledStripGeo, k % 2 === 0 ? cyanStripMat : redStripMat)
    strip.position.set(Math.sin(gapTheta) * 24.68, 4.6, Math.cos(gapTheta) * 24.68)
    strip.rotation.y = gapTheta
    grp.add(strip)

    // Team-colored garage header bar above each car bay
    const bar = new THREE.Mesh(
      new THREE.BoxGeometry(7.2, 0.14, 0.2),
      new THREE.MeshBasicMaterial({ color: teamHex }),
    )
    bar.position.set(Math.sin(theta) * 25.4, 7.6, Math.cos(theta) * 25.4)
    bar.rotation.y = theta
    grp.add(bar)

    // Radial overhead truss beam + soft spotlight cone
    const beam = new THREE.Mesh(beamGeo, trussMat)
    beam.position.set(Math.sin(theta) * 18.5, 10.7, Math.cos(theta) * 18.5)
    beam.rotation.y = theta
    grp.add(beam)

    const cone = new THREE.Mesh(coneGeo, coneMat)
    cone.position.set(Math.sin(theta) * 15.6, 6.4, Math.cos(theta) * 15.6)
    grp.add(cone)

    // Subtle floor bay guide tick outside outer ring
    const tick = new THREE.Mesh(bayTickGeo, k % 2 === 0 ? cyanStripMat : redStripMat)
    tick.rotation.x = -Math.PI / 2
    tick.rotation.z = -theta
    tick.position.set(Math.sin(theta) * 21.8, 0.015, Math.cos(theta) * 21.8)
    grp.add(tick)

    // 2. Pit Garage Props in outer bay gaps (r = 21.5..22.8, clear of camera orbit)
    const propR = 22.0
    const propX = Math.sin(gapTheta) * propR
    const propZ = Math.cos(gapTheta) * propR
    let prop: THREE.Group
    if (k % 3 === 0) {
      prop = buildTyreRack(steelMat, rubberMat, compoundColors[k % compoundColors.length])
    } else if (k % 3 === 1) {
      prop = buildToolCabinet(redMat, darkMat, chromeMat)
      const cooler = buildCoolingUnit(darkMat, cyanStripMat)
      cooler.position.set(1.15, 0, 0.1)
      prop.add(cooler)
    } else {
      prop = buildWingStand(darkMat, carbonMat, teamHex)
    }
    prop.position.set(propX, 0.01, propZ)
    prop.rotation.y = gapTheta + Math.PI
    grp.add(prop)
  }

  return (dt: number) => {
    ledTex.offset.x = (ledTex.offset.x + dt * 0.045) % 1
  }
}
