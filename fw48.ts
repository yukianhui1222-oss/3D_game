import * as T from 'three'
import { loadF1Glb, type LoadedF1 } from './mercedes.ts'

// ============================================================================
// 2026 WILLIAMS FW48 — AAA 2026 GLB Chassis + Custom Car-Space Livery System
// Full Atlassian / Barclays / Komatsu / Duracell / Gulf / Kraken / Claude /
// Betway / Jackpot City Roulette Wheels / Yellow Pirelli P Zero Mediums (#55)
// ============================================================================

function drawGulfBadge(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number) {
  ctx.save()
  ctx.translate(cx, cy)
  // White outer ring
  ctx.beginPath()
  ctx.arc(0, 0, r * 1.08, 0, Math.PI * 2)
  ctx.fillStyle = '#ffffff'
  ctx.fill()
  // Orange upper half
  ctx.beginPath()
  ctx.arc(0, 0, r, Math.PI, 0)
  ctx.closePath()
  ctx.fillStyle = '#ff6a13'
  ctx.fill()
  // Gulf light blue lower half
  ctx.beginPath()
  ctx.arc(0, 0, r, 0, Math.PI)
  ctx.closePath()
  ctx.fillStyle = '#6ec6f5'
  ctx.fill()
  // Deep navy border & center band
  ctx.lineWidth = Math.max(1.5, r * 0.1)
  ctx.strokeStyle = '#072264'
  ctx.beginPath()
  ctx.arc(0, 0, r, 0, Math.PI * 2)
  ctx.stroke()
  // Bold navy Gulf wordmark
  ctx.fillStyle = '#072264'
  ctx.font = `italic 900 ${Math.round(r * 0.88)}px "Arial Black", sans-serif`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText('Gulf', 0, r * 0.08)
  ctx.restore()
}

function drawAtlassianPeak(ctx: CanvasRenderingContext2D, cx: number, cy: number, size: number, flipX = false) {
  ctx.save()
  ctx.translate(cx, cy)
  if (flipX) ctx.scale(-1, 1)
  ctx.fillStyle = '#ffffff'
  // Main sweeping right peak (signature Williams FW48 Atlassian fin mark)
  ctx.beginPath()
  ctx.moveTo(-size * 0.45, size * 0.42)
  ctx.quadraticCurveTo(-size * 0.12, -size * 0.05, size * 0.08, -size * 0.56)
  ctx.lineTo(size * 0.48, size * 0.42)
  ctx.closePath()
  ctx.fill()
  // Secondary lower-left swoosh fin
  ctx.beginPath()
  ctx.moveTo(-size * 0.52, size * 0.42)
  ctx.quadraticCurveTo(-size * 0.34, size * 0.02, -size * 0.24, -size * 0.10)
  ctx.quadraticCurveTo(-size * 0.14, size * 0.14, -size * 0.06, size * 0.42)
  ctx.closePath()
  ctx.fill()
  ctx.restore()
}

function drawBarclaysEagle(ctx: CanvasRenderingContext2D, cx: number, cy: number, size: number) {
  ctx.save()
  ctx.translate(cx, cy)
  ctx.fillStyle = '#ffffff'
  // Stylized geometric spread-wing eagle crest
  ctx.beginPath()
  ctx.moveTo(0, -size * 0.55)
  ctx.lineTo(size * 0.22, -size * 0.32)
  ctx.lineTo(size * 0.72, -size * 0.48)
  ctx.lineTo(size * 0.55, 0)
  ctx.lineTo(size * 0.30, size * 0.15)
  ctx.lineTo(size * 0.16, size * 0.55)
  ctx.lineTo(0, size * 0.34)
  ctx.lineTo(-size * 0.16, size * 0.55)
  ctx.lineTo(-size * 0.30, size * 0.15)
  ctx.lineTo(-size * 0.55, 0)
  ctx.lineTo(-size * 0.72, -size * 0.48)
  ctx.lineTo(-size * 0.22, -size * 0.32)
  ctx.closePath()
  ctx.fill()
  ctx.restore()
}

function drawEstrellaGalicia(ctx: CanvasRenderingContext2D, cx: number, cy: number, rx: number, ry: number) {
  ctx.save()
  ctx.translate(cx, cy)
  // Dark outer oval emblem
  ctx.beginPath()
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2)
  ctx.fillStyle = '#11161f'
  ctx.fill()
  ctx.lineWidth = Math.max(2, ry * 0.09)
  ctx.strokeStyle = '#9aa6b8'
  ctx.stroke()
  // Inner subtle blue accent
  ctx.beginPath()
  ctx.ellipse(0, 0, rx * 0.86, ry * 0.84, 0, 0, Math.PI * 2)
  ctx.strokeStyle = '#2563eb'
  ctx.lineWidth = Math.max(1.5, ry * 0.05)
  ctx.stroke()
  ctx.fillStyle = '#f8fafc'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = `italic 900 ${Math.round(ry * 0.46)}px Georgia, serif`
  ctx.fillText('Estrella', 0, -ry * 0.28)
  ctx.font = `italic 900 ${Math.round(ry * 0.46)}px Georgia, serif`
  ctx.fillText('Galicia', 0, ry * 0.14)
  ctx.fillStyle = '#38bdf8'
  ctx.font = `900 ${Math.round(ry * 0.34)}px Arial, sans-serif`
  ctx.fillText('0,0', 0, ry * 0.56)
  ctx.restore()
}

function drawCarbonPattern(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  ctx.save()
  ctx.fillStyle = '#14171e'
  ctx.fillRect(x, y, w, h)
  ctx.fillStyle = 'rgba(255, 255, 255, 0.035)'
  const step = 10
  for (let py = y; py < y + h; py += step) {
    for (let px = x + ((py / step) % 2) * (step / 2); px < x + w; px += step) {
      ctx.fillRect(px, py, step * 0.5, step * 0.5)
    }
  }
  ctx.restore()
}

