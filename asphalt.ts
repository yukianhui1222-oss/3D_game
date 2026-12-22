import * as T from 'three'
import { Reflector } from 'three/examples/jsm/objects/Reflector.js'
import type { Weather } from './weather.ts'
import { glow } from './car.ts'

export type Ignition = { lights: readonly [number, number]; lens: readonly [number, number, number] }

// A single local tangent plane captures buildings, cars and lights. Project it onto
// the actual asphalt mesh so wet patches follow bends and elevation changes.
export function asphalt(root: T.Group) {
  const mirror = new Reflector(new T.PlaneGeometry(0.01, 0.01), {
    textureWidth: 512,
    textureHeight: 288,
    multisample: 0,
  })
  mirror.frustumCulled = false
  mirror.renderOrder = -9
  const mirrorMat = mirror.material as T.ShaderMaterial
  mirrorMat.colorWrite = false
  mirrorMat.depthWrite = false
  const target = mirror.getRenderTarget()
  target.texture.type = T.UnsignedByteType
  const uniforms = {
    wet: { value: 0 },
    lamps: { value: 0 },
    shade: { value: 0 },
    age: { value: 0 },
    origin: { value: new T.Vector3() },
    heading: { value: new T.Vector2() },
    reflected: { value: target.texture },
    projection: { value: new T.Matrix4() },
  }
  const paint = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    uniforms,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
    vertexShader: `varying vec3 wp;
    void main(){
      wp=(modelMatrix*vec4(position,1.)).xyz;
      gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
    }`,
    fragmentShader: `varying vec3 wp;
    uniform vec3 origin;
    uniform vec2 heading;
    uniform float wet,lamps,shade,age;
    uniform sampler2D reflected;
    uniform mat4 projection;
    float hash(vec2 p){
      vec3 a=fract(vec3(p.xyx)*.1031);
      a+=dot(a,a.yzx+33.33);
      return fract((a.x+a.y)*a.z);
    }
    float noise(vec2 p){
      vec2 a=floor(p),b=fract(p);
      b=b*b*(3.-2.*b);
      return mix(mix(hash(a),hash(a+vec2(1,0)),b.x),mix(hash(a+vec2(0,1)),hash(a+1.),b.x),b.y);
    }
    void main(){
      vec2 delta=wp.xz-origin.xz;
      float dist=length(delta);
      float fade=1.-smoothstep(28.,80.,dist);
      if(fade<=0.) discard;
      float depth=dot(delta,heading);
      float side=abs(dot(delta,vec2(-heading.y,heading.x)));
      float beam=lamps*smoothstep(2.6,5.2,depth)*(1.-smoothstep(10.,44.,depth))*
        (1.-smoothstep(.25,1.,abs(side-.22-depth*.03)/max(.55,.62+depth*.24)));
      float rear=wet*smoothstep(1.9,2.4,-depth)*(1.-smoothstep(2.8,6.2,-depth))*(1.-smoothstep(0.,.72,abs(side-.72)));
      float grain=noise(wp.xz*7.5);
      vec3 tint=vec3(.015,.022,.042)+grain*.012;
      float cover=max(.3*wet,.42*shade);
      if(wet>.01){
        vec2 p=wp.xz;
        float water=smoothstep(.41,.68,.7*noise(p*.35)+.3*noise(p*1.2)+.11*(wet-.65));
        vec4 proj=projection*vec4(wp,1.);
        if(proj.w>0.){
          vec2 uv=proj.xy/proj.w;
          uv.y+=(noise(p*vec2(13.,22.)+age*.65)-.5)*.038;
          float mask=step(0.,min(uv.x,uv.y))*step(max(uv.x,uv.y),1.);
          vec3 ref=texture2D(reflected,uv).rgb;
          tint=mix(tint,ref,mask*(.28+.66*water));
          cover=max(cover,wet*(.34+.38*water));
        }
      }
      float shine=beam*.38+rear*.42;
      float alpha=cover+shine*(1.-cover);
      tint=mix(tint,beam>0.?vec3(.88,.95,1.):vec3(1.,.04,.08),shine/max(.001,alpha));
      gl_FragColor=vec4(tint,alpha*fade);
      #include <colorspace_fragment>
    }`,
  })
  const surfaces: T.Mesh[] = []
  function attach(road: T.Mesh) {
    const film = new T.Mesh(road.geometry, paint)
    film.renderOrder = -3
    road.add(film)
    surfaces.push(film)
  }
  const normal = new T.Vector3(),
    z = new T.Vector3(0, 0, 1)
  const inverse = new T.Matrix4()
  const reflect = mirror.onBeforeRender
  let frames = 0
  mirror.onBeforeRender = function (...args) {
    if (frames++ % 2) return
    for (const film of surfaces) film.visible = false
    reflect.apply(mirror, args)
    uniforms.projection.value
      .copy(mirrorMat.uniforms.textureMatrix.value)
      .multiply(inverse.copy(mirror.matrixWorld).invert())
    for (const film of surfaces) film.visible = true
  }
  const bulbs = [glow('#e1f5ff', 1.35, 0.67), glow('#e1f5ff', 1.35, 0.67)]
  root.add(mirror, ...bulbs)
  function update(w: Weather, body: T.Group, roadAngle: number, grade: number, ignition?: Ignition) {
    const p = body.position
    const forward = normal.set(0, 0, -1).applyQuaternion(body.quaternion)
    uniforms.heading.value.set(forward.x, forward.z).normalize()
    uniforms.origin.value.copy(p)
    uniforms.wet.value = w.wet
    uniforms.age.value = w.time
    const lamps = ignition ? (ignition.lights[0] + ignition.lights[1]) / 2 : w.lamps
    uniforms.lamps.value = lamps
    uniforms.shade.value = w.air.night
    if (!mirror.visible) frames = 0
    mirror.visible = w.wet > 0.01
    mirror.position.copy(p)
    // Keep the water level with the asphalt even when the car rolls mid-corner.
    normal.set(-grade * Math.sin(roadAngle), 1, grade * Math.cos(roadAngle)).normalize()
    mirror.quaternion.setFromUnitVectors(z, normal)
    for (const film of surfaces) film.visible = mirror.visible || lamps > 0.01
    const [x, y, depth] = ignition?.lens ?? [0.24, 0.34, -2.72]
    bulbs.forEach((b, i) => {
      b.position
        .set(i ? x : -x, y, depth)
        .applyQuaternion(body.quaternion)
        .add(p)
      b.scale.set(ignition ? 0.82 : 0.95, ignition ? 0.46 : 0.48, 1)
      b.material.opacity = ignition ? ignition.lights[i] * 0.78 : lamps * 0.22
      b.visible = b.material.opacity > 0.0042
    })
  }
  return { update, attach, dispose: () => target.dispose() }
}
