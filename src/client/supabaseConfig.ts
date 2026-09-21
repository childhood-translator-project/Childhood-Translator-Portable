export interface SupabaseConfig {
  url: string
  anonKey: string
  appId: string
}

export function getSupabaseConfig(): SupabaseConfig | null {
  const url = process.env.TARO_APP_SUPABASE_URL?.trim() ?? ''
  const anonKey = process.env.TARO_APP_SUPABASE_ANON_KEY?.trim() ?? ''
  const appId = process.env.TARO_APP_APP_ID?.trim() ?? ''

  if (!url || !appId || !anonKey || anonKey === 'TOKEN') {
    return null
  }

  return {url, anonKey, appId}
}

export function isSupabaseConfigured(): boolean {
  return getSupabaseConfig() !== null
}