// ----------------------------------------------------------------------------
// 1. SIDE PROFILE LIVERY TEXTURE (2048 x 1024)
//    Top half (y: 0..512)    = Left side  (carPos.x < 0)
//    Bottom half (y: 512..1024) = Right side (carPos.x >= 0)
//    Both halves have 100% upright, un-mirrored, left-to-right logos!
// ----------------------------------------------------------------------------
function makeFW48SideTexture(): T.CanvasTexture {
  const W = 2048
  const H = 1024
  const halfH = 512
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')!

  const drawHalf = (isRight: boolean) => {
    const yBase = isRight ? halfH : 0
    const px = (z: number) => {
      const t = (z + 2.75) / 5.5
      return (isRight ? 1 - t : t) * W
    }
    const py = (y: number) => yBase + (1 - y / 1.25) * halfH
    const dir = isRight ? -1 : 1 // +1 means front->rear goes left->right

    ctx.save()
    ctx.beginPath()
    ctx.rect(0, yBase, W, halfH)
    ctx.clip()

    // Base Williams Racing Deep Steel-Royal Metallic Blue (exact match to FormulaDream close-up!)
    const blueGrad = ctx.createLinearGradient(0, py(1.15), 0, py(0.15))
    blueGrad.addColorStop(0, '#1d499e')
    blueGrad.addColorStop(0.45, '#123682')
    blueGrad.addColorStop(1, '#092158')
    ctx.fillStyle = blueGrad
    ctx.fillRect(0, yBase, W, halfH)

    // Exposed carbon lower nose belly, front wing, floor & bargeboard zone
    drawCarbonPattern(ctx, Math.min(px(-2.75), px(-0.35)), py(0.46), Math.abs(px(-0.35) - px(-2.75)), py(0) - py(0.46))
    drawCarbonPattern(ctx, Math.min(px(-2.75), px(2.75)), py(0.18), W, py(0) - py(0.18))

    // Sloped dark carbon lower nose flank & cockpit lower cheek (Images 1 & 2)
    ctx.beginPath()
    ctx.moveTo(px(-2.75), py(0.0))
    ctx.lineTo(px(-2.75), py(0.22))
    ctx.lineTo(px(-1.70), py(0.42))
    ctx.lineTo(px(-0.45), py(0.55))
    ctx.lineTo(px(-0.32), py(0.48))
    ctx.lineTo(px(-0.32), py(0.0))
    ctx.closePath()
    ctx.fillStyle = '#12151c'
    ctx.fill()

    // Signature razor-thin Williams red + white nose chine pinstripe (exact match to close-up Image 1!)
    ctx.save()
    ctx.strokeStyle = '#ffffff'
    ctx.lineWidth = 4.5
    ctx.beginPath()
    ctx.moveTo(px(-2.68), py(0.222))
    ctx.lineTo(px(-1.65), py(0.427))
    ctx.lineTo(px(-0.42), py(0.557))
    ctx.stroke()
    ctx.strokeStyle = '#dc2626'
    ctx.lineWidth = 2.5
    ctx.beginPath()
    ctx.moveTo(px(-2.68), py(0.218))
    ctx.lineTo(px(-1.65), py(0.423))
    ctx.lineTo(px(-0.42), py(0.553))
    ctx.stroke()
    ctx.restore()

    // --- SIDEPOD: Satin Pearl-Silver Diagonal Lower Wedge (matching FormulaDream side profile!) ---
    ctx.beginPath()
    ctx.moveTo(px(-0.08), py(0.16))
    ctx.lineTo(px(0.55), py(0.45))
    ctx.lineTo(px(1.26), py(0.54))
    ctx.lineTo(px(1.48), py(0.38))
    ctx.lineTo(px(1.42), py(0.14))
    ctx.closePath()
    const whiteGrad = ctx.createLinearGradient(0, py(0.54), 0, py(0.15))
    whiteGrad.addColorStop(0, '#e6edf6')
    whiteGrad.addColorStop(0.65, '#cad6e5')
    whiteGrad.addColorStop(1, '#9fb0c6')
    ctx.fillStyle = whiteGrad
    ctx.fill()

    // --- SIDEPOD: Sleek Metallic Barclays Blue Diagonal Upper Swoosh ---
    ctx.beginPath()
    ctx.moveTo(px(-0.52), py(0.54))
    ctx.lineTo(px(0.60), py(0.59))
    ctx.lineTo(px(1.24), py(0.54))
    ctx.lineTo(px(0.52), py(0.41))
    ctx.lineTo(px(-0.14), py(0.22))
    ctx.lineTo(px(-0.52), py(0.32))
    ctx.closePath()
    const cyanGrad = ctx.createLinearGradient(px(-0.52), py(0.58), px(1.15), py(0.26))
    cyanGrad.addColorStop(0, '#1ba3e8')
    cyanGrad.addColorStop(0.55, '#1179c4')
    cyanGrad.addColorStop(1, '#094f96')
    ctx.fillStyle = cyanGrad
    ctx.fill()

    // Thin dark-carbon accent border framing the upper cyan sidepod swoosh
    ctx.strokeStyle = '#091122'
    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.moveTo(px(-0.52), py(0.55))
    ctx.lineTo(px(0.60), py(0.60))
    ctx.lineTo(px(1.24), py(0.55))
    ctx.stroke()

    // --- ICONIC DURACELL WARM COPPER-BRONZE RIBBED AIRBOX & GLOSS BLACK BARREL ---
    // Strictly restricted to the raised airbox hood (y: 0.855..1.09) so copper NEVER bleeds onto headrest/Halo!
    const dBackX0 = Math.min(px(0.42), px(0.98))
    const dBackW = Math.abs(px(0.98) - px(0.42))
    ctx.fillStyle = '#0f1218'
    ctx.fillRect(dBackX0, py(1.09), dBackW, py(0.845) - py(1.09))

    const dCapX0 = Math.min(px(0.16), px(0.44))
    const dCapW = Math.abs(px(0.44) - px(0.16))
    const dTopY = py(1.09)
    const dH = py(0.855) - dTopY
    const copGrad = ctx.createLinearGradient(0, dTopY, 0, dTopY + dH)
    copGrad.addColorStop(0, '#df9342')
    copGrad.addColorStop(0.35, '#bc6b24')
    copGrad.addColorStop(0.75, '#8f4614')
    copGrad.addColorStop(1, '#5e2c09')
    ctx.fillStyle = copGrad
    ctx.fillRect(dCapX0, dTopY, dCapW, dH)
    for (let rx = dCapX0 + 3; rx < dCapX0 + dCapW - 2; rx += 6) {
      ctx.fillStyle = 'rgba(255, 224, 172, 0.28)'
      ctx.fillRect(rx, dTopY, 2, dH)
      ctx.fillStyle = 'rgba(32, 12, 0, 0.40)'
      ctx.fillRect(rx + 3, dTopY, 2, dH)
    }

    // --- REAR WING OUTER ENDPLATE: Deep Royal Blue Top + Silver Diagonal Bottom ---
    const rwX0 = Math.min(px(1.98), px(2.74))
    const rwW = Math.abs(px(2.74) - px(1.98))
    ctx.fillStyle = '#0e369c'
    ctx.fillRect(rwX0, py(1.12), rwW, py(0.72) - py(1.12))
    ctx.beginPath()
    ctx.moveTo(px(1.98), py(0.74))
    ctx.lineTo(px(2.74), py(0.84))
    ctx.lineTo(px(2.74), py(0.44))
    ctx.lineTo(px(1.98), py(0.44))
    ctx.closePath()
    const silGrad = ctx.createLinearGradient(0, py(0.84), 0, py(0.44))
    silGrad.addColorStop(0, '#dce4f0')
    silGrad.addColorStop(1, '#a6b5c8')
    ctx.fillStyle = silGrad
    ctx.fill()

    // Exposed carbon rear crash box at very rear bottom
    ctx.fillStyle = '#12151c'
    ctx.fillRect(Math.min(px(2.05), px(2.74)), py(0.44), Math.abs(px(2.74) - px(2.05)), py(0.24) - py(0.44))

    // =========================================================================
    // CRISP UN-MIRRORED SPONSOR LOGOS (placed in exact 3D side coordinates)
    // =========================================================================
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'

    // 1. DURACELL cleanly centered on black airbox barrel
    ctx.fillStyle = '#ffffff'
    ctx.font = '900 22px "Arial Black", sans-serif'
    ctx.fillText('DURACELL', px(0.70), py(0.955))

    // 2. Single clean White Atlassian Peak bridging engine cover spine & lower shark fin (exact match to Image 1!)
    drawAtlassianPeak(ctx, px(1.14), py(0.865), 54, isRight)

    // 3. Claude -> kraken -> ATLASSIAN aligned cleanly along the upper blue engine-cover shoulder belt!
    ctx.save()
    ctx.translate(px(1.12), py(0.728))
    ctx.rotate(dir * -0.05)
    ctx.fillStyle = '#ffffff'
    ctx.font = '900 42px "Arial Black", sans-serif'
    ctx.fillText('ATLASSIAN', 0, 0)
    ctx.restore()

    ctx.save()
    ctx.translate(px(0.62), py(0.708))
    ctx.rotate(dir * -0.04)
    ctx.fillStyle = '#ffffff'
    ctx.font = '800 24px "Trebuchet MS", sans-serif'
    ctx.fillText('kraken', 0, 0)
    ctx.restore()

    ctx.save()
    ctx.translate(px(0.26), py(0.694))
    ctx.rotate(dir * -0.03)
    ctx.fillStyle = '#ff9260'
    ctx.font = '900 20px Arial, sans-serif'
    ctx.fillText('✳', -46, 0)
    ctx.fillStyle = '#ffffff'
    ctx.font = '700 24px Georgia, serif'
    ctx.fillText('Claude', 8, 0)
    ctx.restore()

    // 5. BARCLAYS + Eagle on Sky-Cyan Sidepod (Images 1, 2, 3, 4)
    ctx.save()
    ctx.translate(px(0.24), py(0.465))
    ctx.rotate(dir * -0.11)
    drawBarclaysEagle(ctx, -96, 0, 26)
    ctx.fillStyle = '#ffffff'
    ctx.font = '900 36px "Trebuchet MS", "Arial Black", sans-serif'
    ctx.fillText('BARCLAYS', 16, 2)
    ctx.restore()

    // 6. KOMATSU in royal blue on crisp White Lower Sidepod (Images 2, 3)
    ctx.save()
    ctx.translate(px(0.76), py(0.295))
    ctx.rotate(dir * -0.16)
    ctx.fillStyle = '#0c3db5'
    ctx.font = '900 42px "Arial Black", sans-serif'
    ctx.fillText('KOMATSU', 0, 0)
    ctx.restore()

    // 7. Gulf roundel on rear sidepod & nose side (Images 1, 2, 3)
    drawGulfBadge(ctx, px(1.24), py(0.49), 25)
    drawGulfBadge(ctx, px(-1.26), py(0.44), 19)

    // 8. Stephens, brillio, WILKINSON & NVe on cockpit/nose side (exact match to close-up Image 1!)
    ctx.fillStyle = '#ffffff'
    ctx.font = '700 24px Georgia, serif'
    ctx.fillText('Stephens', px(-0.66), py(0.435))
    ctx.font = '900 21px "Trebuchet MS", sans-serif'
    ctx.fillText('brillio', px(-0.62), py(0.55))
    ctx.font = 'italic 900 26px "Trebuchet MS", sans-serif'
    ctx.fillText('NVe', px(-1.74), py(0.355))
    ctx.font = 'italic 700 13px Georgia, serif'
    ctx.fillText('WILKINSON', px(-2.12), py(0.265))

    // 9. Wilkinson Sword tiny crest on shark fin tail
    ctx.fillStyle = '#e2e8f0'
    ctx.font = 'italic 700 13px Georgia, serif'
    ctx.fillText('WILKINSON', px(1.56), py(0.87))

    // 10. KEEPER in gold-yellow on carbon bargeboard (Images 1, 2, 3, 4)
    ctx.fillStyle = '#facc15'
    ctx.font = '900 21px "Arial Black", sans-serif'
    ctx.fillText('KEEPER', px(-0.64), py(0.24))

    // 11. Rear Wing Outer Endplate: KOMATSU (white on blue) + Estrella Galicia 0,0 (on silver)
    ctx.save()
    ctx.translate(px(2.38), py(0.92))
    ctx.rotate(dir * -0.10)
    ctx.fillStyle = '#ffffff'
    ctx.font = '900 28px "Arial Black", sans-serif'
    ctx.fillText('KOMATSU', 0, 0)
    ctx.restore()
    drawEstrellaGalicia(ctx, px(2.36), py(0.64), 48, 36)

    // 13. Rear Crash Structure: FW Frank Williams Academy (Images 3 & 4)
    ctx.fillStyle = '#ffffff'
    ctx.font = '900 20px "Arial Black", sans-serif'
    ctx.fillText('FW', px(2.36), py(0.36))

    ctx.restore()
  }

  drawHalf(false) // Top half = Left side (x < 0)
  drawHalf(true)  // Bottom half = Right side (x >= 0)

  const tex = new T.CanvasTexture(canvas)
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 8
  tex.needsUpdate = true
  return tex
}

