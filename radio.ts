import type { Lang } from './i18n.ts'
import { audioOutput, getVolume } from './audio-bus.ts'

const lines: Partial<Record<Lang, Record<string, string>>> = {
  en: {
    start: 'Give them a bit of room on lap one.',
    launch: 'Nice start. Settle in now.',
    drs: 'D R S is open. Go for it.',
    rainRisk: 'Standing water. Easy on the throttle. We recommend wets.',
    dryLine: 'The track’s drying. We can go to softs now.',
    rainFinish: 'Standing water. Brake early and ease onto the throttle.',
    dryFinish: 'Track’s drying. Look after those wets to the flag.',
    pitSoft: 'Copy. Box this lap for softs.',
    pitWet: 'Copy. Box this lap for wets.',
    pitCancel: 'Okay, stay out. Stay out.',
    finalLap: 'One lap to go. Push to the flag!',
    win: 'Yes! That’s P one! Brilliant drive!',
    finish: 'That’s the flag. Good effort, mate.',
  },
  zh: {
    start: '第一圈，留点空间，稳住。',
    launch: '起步不错，就按这个节奏来。',
    drs: '尾翼开了，有机会，试一下。',
    rainRisk: '赛道开始积水了，出弯轻点给油。建议换雨胎。',
    dryLine: '赛道干得差不多了，可以换软胎了。',
    rainFinish: '前面有积水，早点刹车，出弯慢慢给油。',
    dryFinish: '路面干了，保护好雨胎，稳住跑完。',
    pitSoft: '收到，这圈进站，换软胎。',
    pitWet: '收到，这圈进站，换雨胎。',
    pitCancel: '好，取消进站，继续跑。',
    finalLap: '最后一圈了，冲到最后！',
    win: '漂亮！我们赢了！干得好！',
    finish: '好，冲线了。辛苦了。',
  },
}

const lastSpoken = new Map<string, number>()
let quietUntil = 0

function pickVoice(lang: Lang): SpeechSynthesisVoice | null {
  try {
    const voices = window.speechSynthesis.getVoices()
    if (!voices.length) return null
    const chinese = lang === 'zh'
    const matching = voices.filter(v => chinese
      ? /^zh(?:[-_](?:CN|Hans|SG|TW)\b|$)/i.test(v.lang)
      : /^en([-_]|$)/i.test(v.lang))
    const rank = (v: SpeechSynthesisVoice) => {
      const male = chinese ? /yunxi|yunjian|yunyang|yunze|yunfeng|kangkang|康康|云希|云健/i
        : /ryan|thomas|guy|andrew|brian|daniel|george|david|\bmark\b|\bmale\b/i
      const natural = /natural|neural|premium|enhanced|自然/i.test(v.name)
      const region = chinese ? /^zh[-_](CN|Hans)/i : /^en[-_]GB/i
      return (male.test(v.name) ? 8 : 0) + (natural ? 10 : 0)
        + (region.test(v.lang) ? 4 : 0) + (/google|online/i.test(v.name) ? 1 : 0)
    }
    return matching.sort((a, b) => rank(b) - rank(a))[0] ?? null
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

function beep(ctx: AudioContext | null | undefined) {
  if (!ctx || ctx.state !== 'running') return
  const now = ctx.currentTime
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.frequency.setValueAtTime(870, now)
  gain.gain.setValueAtTime(0.0001, now)
  gain.gain.exponentialRampToValueAtTime(0.014, now + 0.007)
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.047)
  osc.connect(gain).connect(audioOutput(ctx))
  osc.start(now)
  osc.stop(now + 0.05)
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
  if (getVolume() === 0) return false
  const now = performance.now()
  const prev = lastSpoken.get(key)
  if (prev !== undefined && now - prev < cooldownMs) return false
  const text = message ?? (lines[lang] ?? lines.en)?.[key]
  if (!text) return false
  const priority = key.startsWith('pit') || key.startsWith('flag') || key === 'puncture' || key === 'win' || key === 'finish'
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
    // Keep ordinary gaps measured. Use shorter, tighter delivery on urgent calls.
    const urgent = key === 'tyreLife2' || key.startsWith('pit') || key === 'drs'
    const celebration = key === 'win' || key === 'launch'
    u.rate = urgent ? 1.07 : celebration ? 1.03 : lang === 'zh' ? .97 : 1
    u.pitch = celebration ? 1.04 : 1
    u.volume = 0.88 * getVolume()
    synth.speak(u)
    lastSpoken.set(key, now)
    quietUntil = now + (urgent ? 3200 : 4600)
    beep(audioCtx)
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
