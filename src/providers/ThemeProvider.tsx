import { useEffect, useRef, useState, type ReactNode } from 'react'
import { supabase } from '../lib/supabase'
import { isThemeMode, ThemeContext, type ThemeMode } from './themeContext'

const storageKey = 'taskflow-theme'

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [mode, setModeState] = useState<ThemeMode>(() => {
    const saved = localStorage.getItem(storageKey)
    return isThemeMode(saved) ? saved : 'system'
  })
  const selection = useRef(0)
  const writes = useRef(Promise.resolve())

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const apply = () => {
      document.documentElement.dataset.theme = mode === 'system' ? (media.matches ? 'dark' : 'light') : mode
    }

    apply()
    localStorage.setItem(storageKey, mode)
    if (mode === 'system') media.addEventListener('change', apply)
    return () => media.removeEventListener('change', apply)
  }, [mode])

  useEffect(() => {
    if (!supabase) return
    const client = supabase
    let revision = 0
    let channel: ReturnType<typeof client.channel> | undefined
    let currentUserId: string | undefined

    const auth = client.auth.onAuthStateChange((_event, session) => {
      const userId = session?.user.id
      if (userId === currentUserId) return
      currentUserId = userId
      const request = ++revision
      const selected = selection.current
      channel?.unsubscribe()
      channel = undefined
      if (!userId) return

      window.setTimeout(async () => {
        if (revision !== request) return
        const key = `${storageKey}-pending:${userId}`
        const { data } = await client.from('profiles').select('theme').eq('id', userId).maybeSingle()
        if (revision !== request) return

        if (selected === selection.current) {
          const pending = localStorage.getItem(key)
          if (isThemeMode(pending)) setModeState(pending)
          else if (isThemeMode(data?.theme)) setModeState(data.theme)
        }

        channel = client.channel(`theme-sync-${userId}`).on('postgres_changes', {
          event: 'UPDATE', schema: 'public', table: 'profiles', filter: `id=eq.${userId}`,
        }, ({ new: profile }) => {
          if (revision === request && !localStorage.getItem(key) && isThemeMode(profile.theme)) {
            setModeState(profile.theme)
          }
        }).subscribe()
      }, 0)
    })
    return () => {
      revision++
      auth.data.subscription.unsubscribe()
      channel?.unsubscribe()
    }
  }, [])

  const setMode = (nextMode: ThemeMode) => {
    const selected = ++selection.current
    setModeState(nextMode)
    localStorage.setItem(storageKey, nextMode)
    if (!supabase) return

    const client = supabase
    writes.current = writes.current.catch(() => undefined).then(async () => {
      const { data } = await client.auth.getUser()
      if (!data.user || selected !== selection.current) return
      const key = `${storageKey}-pending:${data.user.id}`
      localStorage.setItem(key, nextMode)
      const { error } = await client.from('profiles').update({ theme: nextMode }).eq('id', data.user.id)
      if (!error && selected === selection.current) localStorage.removeItem(key)
    })
  }

  return <ThemeContext.Provider value={{ mode, setMode }}>{children}</ThemeContext.Provider>
}