// ----------------------------------------------------------------------------
// 2. TOP-DOWN LIVERY TEXTURE (1024 x 2048)
//    x in [-0.96, +0.96] (u = (0.96 - x)/1.92 -> upright from front view!)
//    z in [-2.75, +2.75] (v = (z + 2.75)/5.50 -> cockpit at top, nose tip at bottom)
// ----------------------------------------------------------------------------
function makeFW48TopTexture(): T.CanvasTexture {
  const W = 1024
  const H = 2048
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')!

  const tx = (x: number) => ((0.96 - x) / 1.92) * W
  const tz = (z: number) => (1 - (z + 2.75) / 5.5) * H

  // Base exposed carbon across wing & floor areas
  drawCarbonPattern(ctx, 0, 0, W, H)

  // Glossy Royal Blue central fuselage & nose cone (deep steel-royal blue matching Image 1!)
  const noseGrad = ctx.createLinearGradient(tx(0.32), 0, tx(-0.32), 0)
  noseGrad.addColorStop(0, '#0c2c72')
  noseGrad.addColorStop(0.5, '#19459c')
  noseGrad.addColorStop(1, '#0c2c72')
  ctx.fillStyle = noseGrad
  ctx.beginPath()
  ctx.moveTo(tx(0.34), tz(-0.35))
  ctx.lineTo(tx(0.24), tz(-1.20))
  ctx.lineTo(tx(0.145), tz(-2.20))
  ctx.quadraticCurveTo(tx(0.115), tz(-2.68), tx(0), tz(-2.71))
  ctx.quadraticCurveTo(tx(-0.115), tz(-2.68), tx(-0.145), tz(-2.20))
  ctx.lineTo(tx(-0.24), tz(-1.20))
  ctx.lineTo(tx(-0.34), tz(-0.35))
  ctx.closePath()
  ctx.fill()

  // Signature razor-thin red + white Williams nose outline wrapping cleanly around the nose tip (Image 1!)
  ctx.strokeStyle = '#ffffff'
  ctx.lineWidth = 5
  ctx.stroke()
  ctx.strokeStyle = '#dc2626'
  ctx.lineWidth = 2.5
  ctx.stroke()

  // Authentic Top-of-Nose Sponsor Stack (strictly on the nose cone — never leaks onto lower front wing!)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'

  // Large White Atlassian Peak ahead of Halo
  drawAtlassianPeak(ctx, tx(0), tz(-0.68), 58, false)

  // BARCLAYS
  ctx.fillStyle = '#ffffff'
  ctx.font = '900 22px "Trebuchet MS", sans-serif'
  ctx.fillText('BARCLAYS', tx(0), tz(-0.92))

  // Bold White Racing Number 55
  ctx.fillStyle = '#ffffff'
  ctx.strokeStyle = '#061a4f'
  ctx.lineWidth = 6
  ctx.font = 'italic 900 84px "Arial Black", sans-serif'
  ctx.strokeText('55', tx(0), tz(-1.12))
  ctx.fillText('55', tx(0), tz(-1.12))

  // >BNY
  ctx.fillStyle = '#ffffff'
  ctx.font = '900 28px "Arial Black", sans-serif'
  ctx.fillText('>BNY', tx(0), tz(-1.32))

  // Gulf Oval Emblem
  drawGulfBadge(ctx, tx(0), tz(-1.55), 40)

  // KOMATSU + betway
  ctx.fillStyle = '#ffffff'
  ctx.font = '900 20px "Arial Black", sans-serif'
  ctx.fillText('KOMATSU', tx(0), tz(-1.75))
  ctx.font = '900 22px "Arial Black", sans-serif'
  ctx.fillText('betway', tx(0), tz(-1.89))

  // brillio
  ctx.fillStyle = '#ffffff'
  ctx.font = '900 30px "Trebuchet MS", sans-serif'
  ctx.fillText('brillio', tx(0), tz(-2.06))

  // VAST
  ctx.fillStyle = '#ffffff'
  ctx.font = '800 20px "Arial Black", sans-serif'
  ctx.fillText('VAST', tx(0), tz(-2.20))

  // Clean crisp WHITE KEEPER (exact match to close-up Image 1!)
  ctx.fillStyle = '#f8fafc'
  ctx.font = '800 17px "Arial", sans-serif'
  ctx.fillText('KEEPER', tx(0), tz(-2.31))

  // PIRELLI crisp bar
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(tx(0.082), tz(-2.42) - 10, tx(-0.082) - tx(0.082), 20)
  ctx.fillStyle = '#123682'
  ctx.font = 'italic 900 16px "Arial Black", sans-serif'
  ctx.fillText('PIRELLI', tx(0), tz(-2.42))

  // Signature Williams 'W' monogram at the nose tip
  ctx.fillStyle = '#ffffff'
  ctx.font = 'italic 900 34px "Arial Black", sans-serif'
  ctx.fillText('W', tx(0), tz(-2.56))

  // Uniform Glossy Williams Metallic Blue across ALL sidepod tops & engine cover top
  const topBlueGrad = ctx.createLinearGradient(0, tz(1.90), 0, tz(-0.55))
  topBlueGrad.addColorStop(0, '#0d2e78')
  topBlueGrad.addColorStop(0.5, '#153f94')
  topBlueGrad.addColorStop(1, '#1c4aa6')
  ctx.fillStyle = topBlueGrad
  ctx.fillRect(tx(0.88), tz(1.92), tx(-0.88) - tx(0.88), tz(-0.52) - tz(1.92))

  // Glossy Black Duracell Airbox Spine + Warm Copper-Bronze Front Cap (top view)
  ctx.fillStyle = '#0f1218'
  ctx.fillRect(tx(0.15), tz(0.96), tx(-0.15) - tx(0.15), tz(0.42) - tz(0.96))
  ctx.fillStyle = '#ba6b24'
  ctx.fillRect(tx(0.15), tz(0.44), tx(-0.15) - tx(0.15), tz(0.18) - tz(0.44))

  // Crisp White Claude logos on left & right front suspension upper arms (FormulaDream Top-Down!)
  for (const s of [-1, 1] as const) {
    ctx.save()
    ctx.translate(tx(s * 0.45), tz(-1.42))
    ctx.rotate(s * Math.PI / 2)
    ctx.fillStyle = '#ffffff'
    ctx.font = '700 22px Georgia, serif'
    ctx.fillText('Claude', 0, 0)
    ctx.restore()
  }

  const tex = new T.CanvasTexture(canvas)
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 8
  tex.needsUpdate = true
  return tex
}

