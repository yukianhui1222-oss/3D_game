import type { Lang } from './i18n.ts'

const lines: Record<Lang, Record<string, string>> = {
  en: {
    start: 'Lights out, and away we go.',
    launch: 'Mega launch! Brilliant getaway.',
    drs: 'DRS enabled. Push now.',
    pitSoft: 'Copy, box this lap for softs. Box, box.',
    pitWet: 'Copy, box this lap for wets. Box, box.',
    pitCancel: 'Copy, stay out. Staying out.',
    finalLap: 'Last lap, push to the flag.',
    hairpinL: 'Hairpin left ahead, brake hard.',
    hairpinR: 'Hairpin right ahead, brake hard.',
    chicane: 'Chicane ahead, smooth through here.',
    win: 'Chequered flag! P1, what a drive!',
    finish: 'Chequered flag. Bring it home.',
  },
  zh: {
    start: '灯灭起跑，全速冲！',
    launch: '漂亮，起步太稳了！',
    drs: 'DRS 已开，直接超！',
    pitSoft: '收到，这圈进站换软胎。Box, box。',
    pitWet: '收到，这圈进站换雨胎。Box, box。',
    pitCancel: '收到，取消进站，继续跑。',
    finalLap: '最后一圈了，全力冲刺！',
    hairpinL: '前面左发卡弯，注意重刹。',
    hairpinR: '前面右发卡弯，注意重刹。',
    chicane: '前面连续弯，稳住节奏。',
    win: '方格旗！第一名，跑得太漂亮了！',
    finish: '方格旗，比赛结束，辛苦了。',
  },
}

const lastSpoken = new Map<string, number>()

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
    osc.connect(gain).connect(ctx.destination)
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
) {
  if (!enabled || typeof window === 'undefined' || !('speechSynthesis' in window)) return
  const now = performance.now()
  const prev = lastSpoken.get(key) ?? 0
  if (now - prev < cooldownMs) return
  lastSpoken.set(key, now)

  const text = lines[lang][key]
  if (!text) return

  beep(audioCtx, [1040, 1360])
  try {
    const synth = window.speechSynthesis
    if (synth.speaking) synth.cancel()
    const u = new SpeechSynthesisUtterance(text)
    const voice = pickVoice(lang)
    if (voice) {
      u.voice = voice
      u.lang = voice.lang
    } else {
      u.lang = lang === 'zh' ? 'zh-CN' : 'en-GB'
    }
    u.rate = lang === 'zh' ? 1.02 : 1.0
    u.pitch = 1.0
    u.volume = 0.88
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
