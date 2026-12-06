import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

const authStorage = typeof window === 'undefined' ? undefined : {
  getItem(key: string) {
    return window.sessionStorage.getItem(key) ?? window.localStorage.getItem(key)
  },
  setItem(key: string, value: string) {
    const storage = window.localStorage.getItem('taskflow-remember-session') === 'false'
      ? window.sessionStorage
      : window.localStorage
    const otherStorage = storage === window.localStorage ? window.sessionStorage : window.localStorage
    otherStorage.removeItem(key)
    storage.setItem(key, value)
  },
  removeItem(key: string) {
    window.localStorage.removeItem(key)
    window.sessionStorage.removeItem(key)
  },
}

export const supabase: SupabaseClient | null =
  url && anonKey ? createClient(url, anonKey, { auth: { storage: authStorage, persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } }) : null