// ----------------------------------------------------------------------------
// 3. REAR WING FRONT/BACK & INNER ENDPLATE TEXTURE (1024 x 512)
//    Top half (y: 0..256)    = Rear Wing Front Face (carbon + ATLASSIAN)
//    Bottom half (y: 256..512) = Rear Wing Back Face (cyan-blue + BARCLAYS)
// ----------------------------------------------------------------------------
function makeFW48RearWingTexture(): T.CanvasTexture {
  const W = 1024
  const H = 512
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')!

  // Top half: Front face of Rear Wing — Carbon + bold white ATLASSIAN (Images 1, 2, 5)
  drawCarbonPattern(ctx, 0, 0, W, 256)
  ctx.fillStyle = '#ffffff'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = '900 108px "Arial Black", sans-serif'
  ctx.fillText('ATLASSIAN', W * 0.5, 134)

  // Bottom half: Rear face of DRS Flap — Deep Metallic Williams Royal Blue + Silver-White BARCLAYS (FormulaDream Rear View!)
  const bg = ctx.createLinearGradient(0, 256, 0, 512)
  bg.addColorStop(0, '#1645b0')
  bg.addColorStop(0.55, '#0c2c82')
  bg.addColorStop(1, '#071b54')
  ctx.fillStyle = bg
  ctx.fillRect(0, 256, W, 256)
  drawBarclaysEagle(ctx, W * 0.16, 368, 48)
  ctx.fillStyle = '#dce6f4'
  ctx.font = 'italic 900 92px "Trebuchet MS", "Arial Black", sans-serif'
  ctx.fillText('BARCLAYS', W * 0.56, 372)

  const tex = new T.CanvasTexture(canvas)
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 8
  tex.needsUpdate = true
  return tex
}

