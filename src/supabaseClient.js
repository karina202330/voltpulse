import { createClient } from '@supabase/supabase-js'

const ENV_SUPABASE_URL = import.meta.env?.VITE_SUPABASE_URL || 'https://asbdfrecashesvbwdjcc.supabase.co'
const ENV_SUPABASE_KEY = import.meta.env?.VITE_SUPABASE_PUBLISHABLE_KEY || ''

// Helper to get active credentials (with localStorage fallback for demo/key-entry)
export function getActiveCredentials() {
  const localKey = localStorage.getItem('iot_supabase_key')
  const localUrl = localStorage.getItem('iot_supabase_url')

  return {
    url: localUrl?.trim() || ENV_SUPABASE_URL.trim(),
    key: localKey?.trim() || ENV_SUPABASE_KEY.trim(),
    isEnvKey: Boolean(ENV_SUPABASE_KEY.trim()),
  }
}

export function saveLocalCredentials(url, key) {
  if (url) localStorage.setItem('iot_supabase_url', url.trim())
  if (key) localStorage.setItem('iot_supabase_key', key.trim())
}

export function clearLocalCredentials() {
  localStorage.removeItem('iot_supabase_url')
  localStorage.removeItem('iot_supabase_key')
}

let cachedClient = null
let lastConfigHash = ''

export function getSupabase() {
  const { url, key } = getActiveCredentials()

  if (!url || !key) {
    return null
  }

  const currentHash = `${url}_${key}`
  if (cachedClient && lastConfigHash === currentHash) {
    return cachedClient
  }

  try {
    cachedClient = createClient(url, key, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    })
    lastConfigHash = currentHash
    return cachedClient
  } catch (err) {
    console.error('Failed to initialize Supabase client:', err)
    return null
  }
}
