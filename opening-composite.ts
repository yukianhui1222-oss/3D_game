import * as T from 'three'

// Copy the previous presented frame just before a cut. The film clock advances
// by at most 50 ms per frame, including on a slow GPU.
export const shotBlendSeconds = 0.22
const captureLead = 0.1

// Keep the full-height divider aligned with the shader's 58% → 42% seam.
// The 10vh film masks cover the 9.2vh bars except at their 44px minimum.
export function frameSplitHud(hud: HTMLElement) {
  const inset = 'max(10vh, 44px)'
  const margin = 'max(2.5vw, 12px)'
  // A shared grid row keeps both cards level when either name wraps.
  Object.assign(hud.style, {
    clipPath: `inset(${inset} 0)`,
    display: 'grid',
    gridTemplateColumns: `repeat(2, calc(42vw - 2 * ${margin}))`,
    justifyContent: 'space-between',
    alignContent: 'end',
    padding: `0 ${margin} calc(${inset} + 1.5vh)`,
  })
  for (const card of hud.querySelectorAll<HTMLElement>('.splitCard')) {
    card.style.position = 'static'
    card.style.width = 'auto'
    card.style.padding = 'clamp(6px, 1vw, 15px) 1vw clamp(6px, 1vw, 15px) 0'
    card.querySelector<HTMLElement>('.fbBar')!.style.marginRight = '1vw'
    card.querySelector<HTMLElement>('.fbKicker')!.style.fontSize = 'clamp(9px, 1.35vw, 22px)'
    card.querySelector<HTMLElement>('.fbMeta')!.style.fontSize = 'clamp(10px, 1.4vw, 23px)'
    const name = card.querySelector<HTMLElement>('strong')!
    name.style.fontSize = 'clamp(12px, 2.5vw, 56px)'
    name.style.whiteSpace = 'normal'
    name.style.textWrap = 'balance'
  }
}

// Extend the opaque title only. Both fades retain their original durations.
export const titleHold = 3
export function openingTitle(t: number, total: number) {
  const flybyEnd = total - titleHold
  const curtain = T.MathUtils.smoothstep(t, flybyEnd - 1.15, flybyEnd - 0.55)
  const fade = 1 - T.MathUtils.smoothstep(t, 0, 0.55) + curtain
  const alpha = T.MathUtils.smoothstep(t, flybyEnd - 1, flybyEnd - 0.55) *
    (1 - T.MathUtils.smoothstep(t, total - 0.35, total - 0.04))
  return { covered: curtain === 1, fade, alpha }
}

export function openingComposite(renderer: T.WebGLRenderer) {
  const ortho = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  const plane = new T.PlaneGeometry(2, 2)
  // The default framebuffer already contains display colours. Copy them
  // verbatim, without running a second lighting or tone-mapping pass.
  const material = new T.ShaderMaterial({
    uniforms: { frame: { value: null }, opacity: { value: 1 }, split: { value: false } },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }`,
    fragmentShader: `
      varying vec2 vUv;
      uniform sampler2D frame;
      uniform float opacity;
      uniform bool split;
      void main() {
        // Match the diagonal divider, 58% at the top and 42% at the bottom.
        if (split && vUv.x > mix(0.42, 0.58, vUv.y)) discard;
        gl_FragColor = vec4(texture2D(frame, vUv).rgb, opacity);
      }`,
    depthTest: false,
    depthWrite: false,
    transparent: true,
    toneMapped: false,
  })
  const quad = new T.Mesh(plane, material)
  quad.frustumCulled = false
  const size = new T.Vector2()
  let left: T.FramebufferTexture | undefined
  let previous: T.FramebufferTexture | undefined
  let captured = -1

  function snapshot(texture?: T.FramebufferTexture) {
    renderer.getDrawingBufferSize(size)
    if (!texture || texture.image.width !== size.x || texture.image.height !== size.y) {
      texture?.dispose()
      texture = new T.FramebufferTexture(size.x, size.y)
    }
    renderer.copyFramebufferToTexture(texture)
    return texture
  }

  function draw(texture: T.FramebufferTexture, opacity: number, split: boolean) {
    material.uniforms.frame.value = texture
    material.uniforms.opacity.value = opacity
    material.uniforms.split.value = split
    const clear = renderer.autoClear
    renderer.autoClear = false
    try {
      renderer.render(quad, ortho)
    } finally {
      renderer.autoClear = clear
    }
  }

  return {
    captureLeft() {
      left = snapshot(left)
    },
    // Called after rendering the solo shot or the right car. Only the final
    // composite reaches the browser, including when entering/leaving a pair.
    present(paired: boolean, shot: number, elapsed: number, remaining: number) {
      if (paired && left) draw(left, 1, true)
      if (previous && captured === shot - 1 && elapsed < shotBlendSeconds) {
        draw(previous, 1 - T.MathUtils.smoothstep(elapsed, 0, shotBlendSeconds), false)
      }
      if (remaining <= captureLead) {
        previous = snapshot(previous)
        captured = shot
      }
    },
    dispose() {
      material.uniforms.frame.value = null
      left?.dispose()
      previous?.dispose()
      plane.dispose()
      material.dispose()
    },
  }
}
