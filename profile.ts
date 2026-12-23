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
