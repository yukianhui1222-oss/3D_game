import type { Lang } from './i18n.ts'

const lines: Record<Lang, Record<string, string>> = {
  en: {
    start: 'Lights out and away we go!',
    launch: 'Mega launch! Great start.',
    drs: 'DRS open. Push now!',
    pitSoft: 'Copy. Box this lap for soft tyres. Box, box.',
    pitWet: 'Copy. Box this lap for wet tyres. Box, box.',
    pitCancel: 'Copy, stay out. Pit stop cancelled.',
    finalLap: 'Final lap. Give it everything!',
    hairpinL: 'Hairpin left ahead. Heavy braking.',
    hairpinR: 'Hairpin right ahead. Heavy braking.',
    chicane: 'Chicane ahead. Keep it smooth.',
    win: 'Chequered flag! P1, brilliant drive!',
    finish: 'Chequered flag. Race complete.',
  },
  zh: {
    start: '灯灭起跑，全速出发！',
    launch: '漂亮！弹射起步非常完美。',
    drs: 'DRS 已开启，全速超越！',
    pitSoft: '收到，本圈进站换软胎。Box, box。',
    pitWet: '收到，本圈进站换雨胎。Box, box。',
    pitCancel: '收到，继续留在赛道，取消进站。',
    finalLap: '最后一圈，全力冲刺！',
    hairpinL: '前方左发卡弯，准备重刹。',
    hairpinR: '前方右发卡弯，准备重刹。',
    chicane: '前方连续 S 弯，注意控速。',
    win: '方格旗！第一名，精彩绝伦的驾驶！',
    finish: '方格旗挥动，比赛结束。',
  },
}

const lastSpoken = new Map<string, number>()

function beep(ctx: AudioContext | null | undefined, freqs: number[]) {
  if (!ctx || ctx.state !== 'running') return
  const now = ctx.currentTime
  freqs.forEach((f, i) => {
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(f, now + i * 0.055)
    gain.gain.setValueAtTime(0.0001, now + i * 0.055)
    gain.gain.exponentialRampToValueAtTime(0.045, now + i * 0.055 + 0.01)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.055 + 0.05)
    osc.connect(gain).connect(ctx.destination)
    osc.start(now + i * 0.055)
    osc.stop(now + i * 0.055 + 0.055)
  })
}

export function radioSpeak(
  key: string,
  lang: Lang,
  enabled: boolean,
  audioCtx: AudioContext | null | undefined,
  cooldownMs = 5000,
) {
  if (!enabled || typeof window === 'undefined' || !('speechSynthesis' in window)) return
  const now = performance.now()
  const prev = lastSpoken.get(key) ?? 0
  if (now - prev < cooldownMs) return
  lastSpoken.set(key, now)

  const text = lines[lang][key]
  if (!text) return

  beep(audioCtx, [1080, 1420])
  try {
    const synth = window.speechSynthesis
    if (synth.speaking) synth.cancel()
    const u = new SpeechSynthesisUtterance(text)
    u.lang = lang === 'zh' ? 'zh-CN' : 'en-GB'
    u.rate = lang === 'zh' ? 1.08 : 1.04
    u.pitch = 0.96
    u.volume = 0.92
    synth.speak(u)
  } catch {
    /* Speech synthesis unavailable in restricted browsers. */
  }
}

export function clearRadio() {
  lastSpoken.clear()
  try {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel()
    }
  } catch {}
}
