import * as T from 'three'
import { loadF1Glb, type LoadedF1 } from './mercedes.ts'

// ============================================================================
// 2026 HAAS VF-26 — AAA 2026 GLB Chassis + Custom Car-Space Livery System
// Glacier White / Exposed Carbon / Haas Racing Red + Toyota Gazoo Racing GR /
// HAAS / RUCKUS / ORION180 / FIX / ZOOMEX / MIC / Mphasis / PLAY'n GO / #31
// ============================================================================

function drawCarbonPattern(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  ctx.save()
  ctx.fillStyle = '#14171d'
  ctx.fillRect(x, y, w, h)
  ctx.fillStyle = 'rgba(255, 255, 255, 0.032)'
  const step = 10
  for (let py = y; py < y + h; py += step) {
    for (let px = x + ((py / step) % 2) * (step / 2); px < x + w; px += step) {
      ctx.fillRect(px, py, step * 0.5, step * 0.5)
    }
  }
  ctx.restore()
}

// Draw stylized Toyota Gazoo Racing "GR" emblem (bold italic black G + red R)
function drawGRLogo(ctx: CanvasRenderingContext2D, cx: number, cy: number, size: number, angle = 0) {
  ctx.save()
  ctx.translate(cx, cy)
  ctx.rotate(angle)
  ctx.textBaseline = 'middle'
  ctx.font = `italic 900 ${Math.round(size)}px "Arial Black", Impact, sans-serif`
  ctx.textAlign = 'right'
  ctx.fillStyle = '#101318'
  ctx.fillText('G', size * 0.02, 0)
  ctx.textAlign = 'left'
  ctx.fillStyle = '#e10600'
  ctx.fillText('R', -size * 0.02, 0)
  ctx.restore()
}

// Draw Haas red 'H' crest emblem
function drawHaasEmblem(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number) {
  ctx.save()
  ctx.translate(cx, cy)
  ctx.beginPath()
  ctx.arc(0, 0, r, 0, Math.PI * 2)
  ctx.fillStyle = '#e10600'
  ctx.fill()
  ctx.fillStyle = '#ffffff'
  ctx.font = `italic 900 ${Math.round(r * 1.35)}px "Arial Black", sans-serif`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText('H', 0, r * 0.06)
  ctx.restore()
}

