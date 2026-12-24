import { createClient, type User } from '@supabase/supabase-js'

const SUPABASE_URL = 'https://neskfalivjnmcyyjzmtl.supabase.co'
const SUPABASE_KEY = 'sb_publishable_Fz6fcTdJhdyJrqg3RTFX_Q_OfsHVQcy'

export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY)

export interface CloudProfile {
  id: string
  username: string
  favorite_car: string
  credits: number
  stars: number
  wins: number
  peak_kmh: number
  best_drift: number
  career_data: unknown | null
  updated_at?: string
}

export interface TrackRecord {
  track_id: string
  user_id: string
  driver_name: string
  car_name: string
  lap_time_ms: number
  updated_at?: string
}

const top10Cache = new Map<string, { at: number; rows: TrackRecord[]; error: string | null }>()
const TOP10_TTL_MS = 15000

export async function fetchTrackTop10(trackId: string, force = false) {
  const cached = top10Cache.get(trackId)
  if (!force && cached && Date.now() - cached.at < TOP10_TTL_MS) {
    return { data: cached.rows, error: cached.error }
  }
  try {
    const { data, error } = await supabase
      .from('track_records')
      .select('track_id,user_id,driver_name,car_name,lap_time_ms,updated_at')
      .eq('track_id', trackId)
      .order('lap_time_ms', { ascending: true })
      .limit(10)
    const rows = (data as TrackRecord[] | null) ?? []
    const errMsg = error ? error.message : null
    top10Cache.set(trackId, { at: Date.now(), rows, error: errMsg })
    return { data: rows, error: errMsg }
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : 'Network error'
    return { data: [] as TrackRecord[], error: errMsg }
  }
}

export async function submitTrackLapRecord(params: {
  trackId: string
  userId: string
  driverName: string
  carName: string
  lapTimeSec: number
}) {
  const lapTimeMs = Math.round(params.lapTimeSec * 1000)
  if (!Number.isFinite(lapTimeMs) || lapTimeMs <= 5000 || lapTimeMs >= 3600000) {
    return { updated: false, error: null as string | null }
  }
  try {
    const { data: existing, error: selErr } = await supabase
      .from('track_records')
      .select('lap_time_ms')
      .eq('track_id', params.trackId)
      .eq('user_id', params.userId)
      .maybeSingle<{ lap_time_ms: number }>()
    if (selErr) return { updated: false, error: selErr.message }
    if (existing && existing.lap_time_ms <= lapTimeMs) {
      return { updated: false, error: null as string | null }
    }
    const cleanName = (params.driverName || 'Driver').trim().slice(0, 16) || 'Driver'
    const { error: upErr } = await supabase.from('track_records').upsert(
      {
        track_id: params.trackId,
        user_id: params.userId,
        driver_name: cleanName,
        car_name: params.carName,
        lap_time_ms: lapTimeMs,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'track_id,user_id' },
    )
    if (!upErr) top10Cache.delete(params.trackId)
    return { updated: !upErr, error: upErr ? upErr.message : null }
  } catch (err) {
    return { updated: false, error: err instanceof Error ? err.message : 'Network error' }
  }
}

export async function getSessionUser(): Promise<User | null> {
  const { data } = await supabase.auth.getSession()
  return data.session?.user ?? null
}

export function onAuthChange(cb: (user: User | null) => void) {
  return supabase.auth.onAuthStateChange((_event, session) => {
    cb(session?.user ?? null)
  })
}

export async function signIn(email: string, password: string) {
  return supabase.auth.signInWithPassword({ email, password })
}

export async function signUp(email: string, password: string, username: string) {
  const emailRedirectTo =
    typeof location !== 'undefined' && /^https?:$/.test(location.protocol)
      ? location.origin + location.pathname
      : undefined
  return supabase.auth.signUp({
    email,
    password,
    options: {
      data: { username },
      ...(emailRedirectTo ? { emailRedirectTo } : {}),
    },
  })
}

export async function signOut() {
  return supabase.auth.signOut()
}

export async function loadCloudProfile(userId: string) {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle<CloudProfile>()
  return { data, error }
}

export async function saveCloudProfile(profile: CloudProfile) {
  return supabase.from('profiles').upsert(
    {
      ...profile,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'id' },
  )
}