// ----------------------------------------------------------------------------
// 4. REAR WING INNER ENDPLATE TEXTURE (512 x 512) — Carbon + 'nuveen' (Images 3 & 4)
// ----------------------------------------------------------------------------
function makeNuveenTexture(): T.CanvasTexture {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 512
  const ctx = c.getContext('2d')!
  drawCarbonPattern(ctx, 0, 0, 512, 512)
  ctx.fillStyle = '#eef4fb'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = '600 84px Georgia, serif'
  ctx.fillText('nuveen', 256, 210)
  const tex = new T.CanvasTexture(c)
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

// ----------------------------------------------------------------------------
// 4B. DEDICATED FRONT WING MAP (1024 x 512) — ZERO NOSE GHOSTING!
//     Top half (y: 0..256)    = Lower White Mainplane Strip + Purple 'kraken'
//     Bottom half (y: 256..512) = Upper Dark Carbon Flaps + White 'ATLASSIAN' & Peak
// ----------------------------------------------------------------------------
function makeFW48FrontWingTexture(): T.CanvasTexture {
  const W = 1024
  const H = 512
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')!

  const fx = (x: number) => ((0.82 - x) / 1.64) * W
  const fz = (z: number, yBase: number) => yBase + (1 - (z + 2.75) / 0.80) * 256

  // TOP HALF: Lower Mainplane (y < 0.168) — Crisp White Wing Mainplane + Purple 'kraken'
  drawCarbonPattern(ctx, 0, 0, W, 256)
  for (const s of [-1, 1] as const) {
    // Sleek swept white mainplane surface from nose pylon out to endplate
    ctx.fillStyle = '#f1f5fb'
    ctx.beginPath()
    ctx.moveTo(fx(s * 0.10), fz(-2.68, 0))
    ctx.lineTo(fx(s * 0.74), fz(-2.52, 0))
    ctx.lineTo(fx(s * 0.74), fz(-2.22, 0))
    ctx.lineTo(fx(s * 0.10), fz(-2.36, 0))
    ctx.closePath()
    ctx.fill()

    // Purple 'kraken' aligned cleanly along the swept white mainplane (exact match to Image 1!)
    ctx.save()
    ctx.translate(fx(s * 0.42), fz(-2.49, 0))
    ctx.rotate(s * -0.22)
    ctx.fillStyle = '#5b45d9'
    ctx.font = '900 44px "Trebuchet MS", sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText('kraken', 0, 0)
    ctx.restore()
  }

  // BOTTOM HALF: Upper Carbon Flaps (y >= 0.168) — Pure Carbon + White 'ATLASSIAN' + White Peak
  drawCarbonPattern(ctx, 0, 256, W, 256)
  for (const s of [-1, 1] as const) {
    ctx.save()
    ctx.translate(fx(s * 0.45), fz(-2.31, 256))
    ctx.rotate(s * -0.18)
    ctx.fillStyle = '#ffffff'
    ctx.font = '900 38px "Arial Black", sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText('ATLASSIAN', 0, 0)
    ctx.restore()
    drawAtlassianPeak(ctx, fx(s * 0.48), fz(-2.14, 256), 54, s < 0)
  }

  const tex = new T.CanvasTexture(canvas)
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 8
  tex.needsUpdate = true
  return tex
}

// ----------------------------------------------------------------------------
// 4C. DEDICATED FRONT WING ENDPLATE MAP (512 x 512) — Pure Carbon + betway/JACKPOT CITY & airia!
//     Top half (y: 0..256)    = Outer Face (betway + JACKPOT CITY)
//     Bottom half (y: 256..512) = Inner Face (airia)
// ----------------------------------------------------------------------------
function makeFW48FwEndplateTexture(): T.CanvasTexture {
  const W = 512
  const H = 512
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const ctx = c.getContext('2d')!
  drawCarbonPattern(ctx, 0, 0, W, H)

  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  // Outer face (top half): crisp white betway + JACKPOT CITY (exact match to Image 1!)
  ctx.fillStyle = '#ffffff'
  ctx.font = '900 62px "Arial Black", sans-serif'
  ctx.fillText('betway', W * 0.52, 92)
  ctx.font = '900 40px "Arial Black", sans-serif'
  ctx.fillText('JACKPOT CITY', W * 0.50, 178)

  // Inner face (bottom half): crisp white airia
  ctx.fillStyle = '#ffffff'
  ctx.font = '800 58px "Trebuchet MS", sans-serif'
  ctx.fillText('airia', W * 0.50, 368)

  const tex = new T.CanvasTexture(c)
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 8
  tex.needsUpdate = true
  return tex
}

// ----------------------------------------------------------------------------
// 5. JACKPOT CITY ROULETTE WHEEL COVER TEXTURE (Image 6!)
//    Draws directly onto the 2 exact wheel cover UV circles of r26's wheel_hub
//    (preserving GLB flipY = false and darkening spoke islands to carbon!)
// ----------------------------------------------------------------------------
function makeJackpotWheelTexture(baseMap: T.Texture | null): T.CanvasTexture {
  const S = 1024
  const c = document.createElement('canvas')
  c.width = c.height = S
  const ctx = c.getContext('2d')!

  // Clean deep carbon background across the whole wheel-hub sheet (eliminates bright white Audi spoke islands!)
  drawCarbonPattern(ctx, 0, 0, S, S)

  // Exact wheel disc centers in r26_sauber_wheel_hub_007.png (flipY = false):
  // Top-left disc at (0.30, 0.30), bottom-right disc at (0.70, 0.70), radius ~0.245
  const discs = [
    { cx: S * 0.30, cy: S * 0.30, r: S * 0.242 },
    { cx: S * 0.70, cy: S * 0.70, r: S * 0.242 },
  ]
  const nums = ['20', '19', '14', '31', '34', '8', '20', '14', '17', '4', '25', '1', '28', '12', '35', '3', '26', '0', '32', '15', '19', '4', '21', '2']

  for (const { cx, cy, r } of discs) {
    ctx.save()
    ctx.translate(cx, cy)

    // Deep glossy carbon outer dish
    ctx.beginPath()
    ctx.arc(0, 0, r, 0, Math.PI * 2)
    ctx.fillStyle = '#0d1016'
    ctx.fill()

    // Outer metallic rim lip
    ctx.strokeStyle = '#2c3340'
    ctx.lineWidth = r * 0.05
    ctx.stroke()

    // Roulette numbered outer ring (purple / white / dark black segments matching Image 6!)
    const rRouletteOut = r * 0.90
    const rRouletteIn = r * 0.72
    const nSeg = nums.length
    for (let i = 0; i < nSeg; i++) {
      const a0 = (i / nSeg) * Math.PI * 2
      const a1 = ((i + 1) / nSeg) * Math.PI * 2
      const am = (a0 + a1) * 0.5
      ctx.beginPath()
      ctx.arc(0, 0, rRouletteOut, a0, a1)
      ctx.arc(0, 0, rRouletteIn, a1, a0, true)
      ctx.closePath()
      const mod = i % 3
      ctx.fillStyle = mod === 0 ? '#7e22ce' : mod === 1 ? '#f1f5f9' : '#11141c'
      ctx.fill()
      ctx.strokeStyle = '#94a3b8'
      ctx.lineWidth = 1.4
      ctx.stroke()

      // Number inside each roulette slot
      ctx.save()
      ctx.rotate(am + Math.PI / 2)
      ctx.fillStyle = mod === 1 ? '#0f172a' : '#ffffff'
      ctx.font = `900 ${Math.round(r * 0.078)}px Arial, sans-serif`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(nums[i], 0, -(rRouletteOut + rRouletteIn) * 0.5)
      ctx.restore()
    }

    // Dark inner ring band with curved white "JACKPOT CITY" branding (2 opposite arcs)
    ctx.beginPath()
    ctx.arc(0, 0, r * 0.70, 0, Math.PI * 2)
    ctx.fillStyle = '#11141b'
    ctx.fill()

    for (const baseAng of [0, Math.PI]) {
      const label = 'JACKPOT CITY'
      ctx.save()
      ctx.fillStyle = '#f8fafc'
      ctx.font = `900 ${Math.round(r * 0.096)}px "Arial Black", sans-serif`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      const span = 1.48
      for (let i = 0; i < label.length; i++) {
        const a = baseAng - span * 0.5 + (i / (label.length - 1)) * span
        ctx.save()
        ctx.rotate(a)
        ctx.fillText(label[i], 0, -r * 0.60)
        ctx.restore()
      }
      ctx.restore()
    }

    // Woven carbon recessed spoke cavity
    ctx.beginPath()
    ctx.arc(0, 0, r * 0.48, 0, Math.PI * 2)
    ctx.fillStyle = '#141820'
    ctx.fill()
    for (let s = 0; s < 12; s++) {
      const a = (s / 12) * Math.PI * 2
      ctx.strokeStyle = '#283040'
      ctx.lineWidth = r * 0.042
      ctx.beginPath()
      ctx.moveTo(Math.cos(a) * r * 0.28, Math.sin(a) * r * 0.28)
      ctx.lineTo(Math.cos(a) * r * 0.47, Math.sin(a) * r * 0.47)
      ctx.stroke()
    }

    // Iconic crimson-red inner lock ring around the center nut (exact match to Image 6!)
    ctx.beginPath()
    ctx.arc(0, 0, r * 0.30, 0, Math.PI * 2)
    ctx.strokeStyle = '#ef233c'
    ctx.lineWidth = r * 0.062
    ctx.stroke()

    ctx.beginPath()
    ctx.arc(0, 0, r * 0.21, 0, Math.PI * 2)
    ctx.fillStyle = '#0a0c10'
    ctx.fill()

    ctx.restore()
  }

  const tex = new T.CanvasTexture(c)
  tex.colorSpace = T.SRGBColorSpace
  tex.flipY = baseMap ? baseMap.flipY : false
  tex.anisotropy = 8
  tex.needsUpdate = true
  return tex
}

// ----------------------------------------------------------------------------
// 6. YELLOW MEDIUM PIRELLI P ZERO SIDEWALL TEXTURE (Image 6!)
//    Recolors red Soft markings from the real GLB sidewall into crisp Yellow Medium!
// ----------------------------------------------------------------------------
function makeYellowMediumSidewall(src: T.Texture): T.CanvasTexture {
  const img = src.image as HTMLImageElement | HTMLCanvasElement | ImageBitmap
  const S = 1024
  const c = document.createElement('canvas')
  c.width = c.height = S
  const ctx = c.getContext('2d')!
  ctx.drawImage(img as CanvasImageSource, 0, 0, S, S)
  const data = ctx.getImageData(0, 0, S, S)
  const d = data.data
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i], g = d[i + 1], b = d[i + 2]
    // Detect Pirelli red pixels (strong red, low green/blue) while leaving white FIA barcode untouched
    if (r > 110 && r - g > 55 && r - b > 55) {
      d[i] = Math.min(255, Math.round(r * 1.04))
      d[i + 1] = Math.min(255, Math.round(r * 0.88))
      d[i + 2] = Math.round(b * 0.25)
    }
  }
  ctx.putImageData(data, 0, 0)
  const tex = new T.CanvasTexture(c)
  tex.colorSpace = T.SRGBColorSpace
  tex.flipY = src.flipY
  tex.wrapS = src.wrapS
  tex.wrapT = src.wrapT
  tex.anisotropy = 8
  tex.needsUpdate = true
  return tex
}