// Draw crisp US Flag badge on the VF-26 nose
function drawUSFlag(ctx: CanvasRenderingContext2D, cx: number, cy: number, w: number, h: number) {
  ctx.save()
  ctx.translate(cx - w / 2, cy - h / 2)
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, w, h)
  const stripeH = h / 13
  ctx.fillStyle = '#c8102e'
  for (let i = 0; i < 13; i += 2) {
    ctx.fillRect(0, i * stripeH, w, stripeH)
  }
  ctx.fillStyle = '#0a3161'
  ctx.fillRect(0, 0, w * 0.42, stripeH * 7)
  ctx.fillStyle = '#ffffff'
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 4; c++) {
      ctx.fillRect(w * 0.05 + c * w * 0.095, h * 0.08 + r * h * 0.16, 2.2, 2.2)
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
function makeVF26SideTexture(): T.CanvasTexture {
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
    const dir = isRight ? -1 : 1

    ctx.save()
    ctx.beginPath()
    ctx.rect(0, yBase, W, halfH)
    ctx.clip()

    // Base Glacier Pearl White across main bodywork (nose top, sidepods, engine cover, shark fin)
    const whiteGrad = ctx.createLinearGradient(0, py(1.12), 0, py(0.16))
    whiteGrad.addColorStop(0, '#f5f7fa')
    whiteGrad.addColorStop(0.55, '#ebeff5')
    whiteGrad.addColorStop(1, '#cfd6e0')
    ctx.fillStyle = whiteGrad
    ctx.fillRect(0, yBase, W, halfH)

    // Exposed carbon floor & lower skirt
    drawCarbonPattern(ctx, 0, py(0.18), W, py(0) - py(0.18))

    // Sloped dark carbon lower nose flank (front of front axle to cockpit bulkhead)
    ctx.beginPath()
    ctx.moveTo(px(-2.75), py(0.0))
    ctx.lineTo(px(-2.75), py(0.22))
    ctx.lineTo(px(-1.65), py(0.42))
    ctx.lineTo(px(-0.98), py(0.51))
    ctx.lineTo(px(-0.32), py(0.53))
    ctx.lineTo(px(-0.32), py(0.0))
    ctx.closePath()
    ctx.fillStyle = '#13161c'
    ctx.fill()

    // Crisp ORION180 silver-white chassis flank panel ahead of sidepod (exact match to Side View!)
    ctx.beginPath()
    ctx.moveTo(px(-0.96), py(0.51))
    ctx.lineTo(px(-0.36), py(0.51))
    ctx.lineTo(px(-0.36), py(0.37))
    ctx.lineTo(px(-0.96), py(0.37))
    ctx.closePath()
    ctx.fillStyle = '#d7dde6'
    ctx.fill()

    // Exposed dark carbon lower rear engine-cover undercut wedge ahead of rear wheel (Side View!)
    ctx.beginPath()
    ctx.moveTo(px(1.15), py(0.16))
    ctx.lineTo(px(1.42), py(0.52))
    ctx.lineTo(px(1.96), py(0.56))
    ctx.lineTo(px(1.96), py(0.16))
    ctx.closePath()
    ctx.fillStyle = '#13161d'
    ctx.fill()

    // Signature Sweeping Haas Racing Red Accent Band (nose edge -> sidepod shoulder -> rear flare!)
    ctx.beginPath()
    ctx.moveTo(px(-2.68), py(0.225))
    ctx.lineTo(px(-1.65), py(0.428))
    ctx.lineTo(px(-0.98), py(0.535))
    ctx.lineTo(px(-0.38), py(0.555))
    ctx.lineTo(px(-0.38), py(0.518))
    ctx.lineTo(px(-0.98), py(0.502))
    ctx.lineTo(px(-1.65), py(0.412))
    ctx.lineTo(px(-2.68), py(0.212))
    ctx.closePath()
    ctx.fillStyle = '#e10600'
    ctx.fill()

    // Main sweeping red shoulder stripe from behind cockpit along engine cover down behind sidepod!
    ctx.beginPath()
    ctx.moveTo(px(-0.18), py(0.595))
    ctx.lineTo(px(0.65), py(0.605))
    ctx.lineTo(px(1.38), py(0.625))
    ctx.lineTo(px(1.78), py(0.585))
    ctx.lineTo(px(1.44), py(0.485))
    ctx.lineTo(px(1.20), py(0.535))
    ctx.lineTo(px(0.55), py(0.555))
    ctx.lineTo(px(-0.18), py(0.565))
    ctx.closePath()
    ctx.fillStyle = '#e10600'
    ctx.fill()

    // --- ICONIC HAAS RACING RED AIRBOX (RUCKUS!) ---
    const airX0 = Math.min(px(0.16), px(0.84))
    const airW = Math.abs(px(0.84) - px(0.16))
    const airGrad = ctx.createLinearGradient(0, py(1.09), 0, py(0.84))
    airGrad.addColorStop(0, '#ee110a')
    airGrad.addColorStop(0.65, '#c90600')
    airGrad.addColorStop(1, '#8c0400')
    ctx.fillStyle = airGrad
    ctx.fillRect(airX0, py(1.09), airW, py(0.845) - py(1.09))

    // --- REAR WING OUTER ENDPLATE: Sleek Gloss Carbon + PLAY'n GO + SINGHA ---
    const rwX0 = Math.min(px(1.98), px(2.74))
    const rwW = Math.abs(px(2.74) - px(1.98))
    drawCarbonPattern(ctx, rwX0, py(1.12), rwW, py(0.42) - py(1.12))
    // Subtle dark silver/blue panel top strip for PLAY'n GO
    ctx.fillStyle = '#252b36'
    ctx.fillRect(rwX0 + 8, py(1.00), rwW - 16, py(0.82) - py(1.00))

    // Exposed carbon rear crash box
    ctx.fillStyle = '#12151c'
    ctx.fillRect(Math.min(px(2.05), px(2.74)), py(0.44), Math.abs(px(2.74) - px(2.05)), py(0.24) - py(0.44))

    // =========================================================================
    // CRISP UN-MIRRORED HAAS VF-26 SPONSOR LOGOS
    // =========================================================================
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'

    // 1. RUCKUS in crisp white on Red Airbox
    ctx.fillStyle = '#ffffff'
    ctx.font = '900 26px "Arial Black", sans-serif'
    ctx.fillText('RUCKUS', px(0.50), py(0.955))

    // 2. GIANT Toyota Gazoo Racing "GR" (black G + red R) across white Engine Cover & Shark Fin!
    drawGRLogo(ctx, px(1.30), py(0.81), 134, dir * 0.08)

    // 3. MASSIVE Slanted Black "HAAS" Wordmark across White Sidepod Flank!
    ctx.save()
    ctx.translate(px(0.54), py(0.355))
    ctx.rotate(dir * 0.14)
    ctx.fillStyle = '#0f1218'
    ctx.font = 'italic 900 108px "Arial Black", Impact, sans-serif'
    ctx.fillText('HAAS', 0, 0)
    // Signature Haas horizontal speed slash across the middle of the wordmark
    ctx.fillStyle = '#ebeff5'
    ctx.fillRect(-165, -4, 330, 5)
    ctx.restore()

    // 4. Bold Black "FIX" on front corner of white sidepod
    ctx.fillStyle = '#101318'
    ctx.font = '900 32px "Arial Black", sans-serif'
    ctx.fillText('FIX', px(-0.18), py(0.425))

    // 5. ORION180 INSURANCE on front chassis flank panel
    ctx.fillStyle = '#12151c'
    ctx.font = '900 22px "Arial Black", sans-serif'
    ctx.fillText('ORION', px(-0.74), py(0.455))
    ctx.fillStyle = '#e10600'
    ctx.fillText('180', px(-0.56), py(0.455))
    ctx.fillStyle = '#1e2430'
    ctx.font = '800 13px Arial, sans-serif'
    ctx.fillText('INSURANCE', px(-0.66), py(0.405))

    // 6. ZOOMEX in crisp white on Carbon Bargeboard
    ctx.fillStyle = '#ffffff'
    ctx.font = '900 24px "Arial Black", sans-serif'
    ctx.fillText('ZOOMEX', px(-0.64), py(0.245))

    // 7. Nose Side Flank micro-sponsors: infobip + UChicago + FIA
    ctx.fillStyle = '#ff6a00'
    ctx.beginPath()
    ctx.arc(px(-1.92), py(0.305), 5, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#ffffff'
    ctx.font = '700 16px "Trebuchet MS", sans-serif'
    ctx.fillText('infobip', px(-1.78), py(0.305))
    ctx.font = '700 13px Arial, sans-serif'
    ctx.fillText('UChicago', px(-1.46), py(0.365))
    ctx.font = '800 13px Arial, sans-serif'
    ctx.fillText('FIA', px(-1.24), py(0.415))

    // 8. Rear Wing Outer Endplate: PLAY'n GO (blue + red box) + SINGHA
    ctx.fillStyle = '#38bdf8'
    ctx.font = 'italic 900 22px "Arial Black", sans-serif'
    ctx.fillText("PLAY'n", px(2.26), py(0.91))
    ctx.fillStyle = '#e10600'
    ctx.fillRect(px(2.44) - 24, py(0.91) - 16, 48, 32)
    ctx.fillStyle = '#ffffff'
    ctx.font = '900 24px "Arial Black", sans-serif'
    ctx.fillText('GO', px(2.44), py(0.91))
    ctx.fillStyle = '#a8925a'
    ctx.font = '900 20px Georgia, serif'
    ctx.fillText('SINGHA', px(2.36), py(0.68))

    ctx.restore()
  }

  drawHalf(false)
  drawHalf(true)

  const tex = new T.CanvasTexture(canvas)
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 8
  tex.needsUpdate = true
  return tex
}

// ----------------------------------------------------------------------------
// 2. TOP-DOWN LIVERY TEXTURE (1024 x 2048) — strictly separated from Front Wing!
// ----------------------------------------------------------------------------
function makeVF26TopTexture(): T.CanvasTexture {
  const W = 1024
  const H = 2048
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')!

  const tx = (x: number) => ((0.96 - x) / 1.92) * W
  const tz = (z: number) => (1 - (z + 2.75) / 5.5) * H

  drawCarbonPattern(ctx, 0, 0, W, H)

  // Crisp Glacier White Nose Cone
  const noseGrad = ctx.createLinearGradient(tx(0.32), 0, tx(-0.32), 0)
  noseGrad.addColorStop(0, '#dde2ea')
  noseGrad.addColorStop(0.5, '#f6f8fb')
  noseGrad.addColorStop(1, '#dde2ea')
  ctx.fillStyle = noseGrad
  ctx.beginPath()
  ctx.moveTo(tx(0.34), tz(-0.35))
  ctx.lineTo(tx(0.24), tz(-1.20))
  ctx.lineTo(tx(0.145), tz(-2.15))
  ctx.quadraticCurveTo(tx(0.118), tz(-2.60), tx(0), tz(-2.645))
  ctx.quadraticCurveTo(tx(-0.118), tz(-2.60), tx(-0.145), tz(-2.15))
  ctx.lineTo(tx(-0.24), tz(-1.20))
  ctx.lineTo(tx(-0.34), tz(-0.35))
  ctx.closePath()
  ctx.fill()

  // Signature crisp Haas Racing Red border around the nose edges & tip
  ctx.strokeStyle = '#e10600'
  ctx.lineWidth = 8
  ctx.stroke()

  // Iconic Matte Black Front Bulkhead V-Panel ahead of Halo with Red Chevron Trim (FormulaDream Top View!)
  ctx.beginPath()
  ctx.moveTo(tx(0.28), tz(-0.38))
  ctx.lineTo(tx(0.20), tz(-0.92))
  ctx.lineTo(tx(0), tz(-1.02))
  ctx.lineTo(tx(-0.20), tz(-0.92))
  ctx.lineTo(tx(-0.28), tz(-0.38))
  ctx.closePath()
  ctx.fillStyle = '#181b22'
  ctx.fill()
  ctx.strokeStyle = '#e10600'
  ctx.lineWidth = 7
  ctx.stroke()

  // Authentic VF-26 Nose Sponsor Stack (cockpit -> nose tip, upright from front view!)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'

  // Bold Black #31 (Esteban Ocon!)
  ctx.fillStyle = '#101318'
  ctx.font = 'italic 900 84px "Arial Black", sans-serif'
  ctx.fillText('31', tx(0), tz(-1.16))

  // Small GR badge
  drawGRLogo(ctx, tx(0), tz(-1.32), 26, 0)

  // US Flag
  drawUSFlag(ctx, tx(0), tz(-1.46), 72, 42)

  // Red Haas H + HAAS
  drawHaasEmblem(ctx, tx(0), tz(-1.62), 26)
  ctx.fillStyle = '#e10600'
  ctx.font = 'italic 900 22px "Arial Black", sans-serif'
  ctx.fillText('HAAS', tx(0), tz(-1.73))

  // MIC (Trading Edge)
  ctx.fillStyle = '#101318'
  ctx.font = '900 32px "Arial Black", sans-serif'
  ctx.fillText('MIC', tx(0), tz(-1.86))

  // ZOOMEX
  ctx.fillStyle = '#101318'
  ctx.font = '900 24px "Arial Black", sans-serif'
  ctx.fillText('ZOOMEX', tx(0), tz(-2.00))

  // UChicago Medicine
  ctx.fillStyle = '#7f1d1d'
  ctx.font = '800 17px Georgia, serif'
  ctx.fillText('UChicago', tx(0), tz(-2.12))

  // Mphasis
  ctx.fillStyle = '#1e293b'
  ctx.font = '900 20px "Trebuchet MS", sans-serif'
  ctx.fillText('Mphasis', tx(0), tz(-2.24))

  // PIRELLI crisp yellow/red bar
  ctx.fillStyle = '#101318'
  ctx.font = 'italic 900 19px "Arial Black", sans-serif'
  ctx.fillText('PIRELLI', tx(0), tz(-2.36))

  // COMMSCOPE
  ctx.fillStyle = '#1e293b'
  ctx.font = '800 14px "Arial", sans-serif'
  ctx.fillText('COMMSCOPE', tx(0), tz(-2.46))

  // Red Haas H badge cleanly inside the nose tip
  drawHaasEmblem(ctx, tx(0), tz(-2.52), 17)

  // Uniform Glacier White across ALL sidepod tops & engine cover top (FormulaDream Top-Down!)
  ctx.fillStyle = '#f2f5f9'
  ctx.fillRect(tx(0.88), tz(1.92), tx(-0.88) - tx(0.88), tz(-0.46) - tz(1.92))

  // Subtle dark cooling louver gills on outer white sidepod top shoulders
  ctx.fillStyle = '#151820'
  for (const s of [-1, 1] as const) {
    for (let i = 0; i < 6; i++) {
      const lx = tx(s * 0.62)
      const lz = tz(0.15 + i * 0.14)
      ctx.fillRect(lx - 18, lz - 4, 36, 9)
    }
  }

  // Red Airbox Spine Top with white RUCKUS
  ctx.fillStyle = '#e10600'
  ctx.fillRect(tx(0.17), tz(0.84), tx(-0.17) - tx(0.17), tz(0.18) - tz(0.84))

  const tex = new T.CanvasTexture(canvas)
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 8
  tex.needsUpdate = true
  return tex
}

// ----------------------------------------------------------------------------
// 3. REAR WING FRONT & BACK TEXTURE (1024 x 512)
//    Top half (y: 0..256)    = Front Face: Bright Haas Racing Red + Giant White HAAS!
//    Bottom half (y: 256..512) = Back Face: Sleek Red Upper DRS + Dark Carbon Lower!
// ----------------------------------------------------------------------------
function makeVF26RearWingTexture(): T.CanvasTexture {
  const W = 1024
  const H = 512
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')!

  // Top half: Vibrant Haas Red + Giant Bold Slanted White HAAS (FormulaDream Front 3/4 & Top!)
  const rwGrad = ctx.createLinearGradient(0, 0, 0, 256)
  rwGrad.addColorStop(0, '#ef160e')
  rwGrad.addColorStop(1, '#c40500')
  ctx.fillStyle = rwGrad
  ctx.fillRect(0, 0, W, 256)
  ctx.fillStyle = '#ffffff'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = 'italic 900 170px "Arial Black", Impact, sans-serif'
  ctx.fillText('HAAS', W * 0.5, 134)
  ctx.fillStyle = '#dc0800'
  ctx.fillRect(140, 128, W - 280, 7)

  // Bottom half: Rear face — Racing Red top band over exposed dark carbon (FormulaDream Rear View!)
  drawCarbonPattern(ctx, 0, 256, W, 256)
  ctx.fillStyle = '#e10600'
  ctx.fillRect(0, 256, W, 142)

  const tex = new T.CanvasTexture(canvas)
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 8
  tex.needsUpdate = true
  return tex
}

// ----------------------------------------------------------------------------
// 4. DEDICATED FRONT WING MAP (1024 x 512) — ZERO NOSE GHOSTING!
//    Top half (y: 0..256)    = Leading Carbon Mainplane + White "MIC"
//    Bottom half (y: 256..512) = White Upper Flaps + Giant Bold Black/Red "GR"!
// ----------------------------------------------------------------------------
function makeVF26FrontWingTexture(): T.CanvasTexture {
  const W = 1024
  const H = 512
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')!

  const fx = (x: number) => ((0.82 - x) / 1.64) * W
  const fz = (z: number, yBase: number) => yBase + (1 - (z + 2.75) / 0.80) * 256

  // TOP HALF: Leading Carbon Mainplane + crisp white MIC Trading Edge parallel to wing sweep!
  drawCarbonPattern(ctx, 0, 0, W, 256)
  for (const s of [-1, 1] as const) {
    ctx.save()
    ctx.translate(fx(s * 0.46), fz(-2.46, 0))
    ctx.rotate(s * 0.30)
    ctx.fillStyle = '#ffffff'
    ctx.font = '900 40px "Arial Black", sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText('MIC', 0, 0)
    ctx.restore()
  }

  // BOTTOM HALF: White Upper Active-Aero Flaps with Giant Bold Black/Red GR parallel to sweep!
  drawCarbonPattern(ctx, 0, 256, W, 256)
  for (const s of [-1, 1] as const) {
    ctx.fillStyle = '#f4f6fa'
    ctx.beginPath()
    ctx.moveTo(fx(s * 0.12), fz(-2.42, 256))
    ctx.lineTo(fx(s * 0.68), fz(-2.22, 256))
    ctx.lineTo(fx(s * 0.68), fz(-2.02, 256))
    ctx.lineTo(fx(s * 0.12), fz(-2.14, 256))
    ctx.closePath()
    ctx.fill()

    drawGRLogo(ctx, fx(s * 0.42), fz(-2.22, 256), 84, s * 0.28)
  }

  const tex = new T.CanvasTexture(canvas)
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 8
  tex.needsUpdate = true
  return tex
}

// ----------------------------------------------------------------------------
// 5. DEDICATED FRONT WING ENDPLATE MAP (512 x 512) — ZERO COLOR BLEED!
//    Top half (y: 0..256)    = Outer Face: Carbon + Red Wedge + HAAS TOOLING.com
//    Bottom half (y: 256..512) = Inner Face: Haas Racing Red + White Mphasis!
// ----------------------------------------------------------------------------
function makeVF26FwEndplateTexture(): T.CanvasTexture {
  const W = 512
  const H = 512
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const ctx = c.getContext('2d')!

  // Outer face (top half): Dark carbon + red rear chevron + HAAS TOOLING.com
  drawCarbonPattern(ctx, 0, 0, W, 256)
  ctx.fillStyle = '#e10600'
  ctx.beginPath()
  ctx.moveTo(W * 0.68, 256)
  ctx.lineTo(W, 256)
  ctx.lineTo(W, 95)
  ctx.closePath()
  ctx.fill()

  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = '#e10600'
  ctx.font = 'italic 900 44px "Arial Black", sans-serif'
  ctx.fillText('HAAS', W * 0.34, 118)
  ctx.fillStyle = '#ffffff'
  ctx.font = '900 32px "Arial Black", sans-serif'
  ctx.fillText('TOOLING.com', W * 0.48, 174)

  // Inner face (bottom half): Bright Haas Racing Red + White Mphasis (FormulaDream Front 3/4!)
  ctx.fillStyle = '#d4070e'
  ctx.fillRect(0, 256, W, 256)
  ctx.fillStyle = '#ffffff'
  ctx.font = '900 66px "Trebuchet MS", sans-serif'
  ctx.fillText('Mphasis', W * 0.50, 372)
  ctx.font = '600 22px Arial, sans-serif'
  ctx.fillText('The Next Applied', W * 0.50, 424)

  const tex = new T.CanvasTexture(c)
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 8
  tex.needsUpdate = true
  return tex
}

// ----------------------------------------------------------------------------
// 6. MATTE CARBON OPEN MULTI-SPOKE WHEELS + YELLOW MEDIUM PIRELLI SIDEWALLS
// ----------------------------------------------------------------------------
function makeCarbonWheelTexture(baseMap: T.Texture | null): T.CanvasTexture {
  const S = 512
  const c = document.createElement('canvas')
  c.width = c.height = S
  const ctx = c.getContext('2d')!
  drawCarbonPattern(ctx, 0, 0, S, S)
  const tex = new T.CanvasTexture(c)
  tex.colorSpace = T.SRGBColorSpace
  tex.flipY = baseMap ? baseMap.flipY : false
  tex.anisotropy = 4
  tex.needsUpdate = true
  return tex
}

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
// 7. CAR-SPACE GPU PROJECTION SHADER FOR HAAS VF-26
// ----------------------------------------------------------------------------
function applyVF26LiveryShader(
  mat: T.MeshStandardMaterial,
  carMat: T.Matrix4,
  maps: {
    side: T.CanvasTexture
    top: T.CanvasTexture
    rear: T.CanvasTexture
    frontWing: T.CanvasTexture
    fwEndplate: T.CanvasTexture
  },
  isCarbonMesh: boolean,
) {
  mat.customProgramCacheKey = () => (isCarbonMesh ? 'vf26-carbon-v2' : 'vf26-paint-v2')
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uCarMat = { value: carMat }
    shader.uniforms.uSideMap = { value: maps.side }
    shader.uniforms.uTopMap = { value: maps.top }
    shader.uniforms.uRearMap = { value: maps.rear }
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

        vec2 sideUV = isRight
          ? vec2(1.0 - zNorm, yNorm * 0.5)
          : vec2(zNorm, 0.5 + yNorm * 0.5);
        vec3 sideCol = texture2D(uSideMap, sideUV).rgb;

        vec2 topUV = vec2(clamp((0.96 - vCarPos.x) / 1.92, 0.0, 1.0), zNorm);
        vec3 topCol = texture2D(uTopMap, topUV).rgb;

        // Exact 3D separation between Nose Cone (z >= -2.65) and Front Wing / Endplates
        float noseFloorY = 0.168 + max(0.0, (vCarPos.z + 2.60) * 0.21);
        bool inFrontWingZ = vCarPos.z < -1.96;
        bool onFwEndplate = inFrontWingZ && abs(vCarPos.x) > 0.68 && vCarPos.y < 0.44;
        bool onFrontWingFoil = inFrontWingZ && !onFwEndplate && (vCarPos.z < -2.65 || abs(vCarPos.x) > 0.132 || vCarPos.y < noseFloorY);
        bool onNoseCone = inFrontWingZ && !onFwEndplate && !onFrontWingFoil;

        bool onRearWingZone = vCarPos.z > 2.02 && vCarPos.y > 0.74 && abs(vCarPos.x) < 0.525;
        bool onRearWingFoil = onRearWingZone && abs(cn.z) > 0.22;
        bool onRearInnerEP = vCarPos.z > 1.96 && vCarPos.y > 0.44 && abs(vCarPos.x) > 0.46 && (vCarPos.x * cn.x < -0.15);
        bool onNoseTop = (onNoseCone || (vCarPos.z >= -1.96 && vCarPos.z < -0.25 && abs(vCarPos.x) < 0.36)) && cn.y > 0.46;
        bool onFlatUpperTop = vCarPos.z >= -0.25 && vCarPos.z < 1.92 && vCarPos.y > 0.45 && cn.y > 0.74;
        // Gloss Glacier White Halo matching the 2026 Haas VF-26!
        bool onHalo = vCarPos.z > -0.74 && vCarPos.z < 0.28 && vCarPos.y > 0.74 && vCarPos.y < 0.99 && abs(vCarPos.x) < 0.38
          && (vCarPos.z < 0.14 || abs(vCarPos.x) > 0.185);
        bool onTCamZone = vCarPos.y > 1.045 && vCarPos.z > 0.05 && vCarPos.z < 0.65 && abs(vCarPos.x) < 0.26;
        bool onRearCrashCenter = vCarPos.z > 1.84 && abs(vCarPos.x) < 0.22 && vCarPos.y < 0.66;
        bool onEngineCover = vCarPos.z > 0.16 && vCarPos.z < 1.92 && vCarPos.y > 0.58 && abs(vCarPos.x) < 0.36;

        vec3 liveryCol = sideCol;
        if (onHalo) {
          liveryCol = vec3(0.86, 0.89, 0.92);
        } else if (onTCamZone || onRearCrashCenter || onRearInnerEP) {
          liveryCol = vec3(0.015, 0.017, 0.023);
        } else if (onFwEndplate) {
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
          if (cn.y > 0.42 && abs(cn.x) < 0.50) {
            float fwU = clamp((0.82 - vCarPos.x) / 1.64, 0.0, 1.0);
            float fwZ = clamp((vCarPos.z + 2.75) / 0.80, 0.0, 1.0);
            float fwMainCutoffZ = -2.42 + abs(vCarPos.x) * 0.34;
            if (vCarPos.z < fwMainCutoffZ && vCarPos.y < 0.225) {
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
            liveryCol = vec3(0.75, 0.01, 0.01);
          }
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
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        if (uIsCarbon > 0.5 && vCarPos.z > 0.16 && vCarPos.z < 1.92 && vCarPos.y > 0.58 && abs(vCarPos.x) < 0.36) {
          roughnessFactor = 0.28;
        }`,
      )
  }
  mat.needsUpdate = true
}

export async function buildVF26(env: T.Texture): Promise<LoadedF1> {
  // Genuine AAA 2026 F1 Blender chassis with standard animated Haas F1 driver,
  // steering wheel, wheels, rain light & full cloneF1 support!
  const car = await loadF1Glb(
    './r26.glb',
    'Haas VF-26',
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
    side: makeVF26SideTexture(),
    top: makeVF26TopTexture(),
    rear: makeVF26RearWingTexture(),
    frontWing: makeVF26FrontWingTexture(),
    fwEndplate: makeVF26FwEndplateTexture(),
  }

  let carbonWheelTex: T.CanvasTexture | null = null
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

    // Matte black multi-spoke 2026 Haas rims (matching FormulaDream!)
    if (mn.includes('sauber_wheel_hub')) {
      if (!carbonWheelTex) carbonWheelTex = makeCarbonWheelTexture(mat.map)
      const cm = mat.clone()
      cm.map = carbonWheelTex
      cm.roughness = 0.42
      cm.metalness = 0.35
      cm.envMap = env
      cm.envMapIntensity = 0.85
      cm.needsUpdate = true
      obj.material = cm
      return
    }

    // Yellow Medium Pirelli P Zero sidewalls (matching FormulaDream!)
    if (mn.includes('sidewall') && mat.map?.image) {
      if (!yellowSidewallTex) yellowSidewallTex = makeYellowMediumSidewall(mat.map)
      const cm = mat.clone()
      cm.map = yellowSidewallTex
      cm.needsUpdate = true
      obj.material = cm
      return
    }

    // Sleek dark carbon wing mirror housings
    if (mn.includes('sauber_mirror')) {
      const cm = mat.clone()
      cm.color.setHex(0x181c24)
      cm.roughness = 0.26
      cm.metalness = 0.4
      cm.needsUpdate = true
      obj.material = cm
      return
    }

    // FIA Neon-Yellow T-Cam top cap (matching FormulaDream Haas VF-26!)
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

    // Main painted bodywork -> Haas VF-26 satin-gloss glacier white / red / GR car-space livery
    if (mn.includes('sauber_paint')) {
      const carMat = new T.Matrix4().copy(invGroup).multiply(obj.matrixWorld)
      const cm = mat.clone()
      cm.map = null
      cm.color.setHex(0xffffff)
      cm.roughness = 0.36
      cm.metalness = 0.16
      cm.envMap = env
      cm.envMapIntensity = 0.72
      applyVF26LiveryShader(cm, carMat, maps, false)
      obj.material = cm
      car.paint = cm
      return
    }

    // Exposed carbon aero parts -> authentic carbon weave + VF-26 GR engine cover, FW, RW & bargeboard
    if (mn.includes('sauber_carbon1') || mn.includes('sauber_carbon3')) {
      const carMat = new T.Matrix4().copy(invGroup).multiply(obj.matrixWorld)
      const cm = mat.clone()
      cm.envMap = env
      applyVF26LiveryShader(cm, carMat, maps, true)
      obj.material = cm
      return
    }
  })

  return car
}
