import type { Lang } from './i18n.ts'
import { audioOutput, getVolume } from './audio-bus.ts'

const lines: Partial<Record<Lang, Record<string, string>>> = {
  en: {
    start: 'Good luck. Keep it clean on lap one.',
    launch: 'Good launch. Settle into your rhythm.',
    drs: 'DRS open. You can attack.',
    pitSoft: 'Copy, box this lap for softs. Box, box.',
    pitWet: 'Copy, box this lap for wets. Box, box.',
    pitCancel: 'Copy, stay out. Staying out.',
    finalLap: 'Last lap, push to the flag.',
    win: 'Chequered flag! P1, what a drive!',
    finish: 'Chequered flag. Bring it home.',
  },
  zh: {
    start: '比赛开始，第一圈注意车群。',
    launch: '起步很好，保持节奏。',
    drs: '尾翼已打开，可以尝试进攻。',
    pitSoft: '收到，这圈进站换软胎。Box, box。',
    pitWet: '收到，这圈进站换雨胎。Box, box。',
    pitCancel: '收到，取消进站，继续跑。',
    finalLap: '最后一圈了，全力冲刺！',
    win: '方格旗！第一名，跑得太漂亮了！',
    finish: '方格旗，比赛结束，辛苦了。',
  },
}

const lastSpoken = new Map<string, number>()
let quietUntil = 0

function pickVoice(lang: Lang): SpeechSynthesisVoice | null {
  try {
    const voices = window.speechSynthesis.getVoices()
    if (!voices.length) return null
    const targetPrefix = lang === 'zh' ? 'zh' : 'en'
    const preferredNames =
      lang === 'zh'
        ? [/yunxi/i, /xiaoxiao/i, /yunjian/i, /natural/i, /online/i, /google/i]
        : [/ryan/i, /sonia/i, /libby/i, /natural/i, /online/i, /google uk english male/i, /google/i]
    const matching = voices.filter((v) => v.lang.toLowerCase().startsWith(targetPrefix))
    for (const pattern of preferredNames) {
      const hit = matching.find((v) => pattern.test(v.name))
      if (hit) return hit
    }
    if (lang === 'en') {
      const gb = matching.find((v) => /en-gb/i.test(v.lang))
      if (gb) return gb
    }
    return matching[0] ?? null
  } catch {
    return null
  }
}

if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  try {
    window.speechSynthesis.getVoices()
    window.speechSynthesis.addEventListener?.('voiceschanged', () => {
      window.speechSynthesis.getVoices()
    })
  } catch {}
}

function beep(ctx: AudioContext | null | undefined, freqs: number[]) {
  if (!ctx || ctx.state !== 'running') return
  const now = ctx.currentTime
  freqs.forEach((f, i) => {
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(f, now + i * 0.052)
    gain.gain.setValueAtTime(0.0001, now + i * 0.052)
    gain.gain.exponentialRampToValueAtTime(0.028, now + i * 0.052 + 0.01)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.052 + 0.048)
    osc.connect(gain).connect(audioOutput(ctx))
    osc.start(now + i * 0.052)
    osc.stop(now + i * 0.052 + 0.052)
  })
}

export function radioSpeak(
  key: string,
  lang: Lang,
  enabled: boolean,
  audioCtx: AudioContext | null | undefined,
  cooldownMs = 5000,
  message?: string,
) {
  if (!enabled || typeof window === 'undefined' || !window.speechSynthesis || document.hidden) return false
  const now = performance.now()
  const prev = lastSpoken.get(key)
  if (prev !== undefined && now - prev < cooldownMs) return false
  const text = message ?? (lines[lang] ?? lines.en)?.[key]
  if (!text) return false
  const priority = key.startsWith('pit') || key === 'win' || key === 'finish'
  try {
    const synth = window.speechSynthesis
    if (!priority && (now < quietUntil || synth.speaking || synth.pending)) return false
    if (synth.speaking || synth.pending) synth.cancel()
    const u = new SpeechSynthesisUtterance(text)
    const voice = pickVoice(lang)
    if (voice) {
      u.voice = voice
      u.lang = voice.lang
    } else {
      u.lang = lang === 'zh' ? 'zh-CN' : 'en-GB'
    }
    u.rate = lang === 'zh' ? 1.06 : 1.04
    u.pitch = 0.96
    u.volume = 0.88 * getVolume()
    synth.speak(u)
    lastSpoken.set(key, now)
    quietUntil = now + 4800
    beep(audioCtx, [1040, 1360])
    return true
  } catch {
    return false
  }
}

export function clearRadio() {
  lastSpoken.clear()
  quietUntil = 0
  try {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel()
    }
  } catch {}
}