// ----------------------------------------------------------------------------
// 7. CAR-SPACE GPU PROJECTION SHADER INJECTOR
//    Projects side, top-down, rear-wing & inner-endplate maps seamlessly onto
//    the real 2026 GLB mesh with metallic Duracell copper sheen & carbon zones!
// ----------------------------------------------------------------------------
function applyFW48LiveryShader(
  mat: T.MeshStandardMaterial,
  carMat: T.Matrix4,
  maps: {
    side: T.CanvasTexture
    top: T.CanvasTexture
    rear: T.CanvasTexture
    nuveen: T.CanvasTexture
    frontWing: T.CanvasTexture
    fwEndplate: T.CanvasTexture
  },
  isCarbonMesh: boolean,
) {
  mat.customProgramCacheKey = () => (isCarbonMesh ? 'fw48-carbon-v5' : 'fw48-paint-v5')
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uCarMat = { value: carMat }
    shader.uniforms.uSideMap = { value: maps.side }
    shader.uniforms.uTopMap = { value: maps.top }
    shader.uniforms.uRearMap = { value: maps.rear }
    shader.uniforms.uNuveenMap = { value: maps.nuveen }
    shader.uniforms.uFrontWingMap = { value: maps.frontWing }
    shader.uniforms.uFwEndplateMap = { value: maps.fwEndplate }
    shader.uniforms.uIsCarbon = { value: isCarbonMesh ? 1.0 : 0.0 }

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform mat4 uCarMat;
        varying vec3 vCarPos;
        varying vec3 vCarNrm;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vCarPos = (uCarMat * vec4(transformed, 1.0)).xyz;
        vCarNrm = normalize(mat3(uCarMat) * objectNormal);`,
      )

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform sampler2D uSideMap;
        uniform sampler2D uTopMap;
        uniform sampler2D uRearMap;
        uniform sampler2D uNuveenMap;
        uniform sampler2D uFrontWingMap;
        uniform sampler2D uFwEndplateMap;
        uniform float uIsCarbon;
        varying vec3 vCarPos;
        varying vec3 vCarNrm;`,
      )
      .replace(
        '#include <map_fragment>',
        `vec3 cn = normalize(vCarNrm);
        float zNorm = clamp((vCarPos.z + 2.75) / 5.50, 0.0, 1.0);
        float yNorm = clamp(vCarPos.y / 1.25, 0.0, 1.0);
        bool isRight = vCarPos.x >= 0.0;

        // Side map (top half = Left, bottom half = Right — un-mirrored on both sides!)
        vec2 sideUV = isRight
          ? vec2(1.0 - zNorm, yNorm * 0.5)
          : vec2(zNorm, 0.5 + yNorm * 0.5);
        vec3 sideCol = texture2D(uSideMap, sideUV).rgb;

        // Top-down map (upright nose stack + engine cover top)
        vec2 topUV = vec2(clamp((0.96 - vCarPos.x) / 1.92, 0.0, 1.0), zNorm);
        vec3 topCol = texture2D(uTopMap, topUV).rgb;

        // Exact 3D separation between Nose Cone (high) and Front Wing (low + outboard)!
        float noseFloorY = 0.165 + max(0.0, (vCarPos.z + 2.58) * 0.19);
        bool inFrontWingZ = vCarPos.z < -1.96;
        bool onFwEndplate = inFrontWingZ && abs(vCarPos.x) > 0.68 && vCarPos.y < 0.44;
        bool onFrontWingFoil = inFrontWingZ && !onFwEndplate && (abs(vCarPos.x) > 0.135 || vCarPos.y < noseFloorY);
        bool onNoseCone = inFrontWingZ && !onFwEndplate && !onFrontWingFoil;

        bool onRearWingZone = vCarPos.z > 2.02 && vCarPos.y > 0.74 && abs(vCarPos.x) < 0.525;
        bool onRearWingFoil = onRearWingZone && abs(cn.z) > 0.22;
        bool onRearInnerEP = vCarPos.z > 1.96 && vCarPos.y > 0.44 && abs(vCarPos.x) > 0.46 && (vCarPos.x * cn.x < -0.15);
        bool onNoseTop = (onNoseCone || (vCarPos.z >= -1.96 && vCarPos.z < -0.25 && abs(vCarPos.x) < 0.36)) && cn.y > 0.46;
        bool onFlatUpperTop = vCarPos.z >= -0.25 && vCarPos.z < 1.92 && vCarPos.y > 0.45 && cn.y > 0.74;
        bool onHalo = vCarPos.z > -0.74 && vCarPos.z < 0.28 && vCarPos.y > 0.74 && vCarPos.y < 0.99 && abs(vCarPos.x) < 0.38
          && (vCarPos.z < 0.14 || abs(vCarPos.x) > 0.185);
        bool onTCamZone = vCarPos.y > 1.045 && vCarPos.z > 0.05 && vCarPos.z < 0.65 && abs(vCarPos.x) < 0.26;
        bool onRearCrashCenter = vCarPos.z > 1.84 && abs(vCarPos.x) < 0.22 && vCarPos.y < 0.66;
        bool onEngineCover = vCarPos.z > 0.16 && vCarPos.z < 1.92 && vCarPos.y > 0.60 && abs(vCarPos.x) < 0.36;

        vec3 liveryCol = sideCol;
        if (onHalo || onTCamZone) {
          liveryCol = vec3(0.015, 0.017, 0.023);
        } else if (onRearCrashCenter) {
          liveryCol = vec3(0.014, 0.016, 0.022);
        } else if (onFwEndplate) {
          // Pure carbon front-wing endplates with crisp betway/JACKPOT CITY (outer) & airia (inner) — ZERO pink/blue bleed!
          float fwEpU = clamp((vCarPos.z + 2.66) / 0.62, 0.0, 1.0);
          float fwEpV = clamp((vCarPos.y - 0.09) / 0.30, 0.0, 1.0);
          float outFace = vCarPos.x * cn.x;
          if (outFace > 0.35 && abs(vCarPos.x) < 0.84) {
            liveryCol = texture2D(uFwEndplateMap, vec2(isRight ? 1.0 - fwEpU : fwEpU, 0.5 + fwEpV * 0.5)).rgb;
          } else if (outFace < -0.35) {
            liveryCol = texture2D(uFwEndplateMap, vec2(isRight ? fwEpU : 1.0 - fwEpU, fwEpV * 0.5)).rgb;
          } else {
            liveryCol = vec3(0.016, 0.018, 0.024);
          }
        } else if (onFrontWingFoil) {
          // Dedicated front wing shader: white lower mainplane (y < 0.162) + dark carbon upper flaps (y >= 0.162),
          // keeping vertical pylons & flap actuator strakes (abs(cn.x) > 0.55) pure dark carbon!
          if (cn.y > 0.42 && abs(cn.x) < 0.55) {
            float fwU = clamp((0.82 - vCarPos.x) / 1.64, 0.0, 1.0);
            float fwZ = clamp((vCarPos.z + 2.75) / 0.80, 0.0, 1.0);
            if (vCarPos.z < -2.39 && vCarPos.y < 0.22) {
              liveryCol = texture2D(uFrontWingMap, vec2(fwU, 0.5 + fwZ * 0.5)).rgb;
            } else {
              liveryCol = texture2D(uFrontWingMap, vec2(fwU, fwZ * 0.5)).rgb;
            }
          } else {
            liveryCol = vec3(0.016, 0.018, 0.024);
          }
        } else if (onRearWingZone) {
          if (onRearWingFoil) {
            if (cn.z < 0.0) {
              vec2 rwUV = vec2(clamp((0.54 - vCarPos.x) / 1.08, 0.0, 1.0), 0.5 + clamp((vCarPos.y - 0.76) / 0.30, 0.0, 1.0) * 0.5);
              liveryCol = texture2D(uRearMap, rwUV).rgb;
            } else {
              vec2 rwUV = vec2(clamp((vCarPos.x + 0.54) / 1.08, 0.0, 1.0), clamp((vCarPos.y - 0.78) / 0.28, 0.0, 1.0) * 0.5);
              liveryCol = texture2D(uRearMap, rwUV).rgb;
            }
          } else {
            liveryCol = vec3(0.015, 0.017, 0.022);
          }
        } else if (onRearInnerEP) {
          float epU = clamp((vCarPos.z - 2.04) / 0.62, 0.0, 1.0);
          float epV = clamp((vCarPos.y - 0.48) / 0.52, 0.0, 1.0);
          liveryCol = texture2D(uNuveenMap, vec2(isRight ? epU : 1.0 - epU, epV)).rgb;
        } else if (onNoseTop) {
          float blend = smoothstep(0.46, 0.72, cn.y);
          liveryCol = mix(sideCol, topCol, blend);
        } else if (onFlatUpperTop) {
          float blend = smoothstep(0.74, 0.90, cn.y);
          liveryCol = mix(sideCol, topCol, blend);
        }

        if (uIsCarbon > 0.5) {
          #include <map_fragment>
          bool carbonLiveryZone =
            onEngineCover ||
            onRearWingZone ||
            onRearInnerEP ||
            onFrontWingFoil ||
            onFwEndplate ||
            (vCarPos.z > -0.96 && vCarPos.z < -0.34 && abs(vCarPos.x) > 0.62 && vCarPos.y > 0.08 && vCarPos.y < 0.44);
          if (carbonLiveryZone) {
            diffuseColor.rgb = liveryCol;
          }
        } else {
          diffuseColor.rgb = liveryCol;
        }`,
      )
      .replace(
        '#include <metalnessmap_fragment>',
        `#include <metalnessmap_fragment>
        // Boost metallic brushed copper-bronze gleam strictly on the raised Duracell airbox hood!
        if (vCarPos.z > 0.16 && vCarPos.z < 0.44 && vCarPos.y > 0.855 && vCarPos.y < 1.05 && abs(vCarPos.x) < 0.18) {
          metalnessFactor = 0.84;
        } else if (uIsCarbon > 0.5 && vCarPos.z > 0.16 && vCarPos.z < 1.92 && vCarPos.y > 0.60 && abs(vCarPos.x) < 0.36) {
          metalnessFactor = 0.28;
        }`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        if (vCarPos.z > 0.16 && vCarPos.z < 0.44 && vCarPos.y > 0.855 && vCarPos.y < 1.05 && abs(vCarPos.x) < 0.18) {
          roughnessFactor = 0.24;
        } else if (uIsCarbon > 0.5 && vCarPos.z > 0.16 && vCarPos.z < 1.92 && vCarPos.y > 0.60 && abs(vCarPos.x) < 0.36) {
          roughnessFactor = 0.28;
        }`,
      )
  }
  mat.needsUpdate = true
}

export async function buildFW48(env: T.Texture): Promise<LoadedF1> {
  // Load the genuine AAA 2026 F1 Blender chassis with the exact same animated F1 driver,
  // steering wheel, wheels, rain light & AI clone rig as the other 10 cars!
  const car = await loadF1Glb(
    './r26.glb',
    'Williams FW48',
    {
      steer: 'STEER_WHEEL',
      drs: [],
      wheels: [
        ['WHEEL_LF', 'WHEEL_LF', true, -2.282],
        ['WHEEL_RF', 'WHEEL_RF', true, 2.282],
        ['WHEEL_LR', 'WHEEL_LR', false, 0],
        ['WHEEL_RR', 'WHEEL_RR', false, 0],
      ],
    },
    env,
  )

  car.group.updateMatrixWorld(true)
  const invGroup = new T.Matrix4().copy(car.group.matrixWorld).invert()

  const maps = {
    side: makeFW48SideTexture(),
    top: makeFW48TopTexture(),
    rear: makeFW48RearWingTexture(),
    nuveen: makeNuveenTexture(),
    frontWing: makeFW48FrontWingTexture(),
    fwEndplate: makeFW48FwEndplateTexture(),
  }

  let jackpotWheelTex: T.CanvasTexture | null = null
  let yellowSidewallTex: T.CanvasTexture | null = null

  car.group.traverse((obj) => {
    if (!(obj instanceof T.Mesh)) return
    const mat = obj.material as T.MeshStandardMaterial
    if (!mat || !mat.name) return
    const mn = mat.name.toLowerCase()

    // Hide all original Audi/Sauber sponsor decals & #27 number meshes
    if (mn.includes('sauber_decals') || mn.includes('sauber_number')) {
      obj.visible = false
      return
    }

    // Replace wheel hub texture with custom Williams JACKPOT CITY roulette rims (Image 6!)
    if (mn.includes('sauber_wheel_hub')) {
      if (!jackpotWheelTex) jackpotWheelTex = makeJackpotWheelTexture(mat.map)
      const cm = mat.clone()
      cm.map = jackpotWheelTex
      cm.roughness = 0.34
      cm.metalness = 0.42
      cm.envMap = env
      cm.envMapIntensity = 1.05
      cm.needsUpdate = true
      obj.material = cm
      return
    }

    // Recolor Pirelli P Zero sidewall from Red Soft to Yellow Medium (Image 6!)
    if (mn.includes('sidewall') && mat.map?.image) {
      if (!yellowSidewallTex) yellowSidewallTex = makeYellowMediumSidewall(mat.map)
      const cm = mat.clone()
      cm.map = yellowSidewallTex
      cm.needsUpdate = true
      obj.material = cm
      return
    }

    // Barclays sky-cyan wing mirror housing tint
    if (mn.includes('sauber_mirror')) {
      const cm = mat.clone()
      cm.color.setHex(0x16b0ec)
      cm.roughness = 0.16
      cm.metalness = 0.45
      cm.needsUpdate = true
      obj.material = cm
      return
    }

    // Authentic FIA Neon-Yellow T-Cam top cap (matching FormulaDream Williams FW48!)
    if (mn.includes('driver_color')) {
      const cm = mat.clone()
      cm.map = null
      cm.color.setHex(0xe8ff1a)
      cm.emissive?.setHex(0x3a4400)
      cm.roughness = 0.24
      cm.metalness = 0.15
      cm.needsUpdate = true
      obj.material = cm
      return
    }

    // Main painted bodywork -> Williams FW48 glossy car-space livery projection
    if (mn.includes('sauber_paint')) {
      const carMat = new T.Matrix4().copy(invGroup).multiply(obj.matrixWorld)
      const cm = mat.clone()
      cm.map = null
      cm.color.setHex(0xffffff)
      cm.roughness = 0.29
      cm.metalness = 0.26
      cm.envMap = env
      cm.envMapIntensity = 0.95
      applyFW48LiveryShader(cm, carMat, maps, false)
      obj.material = cm
      car.paint = cm
      return
    }

    // Exposed carbon aero parts -> authentic carbon weave + projected Williams carbon sponsors
    if (mn.includes('sauber_carbon1') || mn.includes('sauber_carbon3')) {
      const carMat = new T.Matrix4().copy(invGroup).multiply(obj.matrixWorld)
      const cm = mat.clone()
      cm.envMap = env
      applyFW48LiveryShader(cm, carMat, maps, true)
      obj.material = cm
      return
    }
  })

  // Attach razor-sharp JACKPOT CITY roulette outer rim ring (flush with outer lip so nothing clips it!)
  // + recessed crimson center-lock ring hugging the deep center wheel nut (Image 6!) — auto-clones via cloneF1!
  const rouletteCanvas = document.createElement('canvas')
  rouletteCanvas.width = rouletteCanvas.height = 512
  const rctx = rouletteCanvas.getContext('2d')!
  rctx.clearRect(0, 0, 512, 512)
  rctx.save()
  rctx.translate(256, 256)
  const rNums = ['20', '19', '14', '31', '34', '8', '20', '14', '17', '4', '25', '1', '28', '12', '35', '3', '26', '0', '32', '15', '19', '4', '21', '2']
  for (let i = 0; i < rNums.length; i++) {
    const a0 = (i / rNums.length) * Math.PI * 2
    const a1 = ((i + 1) / rNums.length) * Math.PI * 2
    const am = (a0 + a1) * 0.5
    rctx.beginPath()
    rctx.arc(0, 0, 246, a0, a1)
    rctx.arc(0, 0, 206, a1, a0, true)
    rctx.closePath()
    const mod = i % 3
    rctx.fillStyle = mod === 0 ? '#7e22ce' : mod === 1 ? '#f1f5f9' : '#11141c'
    rctx.fill()
    rctx.strokeStyle = '#94a3b8'
    rctx.lineWidth = 1.5
    rctx.stroke()
    rctx.save()
    rctx.rotate(am + Math.PI / 2)
    rctx.fillStyle = mod === 1 ? '#0f172a' : '#ffffff'
    rctx.font = '900 18px Arial, sans-serif'
    rctx.textAlign = 'center'
    rctx.textBaseline = 'middle'
    rctx.fillText(rNums[i], 0, -226)
    rctx.restore()
  }
  // Inner dark band with curved white JACKPOT CITY lettering (open center reveals real carbon spokes!)
  rctx.beginPath()
  rctx.arc(0, 0, 205, 0, Math.PI * 2)
  rctx.arc(0, 0, 158, Math.PI * 2, 0, true)
  rctx.closePath()
  rctx.fillStyle = 'rgba(12, 15, 22, 0.94)'
  rctx.fill()
  for (const baseAng of [0, Math.PI]) {
    const lbl = 'JACKPOT CITY'
    rctx.fillStyle = '#ffffff'
    rctx.font = '900 22px "Arial Black", sans-serif'
    rctx.textAlign = 'center'
    rctx.textBaseline = 'middle'
    for (let i = 0; i < lbl.length; i++) {
      const a = baseAng - 0.72 + (i / (lbl.length - 1)) * 1.44
      rctx.save()
      rctx.rotate(a)
      rctx.fillText(lbl[i], 0, -181)
      rctx.restore()
    }
  }
  rctx.restore()

  const rouletteTex = new T.CanvasTexture(rouletteCanvas)
  rouletteTex.colorSpace = T.SRGBColorSpace
  rouletteTex.anisotropy = 8
  const rouletteMat = new T.MeshStandardMaterial({
    map: rouletteTex,
    transparent: true,
    alphaTest: 0.08,
    roughness: 0.30,
    metalness: 0.35,
    envMap: env,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    side: T.DoubleSide,
  })
  const rouletteGeo = new T.PlaneGeometry(0.452, 0.452)
  const centerRingGeo = new T.RingGeometry(0.068, 0.084, 32)
  const centerRingMat = new T.MeshStandardMaterial({
    color: 0xef233c,
    roughness: 0.28,
    metalness: 0.45,
    envMap: env,
    side: T.DoubleSide,
  })

  for (const wSpin of car.wheels) {
    const wWorld = new T.Vector3()
    wSpin.getWorldPosition(wWorld)
    const sideSign = wWorld.x < 0 ? -1 : 1
    const hw = (wSpin.userData.tyreHalfWidth as number) || 0.165
    const rotY = sideSign > 0 ? Math.PI / 2 : -Math.PI / 2

    // Outer roulette + JACKPOT CITY ring seated cleanly in front of the outer carbon rim lip
    const disc = new T.Mesh(rouletteGeo, rouletteMat)
    disc.name = 'FW48_ROULETTE_RING'
    disc.rotation.y = rotY
    disc.position.x = sideSign * (hw - 0.002)
    wSpin.add(disc)

    // Recessed crimson center-lock ring sitting naturally inside the deep hub around the nut
    const centerRing = new T.Mesh(centerRingGeo, centerRingMat)
    centerRing.name = 'FW48_HUB_RING'
    centerRing.rotation.y = rotY
    centerRing.position.x = sideSign * (hw - 0.068)
    wSpin.add(centerRing)
  }

  return car
}
