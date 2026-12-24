import { buildPitLane } from './pit-scene.ts'
import { pitLayout, opening, station } from './pit-rules.ts'
import * as T from 'three'
import type { Circuit } from './race.ts'
import { scenery } from './scenery.ts'
import { gpLocations, buildGrandPrix } from './gp-venues.ts'
import { asphalt, type Ignition } from './asphalt.ts'
import type { Weather } from './weather.ts'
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

export function buildWorld(scene: T.Scene, course: Circuit) {
  const { count, length, near, point, samples, yaw, id, colors } = course
  const root = new T.Group()
  scene.add(root)
  const pavement = asphalt(root)
  const lane = pitLayout(id)
  const bay = id === 'bay'
  const location = gpLocations[id]
  let seed = 713
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const pink = Number(colors[1].replace('#', '0x')),
    aqua = Number(colors[0].replace('#', '0x'))
  scene.fog = new T.FogExp2(0x392765, 0.0046)
  scene.background = new T.Color(0x211942)
  const track = new T.Group(),
    city = new T.Group()
  root.add(track, city)
  const buildings: { x: number; z: number; w: number; d: number }[] = []
  const sky = new T.Mesh(
    new T.SphereGeometry(720, 48, 32),
    new T.ShaderMaterial({
      defines: bay ? {} : { CIRCUIT: 1 },
      uniforms: {
        day: { value: 0 },
        night: { value: 0 },
        cloud: { value: 0 },
        flash: { value: 0 },
        age: { value: 0 },
        haze: { value: new T.Color() },
      },
      side: T.BackSide,
      depthWrite: false,
      vertexShader:
        'varying vec3 v; void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `uniform float day,night,cloud,flash,age;uniform vec3 haze;varying vec3 v;
    float hash(vec2 p){vec3 a=fract(vec3(p.xyx)*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
    float noise(vec2 p){vec2 a=floor(p),b=fract(p);b=b*b*(3.-2.*b);
      return mix(mix(hash(a),hash(a+vec2(1,0)),b.x),mix(hash(a+vec2(0,1)),hash(a+1.),b.x),b.y);}
    float fbm(vec2 p){
      return .52*noise(p)+.26*noise(p*2.13+1.7)+.14*noise(p*4.41-3.1)+.08*noise(p*8.9+5.2);
    }
    void main(){
   vec3 n=normalize(v);float h=max(n.y,0.);
   vec3 sunDir=normalize(vec3(.22,.23,-1.));
   vec3 moonDir=normalize(vec3(-.38,.36,-1.));
   vec3 col=mix(vec3(.028,.008,.12),vec3(.001,.002,.021),smoothstep(.04,.48,h));
   col+=vec3(.67,.04,.26)*exp(-h*11.);
   float d=distance(n,sunDir);
   col+=vec3(.92,.08,.14)*exp(-d*7.);
   if(d<.124 && (n.y>.24 || fract(n.y*68.)>.23))col=mix(vec3(1.,.03,.18),vec3(1.,.7,.25),smoothstep(.1,.36,n.y));
   vec3 moon=vec3(.85,.92,1.)*(1.-smoothstep(.052,.054,d)+.26*exp(-d*9.));
   vec3 dark=mix(vec3(.054,.046,.18),vec3(.002,.004,.027),smoothstep(.0,.42,h));
   col=mix(col,dark+moon,night);
   vec3 morning=mix(vec3(.97,.68,.51),vec3(.055,.33,.91),smoothstep(.0,.56,h));
   col=mix(col,morning+vec3(1.,.9,.75)*(exp(-d*6.)+1.-smoothstep(.075,.077,d)),day);
   #ifdef CIRCUIT
   sunDir=normalize(vec3(-.36,.24,-1.));
   float sun=distance(n,sunDir);
   float moonD=distance(n,moonDir);
   vec3 duskSky=mix(vec3(1.,.58,.32),vec3(.13,.26,.54),smoothstep(.0,.48,h));
   duskSky+=vec3(1.,.42,.24)*exp(-h*9.)*.38;
   vec3 daySky=mix(vec3(.82,.91,.98),vec3(.11,.41,.84),smoothstep(.0,.72,h));
   vec3 nightSky=mix(vec3(.065,.095,.18),vec3(.005,.011,.036),smoothstep(.0,.48,h));
   col=mix(mix(duskSky,daySky,day),nightSky,night);
   // Crisp sun disc + atmospheric Mie scattering halo for day & dusk
   vec3 sunTint=mix(vec3(1.,.72,.38),vec3(1.,.95,.84),day);
   float halo=.28*exp(-sun*3.2)+.62*exp(-sun*11.);
   float disc=1.-smoothstep(.036,.042,sun);
   col+=sunTint*(1.-night)*(halo+disc*1.25);
   // Soft glowing moon with subtle craters at night
   float crater=noise(n.xy*42.)*.18;
   float mDisc=(1.-smoothstep(.032,.036,moonD))*(.92-crater);
   col+=vec3(.84,.92,1.)*night*(mDisc+.28*exp(-moonD*7.5));
   #endif
   // Twinkling stars at night when sky is clear
   if(night>.05 && h>.04){
     vec2 sp=n.xz/(.18+h)*38.;
     float st=hash(floor(sp));
     float tw=.7+.3*sin(age*2.2+st*90.);
     float star=smoothstep(.9935,1.,st)*tw*smoothstep(.04,.22,h)*(1.-cloud*.92);
     col+=vec3(.88,.93,1.)*star*night*1.15;
   }
   // Layered drifting cumulus clouds visible in ALL weather conditions
   if(h>.01){
     float drift=age*.012;
     vec2 uv1=n.xz*2.1/(.24+h)+vec2(drift*1.4,drift*.35);
     vec2 uv2=n.xz*3.8/(.32+h)+vec2(drift*.8,-drift*.22);
     float c1=fbm(uv1);
     float c2=fbm(uv2);
     float density=mix(.46,.32,cloud);
     float fluff=smoothstep(density,density+.34,.72*c1+.28*c2);
     float rim=smoothstep(.45,.95,dot(n,sunDir)*.5+.5)*(1.-night);
     float horizonFade=smoothstep(.01,.16,h);
     vec3 cDayLit=vec3(.99,.98,.96);
     vec3 cDayShade=vec3(.56,.66,.82);
     vec3 cDuskLit=vec3(1.,.74,.48);
     vec3 cDuskShade=vec3(.34,.25,.42);
     vec3 cNightLit=vec3(.24,.31,.46);
     vec3 cNightShade=vec3(.06,.08,.15);
     float lit=clamp(.25+c2*.85+rim*.35,0.,1.);
     vec3 cCol=mix(mix(mix(cDuskShade,cDuskLit,lit),mix(cDayShade,cDayLit,lit),day),mix(cNightShade,cNightLit,lit),night);
     col=mix(col,cCol,fluff*horizonFade*(.52+.38*(1.-cloud)));
   }
   if(cloud>.001){
     vec2 uv=n.xz*2.4/(.23+h)+vec2(.06,.011)*age;
     float clouds=fbm(uv);
     vec3 stormLit=mix(haze,vec3(.13,.18,.28)*(1.-night*.72)*(.34+clouds*1.32),smoothstep(0.,.35,h));
     col=mix(col,stormLit,cloud*.88)+flash*vec3(.45,.56,.82)*(clouds+.15);
   }
   gl_FragColor=vec4(col,1.);
   #include <colorspace_fragment>
  }`,
    }),
  )
  sky.renderOrder = -10
  root.add(sky)
  const ambient = new T.HemisphereLight(bay ? 0xe7dbff : 0xe6f0ff, bay ? 0xad55ff : 0xb8a89d, 1.85)
  root.add(ambient)
  for (const [x, y, z, c, p] of [
    [5, 8, -2, bay ? 0x82ceff : 0xffebd2, 2.45],
    [-6, 4, 4, bay ? 0xff3ab3 : 0xb8d7ff, bay ? 2.2 : 1.45],
  ]) {
    const l = new T.DirectionalLight(c, p)
    l.position.set(x, y, z)
    root.add(l)
  }
  if (bay) {
    const water = new T.Mesh(
      new T.PlaneGeometry(7200, 7200),
      new T.MeshBasicMaterial({ color: 0x120f2c }),
    )
    water.rotation.x = -Math.PI / 2
    water.position.set(240, -0.32, 0)
    root.add(water)
  }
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
    pitch = 0,
  ) {
    dummy.position.copy(p)
    dummy.rotation.set(pitch, -angle, 0, 'YXZ')
    dummy.scale.set(w, h, d)
    dummy.updateMatrix()
    if (!batches.has(material)) batches.set(material, [])
    batches.get(material)!.push([dummy.matrix.clone(), color])
  }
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
  let signals: ((clock: number) => void) | undefined
  if (bay) {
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
      flush(extra ? city : root)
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
    pavement.attach(streets)
    city.add(streets)
    city.visible = false
  } else if (location) {
    signals = buildGrandPrix(course, track, box, rand, canvas).signals
  } else {
    signals = scenery(course, track, box, rand, canvas)
  }
  const roadMap = canvas(1024, 1024, (c) => {
    c.fillStyle = bay ? '#25233d' : '#515359'
    c.fillRect(0, 0, 1024, 1024)
    for (let i = 0; i < 55000; i++) {
      c.globalAlpha = rand() * 0.28
      c.fillStyle = rand() > 0.5 ? '#010017' : '#6d7497'
      c.fillRect(rand() * 1024, rand() * 1024, rand() * 3, rand() * 4)
    }
    for (let i = 0; i < 1200; i++) {
      const left = rand() > 0.5
      c.fillStyle = bay ? (left ? colors[0] : colors[1]) : '#14161a'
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
    cornerOnly = false,
  ) {
    const pos: number[] = [],
      uv: number[] = [],
      idx: number[] = []
    for (let i = 0; i <= count; i++) {
      const p = samples[i % count],
        a = samples[(i + 1) % count],
        b = samples[(i + count - 1) % count]
      const t = a.clone().sub(b).setY(0).normalize()
      for (const k of [from, to]) pos.push(p.x - t.z * k, p.y + h, p.z + t.x * k)
      uv.push(0, (i * Math.round(length / 23)) / count, 1, (i * Math.round(length / 23)) / count)
      const j = 2 * i
      if (cornerOnly) {
        const d = (i * length) / count
        // Painted kerbs flank the corners, leaving the pit straight clear.
        if (Math.abs(course.delta(d, 0)) < 155 || Math.abs(Math.sin(yaw(d + 48) - yaw(d - 48))) < 0.14)
          continue
      }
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
  pavement.attach(track.children.at(-1) as T.Mesh)
  const kerb = bay
    ? null
    : canvas(16, 256, (c) => {
        c.fillStyle = location?.kerb ?? (id === 'silverstone' ? '#171a20' : '#cd3030')
        c.fillRect(0, 0, 16, 256)
        c.fillStyle = location?.stripe ?? (id === 'spa' ? '#ffce39' : '#f4f3ff')
        for (let i = 0; i < 4; i++) c.fillRect(0, i * 64, 16, 32)
      })
  if (kerb) {
    kerb.wrapT = T.RepeatWrapping
    kerb.anisotropy = 4
  }
  for (const s of [-1, 1]) {
    const color = s === 1 ? pink : aqua
    if (kerb) {
      ribbon(s * 9.18, s * 9.42, 0.013, 0xfcfcfd)
      ribbon(s * 9.45, s * 10.62, 0.014, 0xffffff, kerb, false, true)
      ribbon(
        s * 9.42,
        s * 12.7,
        0.012,
        location?.apron ?? (id === 'bahrain' ? 0xd8b783 : id === 'silverstone' ? 0x35775f : 0x50814c),
      )
      ribbon(s * 12.72, s * 17.4, -0.06, location?.verge ?? (id === 'bahrain' ? 0xe2ba87 : 0x758d52))
      continue
    }
    ribbon(s * 10.65, s * 10.82, 0.01, 0xffeefc)
    ribbon(s * 11, s * 12, 0.012, color, null, true)
    ribbon(s * 11.9, s * 12.8, 0.018, color)
  }
  // Share the endpoints of adjacent panels to prevent flicker between alternating colours.
  if (!bay) {
    const positions: number[] = [],
      tints: number[] = []
    function panel(a: T.Vector3, b: T.Vector3, c: T.Vector3, d: T.Vector3, tint: number) {
      const col = new T.Color(tint)
      for (const v of [a, b, c, a, c, d]) {
        positions.push(v.x, v.y, v.z)
        tints.push(col.r, col.g, col.b)
      }
    }
    for (const s of [-1, 1]) {
      const sections = samples.map((p, i) => {
        const ang = yaw((i * length) / count)
        const v = (offset: number, h: number) =>
          new T.Vector3(p.x + s * Math.cos(ang) * offset, p.y + h, p.z + s * Math.sin(ang) * offset)
        return [v(12.125, -0.08), v(12.125, 0.86), v(12.775, 0.86), v(12.775, -0.08)]
      })
      for (let i = 0; i < count; i++) {
        const a = sections[i],
          b = sections[(i + 1) % count],
          d = (i * length) / count
        if (s === lane.side && opening(station(d, length),lane)) continue
        let wall = 0xb0b6b8
        if (Math.abs(course.delta(d, 0)) < 180) wall = 0xd5d4cb
        else if (location) wall = location.wall[Math.floor(d / 12) % location.wall.length]
        else if (id === 'spa') wall = Math.floor(d / 6) % 2 ? 0xd73128 : 0xf5ca28
        else if (id === 'silverstone') wall = Math.floor(d / 12) % 2 ? 0x202632 : 0xe4e6eb
        panel(a[0], a[1], b[1], b[0], wall)
        panel(a[1], a[2], b[2], b[1], 0xe4e5dc)
        panel(a[2], a[3], b[3], b[2], wall)
      }
    }
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(tints, 3))
    track.add(new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide })))
  }
  const signs = [
    course.name.toUpperCase(),
    bay ? 'RUSH //' : course.style.toUpperCase(),
    course.style.toUpperCase(),
    bay ? 'OVERDRIVE' : course.name.toUpperCase(),
  ].map(
    (word, i) =>
      new T.MeshBasicMaterial({
        map: canvas(512, 128, (c) => {
          c.fillStyle = bay ? (i % 2 ? colors[1] : '#13102c') : i % 2 ? (location?.sign ?? '#a92631') : '#1c3448'
          c.fillRect(0, 0, 512, 128)
          c.fillStyle = bay ? (i % 2 ? '#13102c' : colors[0]) : '#ffffff'
          c.font = 'italic 900 69px Arial'
          c.textAlign = 'center'
          c.fillText(word, 256, 88, 475)
        }),
      }),
  )
  const markers = new Map(
    [50, 100, 150]
      .filter((n) => Array.from(course.boards.values()).includes(n))
      .map((n) => [
        n,
        new T.MeshBasicMaterial({
          map: canvas(256, 160, (c) => {
            c.fillStyle = '#151526'
            c.fillRect(0, 0, 256, 160)
            c.fillStyle = n === 50 ? '#ffcc35' : '#ffffff'
            c.fillRect(6, 6, 244, 148)
            c.fillStyle = '#101123'
            c.font = '900 114px Arial'
            c.textAlign = 'center'
            c.fillText(String(n), 128, 121, 235)
          }),
        }),
      ]),
  )
  const lamps = bay ? [glow(colors[0], 6, 5), glow(colors[1], 6, 5)] : [glow('#ffedce', 9, 6)]
  const fence = bay
    ? null
    : new T.MeshBasicMaterial({
        map: canvas(256, 128, (c) => {
          c.strokeStyle = '#364047'
          c.lineWidth = 1.45
          for (let i = -128; i <= 384; i += 12) {
            c.beginPath()
            c.moveTo(i, 0)
            c.lineTo(i + 128, 128)
            c.moveTo(i, 0)
            c.lineTo(i - 128, 128)
            c.stroke()
          }
          c.fillStyle = '#414a51'
          c.fillRect(0, 0, 256, 4)
          c.fillRect(0, 124, 256, 4)
        }),
        transparent: true,
        depthWrite: false,
        opacity: 0.65,
      })
  const wallPositions: { p: T.Vector3; groups: number }[] = []
  const turns = [-1, 1].map(
    (s) =>
      new T.MeshBasicMaterial({
        map: canvas(512, 128, (c) => {
          c.fillStyle = '#130e28'
          c.fillRect(0, 0, 512, 128)
          c.strokeStyle = colors[s === 1 ? 0 : 1]
          c.lineWidth = 25
          for (let x = 64; x < 512; x += 128) {
            c.beginPath()
            c.moveTo(x - 30 * s, 13)
            c.lineTo(x + 23 * s, 64)
            c.lineTo(x - 30 * s, 115)
            c.stroke()
          }
        }),
      }),
  )
  for (let i = 0; i < count; i++) {
    const d = (i * length) / count,
      ang = yaw(d)
    for (const s of [-1, 1]) {
      const color = s === 1 ? pink : aqua
      const at = (offset: number, h: number) => {
        const p = point(d, s * offset)
        p.y += h
        return p
      }
      if (s === lane.side && station(d,length)>=-lane.entry && station(d,length)<=lane.exit) {
        if (!opening(station(d, length),lane)) {
          const p = at(lane.divider, .42)
          wallPositions.push({ p, groups: course.collisionGroups(d, true) })
          if (bay) box(p, .65, .84, length / count * 1.34, 0x18132d, ang)
        }
        continue
      }
      const marker = markers.get(course.boards.get(i) ?? 0)
      if (marker) {
        box(at(12.4, 1.25), 0.15, 1.5, 0.15, 0x8c94ae, ang)
        box(at(11.6, 2.35), 2.5, 1.6, 0.13, 0xffffff, ang, marker)
      }
      if (bay && i % 5 === 0) box(at(3.8, 0.008), 0.105, 0.01, 3.6, 0xb9b7db, ang)
      const p = at(12.45, 0.42)
      const pitch = Math.atan(course.laneGrade(d, 12.45 * s))
      wallPositions.push({ p, groups: course.collisionGroups(d, true) })
      if (
        (id === 'suzuka' && Math.abs(d - 2340) < 46) ||
        (id === 'monaco' && d > 1490 && d < 1920)
      ) continue
      if (bay) {
        box(p, 0.65, 0.84, (length / count) * 1.34, 0x18132d, ang, plain, pitch)
        box(at(12.45, 0.86), 0.73, 0.095, (length / count) * 1.34, color, ang, plain, pitch)
      }
      if (bay && i % 3 === 0) box(at(12.09, 0.45), 0.08, 0.35, 1.4, color, ang, plain, pitch)
      const grid = Math.abs(course.delta(d, 0)) < 175
      if (
        fence &&
        i % 5 === 0 &&
        (grid || Math.abs(Math.sin(yaw(d + 20) - yaw(d - 20))) > 0.1 || id === 'monza' || id === 'melbourne')
      ) {
        const span = (length / count) * 5
        const a = point(d - span / 2, s * 12.65),
          b = point(d + span / 2, s * 12.65)
        const mid = a.clone().lerp(b, 0.5)
        mid.y += 2.6
        box(mid, 0.024, 3.5, a.distanceTo(b) + 0.04, 0xffffff, ang, fence, pitch)
        a.y += 2.55
        box(a, 0.119, 3.96, 0.119, 0x4b5159, ang)
      }
      if (!bay && i % (id === 'bahrain' ? 32 : 93) === 0 && (!grid || id === 'bahrain')) {
        const height = id === 'bahrain' ? 18 : 11
        box(at(14.2, height / 2 - 1), 0.31, height + 2, 0.31, 0x787d83, ang)
        box(at(14.2, height), 4.55, 1.87, 0.52, 0x323940, ang)
        for (let k = -2; k <= 2; k++) box(at(14.2 + k * 0.89, height), 0.77, 1.49, 0.65, 0xfff8e3, ang)
        if (id === 'bahrain') {
          const light = lamps[0].clone()
          light.position.copy(at(14.2, height))
          track.add(light)
        }
      }
      if (bay && i % 12 === 0) {
        box(at(12.8, 3.8), 0.24, 8, 0.24, 0x242444, ang)
        box(at(12.61, 5), 0.19, 5.6, 0.2, color, ang)
        box(at(11.55, 7.8), 2.8, 0.22, 0.4, color, ang)
        const bulb = lamps[s === 1 ? 1 : 0].clone()
        bulb.position.copy(at(10.7, 7.74))
        track.add(bulb)
      }
      if (i % 10 === 0) {
        const bend = Math.sin(yaw(d + 16) - yaw(d - 16))
        if (-s * bend > 0.27)
          box(at(13.6, 2), 6.2, 1.55, 0.16, 0xffffff, ang + s * 0.74, turns[s < 0 ? 1 : 0])
      }
      if (i % (bay ? 43 : 113) === 0 && (bay || !grid)) {
        if (!bay) box(at(14, 1.55), 0.32, 3.8, 0.46, 0x626178, ang)
        box(at(14, 4.8), 0.4, 3.5, 14, 0xffffff, ang, signs[(i + (s === 1 ? 1 : 0)) % 4])
      }
      if (
        i % (bay ? 90 : 317) === 0 &&
        (bay || (!grid && !(id === 'monza' && Math.abs(d - 3190) < 80)))
      ) {
        box(at(bay ? 11.9 : 13, 5), 0.8, 10, 0.8, bay ? 0x18152e : 0x676e78, ang)
        if (bay) box(at(11.4, 5), 0.16, 10, 0.7, color, ang)
        if (s === 1) {
          box(at(0, 9), bay ? 24 : 27, 2.4, 0.62, 0xffffff, ang, signs[i === 0 && bay ? 1 : 0])
          box(at(0, 7.7), bay ? 24 : 27, 0.18, 0.71, bay ? aqua : 0xbbbdc0, ang)
        }
      }
    }
  }
  if (!bay) {
    // Soft shadows across the tarmac under bridges and the podium.
    const shade = new T.MeshBasicMaterial({
      map: canvas(128, 128, (c) => {
        const grad = c.createLinearGradient(0, 0, 0, 128)
        for (const [t, alpha] of [
          [0, 0],
          [0.24, 0.32],
          [0.76, 0.32],
          [1, 0],
        ])
          grad.addColorStop(t, 'rgba(10,15,19,' + alpha + ')')
        c.fillStyle = grad
        c.fillRect(0, 0, 128, 128)
      }),
      transparent: true,
      depthWrite: false,
    })
    const shadow = (distance: number, width: number, offset: number, depth: number) => {
      const p = point(distance, offset)
      p.y += 0.028
      box(
        p,
        width,
        0.005,
        depth,
        0xffffff,
        yaw(distance),
        shade,
        Math.atan(course.profile.grade(distance)),
      )
    }
    shadow(id === 'silverstone' ? 19 : 31, 23.9, 0, 6)
    if (id === 'silverstone') shadow(96, 23.9, 0, 12)
    if (id === 'monza') {
      shadow(82, 12, 6, 15)
      shadow(3190, 23.9, 0, 24)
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
  if (!bay) {
    // Painted 20-slot staggered F1 starting grid boxes (8 m spacing, alternating ±3.8 m) behind the start line.
    for (let slot = 0; slot < 20; slot++) {
      const d = -5 - slot * 8
      const side = slot % 2 ? -3.8 : 3.8
      const ang = yaw(d)
      const c = point(d, side)
      const front = point(d + 2.9, side)
      const left = point(d + 1.4, side - 1.35)
      const right = point(d + 1.4, side + 1.35)
      box(new T.Vector3(front.x, front.y + 0.025, front.z), 2.75, 0.014, 0.2, 0xffffff, ang)
      box(new T.Vector3(left.x, left.y + 0.025, left.z), 0.16, 0.014, 3.0, 0xffffff, ang)
      box(new T.Vector3(right.x, right.y + 0.025, right.z), 0.16, 0.014, 3.0, 0xffffff, ang)
      void c
    }
  }
  const pitSignal = buildPitLane(course, track, box, canvas, wallPositions)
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
  root.add(rain)
  const overcast = new T.Color(0x889aaf),
    lightning = new T.Color(0xc5dafa)
  let fall = 0
  let lastTime = 0
  const fog = scene.fog
  const dusk = new T.Color(
      id === 'monza'
        ? 0x433362
        : id === 'spa'
          ? 0x214469
          : id === 'silverstone'
            ? 0x302270
            : id === 'bahrain'
              ? 0x914351
              : 0x392765,
    ),
    morning = new T.Color(0xb7ceef),
    night = new T.Color(0x141631)
  const crossing = id === 'suzuka' ? course.point(4711) : null
  function environment(w: Weather, body: T.Group, clock = 0, ignition?: Ignition) {
    signals?.(clock)
    const { day: light, night: dark, rain: amount, mist, storm } = w.air
    const p = body.position
    const u = sky.material.uniforms
    u.day.value = light
    u.night.value = dark
    u.cloud.value = Math.min(1, amount * 1.65 + mist)
    u.flash.value = w.flash
    u.age.value = w.time
    const hint = crossing && p.distanceToSquared(crossing) < 75 ** 2 ? (p.y > 15 ? 4711 : 2340) : undefined
    const road = !bay && w.wet > 0.01 ? near(p.x, p.z, hint) : null
    pavement.update(w, body, road?.angle ?? 0, road?.grade ?? 0, ignition)
    ambient.intensity = 1.85 + light * 1.7 - dark * 0.36
    fog.color.copy(dusk).lerp(morning, light).lerp(night, dark)
    if (!bay) {
      ambient.intensity = 1.9 + light * 0.8 - dark * 0.85
      fog.color
        .setHex(id === 'bahrain' ? 0xe8b995 : 0xcebbb3)
        .lerp(morning, light)
        .lerp(night, dark)
      if (id === 'bahrain') lamps[0].material.opacity = 0.55 + dark * 0.45 - light * 0.45
    }
    fog.color.lerp(overcast, u.cloud.value * (1 - dark * 0.72)).lerp(lightning, w.flash * 0.55)
    u.haze.value.copy(fog.color)
    ambient.intensity += w.flash * 2.6 - amount * 0.29
    fog.density = (bay ? 0.0028 : 0.0018) + amount * 0.0024 + mist * 0.011
    rain.visible = amount > 0.01
    if (rain.visible) {
      rain.position.copy(p)
      rain.material.opacity = 0.23 + amount * 0.21
      const vertices = 2 * Math.floor(2000 * amount)
      rainGeo.setDrawRange(0, vertices)
      fall = (fall + Math.max(0, w.time - lastTime) * (17 + amount * 10)) % 20
      const attr = rainGeo.getAttribute('position')
      for (let i = 0; i < vertices; i += 2) {
        const y = (drops[i * 3 + 1] - fall + 20) % 20
        const x = ((((drops[i * 3] - p.x + y * (0.07 + storm * 0.19) + 27) % 54) + 54) % 54) - 27
        const z = ((((drops[i * 3 + 2] - p.z + 27) % 54) + 54) % 54) - 27
        attr.setXYZ(i, x, y, z)
        attr.setXYZ(i + 1, x - (0.07 + storm * 0.19) * 0.55, y - 0.28 - 0.38 * amount, z)
      }
      attr.needsUpdate = true
    }
    lastTime = w.time
  }
  return {
    sky,
    dispose() {
      pavement.dispose()
      scene.remove(root)
      const materials = new Set<T.Material>()
      const textures = new Set<T.Texture>()
      root.traverse((obj) => {
        if (obj instanceof T.InstancedMesh) obj.dispose()
        if (obj instanceof T.Mesh || obj instanceof T.LineSegments || obj instanceof T.Sprite) {
          if (!(obj instanceof T.Sprite)) obj.geometry.dispose()
          materials.add(obj.material)
        }
      })
      for (const material of materials) {
        if ('map' in material && material.map instanceof T.Texture) textures.add(material.map)
        material.dispose()
      }
      for (const texture of textures) texture.dispose()
    },
    wallPositions, pitSignal,
    buildings,
    environment,
    openCity: (open: boolean) => {
      track.visible = !open
      city.visible = open
    },
  }
}
