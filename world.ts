import * as T from 'three'
import { count, length, near, point, samples, yaw } from './race.ts'
import { glow } from './car.ts'

function canvas(w: number, h: number, paint: (c: CanvasRenderingContext2D) => void) {
  const el = document.createElement('canvas')
  el.width = w
  el.height = h
  paint(el.getContext('2d')!)
  const tex = new T.CanvasTexture(el)
  tex.colorSpace = T.SRGBColorSpace
  return tex
}

export function buildWorld(scene: T.Scene) {
  let seed = 713
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const pink = 0xff227e,
    aqua = 0x39fbff
  scene.fog = new T.FogExp2(0x392765, 0.0046)
  scene.background = new T.Color(0x211942)
  const track = new T.Group(),
    city = new T.Group()
  scene.add(track, city)
  const buildings: { x: number; z: number; w: number; d: number }[] = []
  const sky = new T.Mesh(
    new T.SphereGeometry(720, 48, 32),
    new T.ShaderMaterial({
      uniforms: { day: { value: 0 }, night: { value: 0 } },
      side: T.BackSide,
      depthWrite: false,
      vertexShader:
        'varying vec3 v; void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `uniform float day,night;varying vec3 v;void main(){
   vec3 n=normalize(v);float h=max(n.y,0.);
   vec3 col=mix(vec3(.028,.008,.12),vec3(.001,.002,.021),smoothstep(.04,.48,h));
   col+=vec3(.67,.04,.26)*exp(-h*11.);
   float d=distance(n,normalize(vec3(.22,.23,-1.)));
   col+=vec3(.92,.08,.14)*exp(-d*7.);
   if(d<.124 && (n.y>.24 || fract(n.y*68.)>.23))col=mix(vec3(1.,.03,.18),vec3(1.,.7,.25),smoothstep(.1,.36,n.y));
   vec3 moon=vec3(.85,.92,1.)*(1.-smoothstep(.052,.054,d)+.26*exp(-d*9.));
   vec3 dark=mix(vec3(.054,.046,.18),vec3(.002,.004,.027),smoothstep(.0,.42,h));
   col=mix(col,dark+moon,night);
   vec3 morning=mix(vec3(.97,.68,.51),vec3(.055,.33,.91),smoothstep(.0,.56,h));
   col=mix(col,morning+vec3(1.,.9,.75)*(exp(-d*6.)+1.-smoothstep(.075,.077,d)),day);
   gl_FragColor=vec4(col,1.);
   #include <colorspace_fragment>
  }`,
    }),
  )
  sky.renderOrder = -10
  scene.add(sky)
  const ambient = new T.HemisphereLight(0xe7dbff, 0xad55ff, 1.85)
  scene.add(ambient)
  for (const [x, y, z, c, p] of [
    [5, 8, -2, 0x82ceff, 2.45],
    [-6, 4, 4, 0xff3ab3, 2.2],
  ]) {
    const l = new T.DirectionalLight(c, p)
    l.position.set(x, y, z)
    scene.add(l)
  }
  const water = new T.Mesh(new T.PlaneGeometry(2300, 2300), new T.MeshBasicMaterial({ color: 0x120f2c }))
  water.rotation.x = -Math.PI / 2
  water.position.set(240, -0.32, 0)
  scene.add(water)
  const batches = new Map<T.Material, [T.Matrix4, number][]>()
  const plain = new T.MeshBasicMaterial(),
    dummy = new T.Object3D()
  function box(
    p: T.Vector3,
    w: number,
    h: number,
    d: number,
    color: number,
    angle = 0,
    material: T.Material = plain,
  ) {
    dummy.position.copy(p)
    dummy.rotation.y = -angle
    dummy.scale.set(w, h, d)
    dummy.updateMatrix()
    if (!batches.has(material)) batches.set(material, [])
    batches.get(material)!.push([dummy.matrix.clone(), color])
  }
  const facades = [
    ['#181439', '#8ceaff'],
    ['#100d28', '#cc96ff'],
    ['#161838', '#ffb385'],
    ['#13142e', '#6487ff'],
  ].map(([base, light]) => {
    const map = canvas(128, 512, (c) => {
      c.fillStyle = base
      c.fillRect(0, 0, 128, 512)
      for (let j = 0; j < 48; j++)
        for (let i = 0; i < 10; i++) {
          c.globalAlpha = rand() > 0.42 ? rand() * 0.8 + 0.16 : 0.05
          c.fillStyle = light
          c.fillRect(5 + i * 12, 5 + j * 10.5, 8, 5)
        }
    })
    return new T.MeshBasicMaterial({ map })
  })
  function flush(parent: T.Object3D) {
    for (const [m, items] of batches) {
      const mesh = new T.InstancedMesh(new T.BoxGeometry(), m, items.length)
      items.forEach(([matrix, c], i) => {
        mesh.setMatrixAt(i, matrix)
        mesh.setColorAt(i, new T.Color(c))
      })
      parent.add(mesh)
    }
    batches.clear()
  }
  // Add the towers that occupy the circuit only when the streets are open.
  for (const extra of [false, true]) {
    for (let i = -12; i < 28; i++)
      for (let j = -18; j < 18; j++) {
        const x = i * 32 + 16,
          z = j * 32 + 16,
          n = near(x, z)
        const inside =
          Math.abs(n.offset) < 32 ||
          (x > 5 && x < 135 && z < 0 && z > -238) ||
          (z > 0 && z < 124 && x > 72 && x < 355)
        if (inside !== extra) continue
        const h = 12 + rand() ** 2 * 105,
          w = 12 + rand() * 9,
          d = 11 + rand() * 10
        buildings.push({ x, z, w, d })
        const pos = new T.Vector3(x, h / 2, z),
          color = [aqua, pink, 0x9865ff, 0xff9e5a][Math.floor(rand() * 4)]
        box(pos, w, h, d, 0xffffff, 0, facades[Math.floor(rand() * 4)])
        box(new T.Vector3(x, h - 0.6, z), w + 0.2, 0.7, d + 0.2, color)
        if (rand() > 0.58) {
          box(new T.Vector3(x - w / 2, h * 0.56, z + d / 2), 0.38, h * 0.88, 0.38, color)
          box(new T.Vector3(x, h + 3, z), 0.32, 7, 0.32, color)
        }
      }
    flush(extra ? city : scene)
  }
  for (const [x, z, w, d] of [
    [-384, 0, 1, 1152],
    [896, 0, 1, 1152],
    [256, -576, 1280, 1],
    [256, 576, 1280, 1],
  ]) {
    buildings.push({ x, z, w, d })
    box(new T.Vector3(x, 0.6, z), w, 1.2, d, aqua)
  }
  flush(city)
  const grid = canvas(512, 512, (c) => {
    c.fillStyle = '#242440'
    c.fillRect(0, 0, 512, 512)
    c.fillStyle = '#3d3960'
    c.fillRect(83, 83, 346, 346)
    c.strokeStyle = '#9396bd'
    c.lineWidth = 2
    c.strokeRect(76, 76, 360, 360)
    for (let i = 0; i < 4; i++) {
      c.fillStyle = '#e8d3a2'
      for (let k = 94; k < 420; k += 58) c.fillRect(k, 0, 28, 1.5)
      const light = c.createLinearGradient(0, 10, 0, 88)
      light.addColorStop(0, 'transparent')
      light.addColorStop(1, i % 2 ? '#1fb5fe45' : '#ff12814a')
      c.fillStyle = light
      c.fillRect(83, 0, 346, 88)
      c.translate(512, 0)
      c.rotate(Math.PI / 2)
    }
  })
  grid.wrapS = grid.wrapT = T.RepeatWrapping
  grid.repeat.set(64, 64)
  grid.anisotropy = 4
  const streets = new T.Mesh(new T.PlaneGeometry(2048, 2048), new T.MeshBasicMaterial({ map: grid }))
  streets.rotation.x = -Math.PI / 2
  city.add(streets)
  city.visible = false
  const roadMap = canvas(1024, 1024, (c) => {
    c.fillStyle = '#25233d'
    c.fillRect(0, 0, 1024, 1024)
    for (let i = 0; i < 55000; i++) {
      c.globalAlpha = rand() * 0.28
      c.fillStyle = rand() > 0.5 ? '#010017' : '#6d7497'
      c.fillRect(rand() * 1024, rand() * 1024, rand() * 3, rand() * 4)
    }
    for (let i = 0; i < 1200; i++) {
      const left = rand() > 0.5
      c.fillStyle = left ? '#18d9ff' : '#ff3881'
      c.globalAlpha = rand() * 0.12
      c.fillRect(
        left ? rand() ** 2 * 410 : 1024 - rand() ** 2 * 410,
        rand() * 1024,
        rand() * 4,
        rand() * 200,
      )
    }
  })
  roadMap.wrapT = T.RepeatWrapping
  roadMap.anisotropy = 4
  function ribbon(
    from: number,
    to: number,
    h: number,
    color: number,
    map: T.Texture | null = null,
    transparent = false,
  ) {
    const pos: number[] = [],
      uv: number[] = [],
      idx: number[] = []
    for (let i = 0; i <= count; i++) {
      const p = samples[i % count],
        a = samples[(i + 1) % count],
        b = samples[(i + count - 1) % count]
      const t = a.clone().sub(b).normalize()
      for (const k of [from, to]) pos.push(p.x - t.z * k, h, p.z + t.x * k)
      uv.push(0, (i * 78) / count, 1, (i * 78) / count)
      const j = 2 * i
      if (i < count) idx.push(j, j + 1, j + 2, j + 2, j + 1, j + 3)
    }
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    g.setIndex(idx)
    track.add(
      new T.Mesh(
        g,
        new T.MeshBasicMaterial({
          map,
          color,
          side: T.DoubleSide,
          transparent,
          opacity: transparent ? 0.2 : 1,
          depthWrite: !transparent,
        }),
      ),
    )
  }
  ribbon(-13, 13, 0, 0xffffff, roadMap)
  for (const s of [-1, 1]) {
    const color = s === 1 ? pink : aqua
    ribbon(s * 10.65, s * 10.82, 0.01, 0xffeefc)
    ribbon(s * 11, s * 12, 0.012, color, null, true)
    ribbon(s * 11.9, s * 12.8, 0.018, color)
  }
  const signs = ['BAY CITY', 'RUSH //', 'N O V A', 'OVERDRIVE'].map(
    (word, i) =>
      new T.MeshBasicMaterial({
        map: canvas(512, 128, (c) => {
          c.fillStyle = i % 2 ? '#fc297e' : '#13102c'
          c.fillRect(0, 0, 512, 128)
          c.fillStyle = i % 2 ? 'white' : '#5dfff5'
          c.font = 'italic 900 69px Arial'
          c.textAlign = 'center'
          c.fillText(word, 256, 88, 475)
        }),
      }),
  )
  const lamps = [glow('#08cfff', 6, 5), glow('#ff167a', 6, 5)]
  const wallPositions: T.Vector3[] = []
  for (let i = 0; i < count; i++) {
    const d = (i * length) / count,
      ang = yaw(d)
    for (const s of [-1, 1]) {
      const color = s === 1 ? pink : aqua
      const at = (offset: number, h: number) => {
        const p = point(d, s * offset)
        p.y = h
        return p
      }
      if (i % 5 === 0) box(at(3.8, 0.008), 0.105, 0.01, 3.6, 0xb9b7db, ang)
      const p = at(12.45, 0.42)
      wallPositions.push(p)
      box(p, 0.65, 0.84, length / count + 0.28, 0x18132d, ang)
      box(at(12.45, 0.86), 0.73, 0.095, length / count + 0.25, color, ang)
      if (i % 3 === 0) box(at(12.09, 0.45), 0.08, 0.35, 1.4, color, ang)
      if (i % 12 === 0) {
        box(at(12.8, 3.8), 0.24, 8, 0.24, 0x242444, ang)
        box(at(12.61, 5), 0.19, 5.6, 0.2, color, ang)
        box(at(11.55, 7.8), 2.8, 0.22, 0.4, color, ang)
        const bulb = lamps[s === 1 ? 1 : 0].clone()
        bulb.position.copy(at(10.7, 7.74))
        track.add(bulb)
      }
      if (i % 43 === 0) box(at(14, 4.8), 0.4, 3.5, 14, 0xffffff, ang, signs[(i + (s === 1 ? 1 : 0)) % 4])
      if (i % 90 === 0) {
        box(at(11.9, 5), 0.8, 10, 0.8, 0x18152e, ang)
        box(at(11.4, 5), 0.16, 10, 0.7, color, ang)
        if (s === 1) {
          box(at(0, 9), 24, 2.4, 0.62, 0xffffff, ang, signs[i === 0 ? 1 : 0])
          box(at(0, 7.7), 24, 0.18, 0.71, aqua, ang)
        }
      }
    }
  }
  for (let i = 0; i < 40; i++)
    for (let j = 0; j < 3; j++)
      box(
        new T.Vector3((i - 19.5) * 0.55, 0.019, j * 0.55),
        0.55,
        0.015,
        0.55,
        (i + j) % 2 ? 0xeeeaff : 0x10101c,
      )
  flush(track)
  const drops: number[] = []
  for (let i = 0; i < 2000; i++) {
    const x = rand() * 54 - 27,
      y = rand() * 20,
      z = rand() * 54 - 27
    drops.push(x, y, z, x + 0.055, y - 0.5, z)
  }
  const rainGeo = new T.BufferGeometry()
  rainGeo.setAttribute('position', new T.Float32BufferAttribute(drops, 3))
  const rain = new T.LineSegments(
    rainGeo,
    new T.LineBasicMaterial({ color: 0xbfe2ff, transparent: true, opacity: 0.43, depthWrite: false }),
  )
  scene.add(rain)
  // Mirror the neon strips into irregular streaks on the wet road.
  const slick = canvas(512, 512, (c) => {
    for (let i = 0; i < 2700; i++) {
      const left = rand() > 0.5,
        k = rand() ** 2
      c.fillStyle = left ? '#19d7ff' : '#ff2481'
      c.globalAlpha = rand() * 0.13 * (1 - k)
      c.fillRect(left ? k * 250 : 512 - k * 250, rand() * 512, 1 + rand() * 4, 4 + rand() * 130)
    }
  })
  slick.wrapT = T.RepeatWrapping
  ribbon(-12, 12, 0.024, 0xffffff, slick, true)
  const sheen = track.children.at(-1) as T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>
  sheen.material.opacity = 0.76
  const fog = scene.fog
  const dusk = new T.Color(0x392765),
    morning = new T.Color(0xb7ceef),
    night = new T.Color(0x141631)
  function environment(weather: number, t: number, p: T.Vector3) {
    const phase = weather === 4 ? Math.sin((t * Math.PI) / 60) : 0
    const light = weather === 2 ? 1 : Math.max(phase, 0),
      dark = weather === 3 || weather === 1 ? 1 : Math.max(-phase, 0)
    sky.material.uniforms.day.value = light
    sky.material.uniforms.night.value = dark
    ambient.intensity = 1.85 + light * 1.7 - dark * 0.36
    fog.color.copy(dusk).lerp(morning, light).lerp(night, dark)
    fog.density = weather === 1 ? 0.009 : 0.0046
    rain.visible = sheen.visible = weather === 1
    if (rain.visible) {
      rain.position.set(p.x, 0, p.z)
      const attr = rainGeo.getAttribute('position')
      for (let i = 0; i < attr.count; i += 2) {
        const y = (((drops[i * 3 + 1] - t * 24) % 20) + 20) % 20
        attr.setY(i, y)
        attr.setY(i + 1, y - 0.5)
      }
      attr.needsUpdate = true
    }
  }
  return {
    sky,
    wallPositions,
    buildings,
    environment,
    openCity: (open: boolean) => {
      track.visible = !open
      city.visible = open
    },
  }
}
