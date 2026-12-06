import { createContext, useContext } from 'react'

export const themeModes = ['system', 'light', 'dark', 'blue', 'warm'] as const
export type ThemeMode = (typeof themeModes)[number]

export function isThemeMode(value: unknown): value is ThemeMode {
  return themeModes.some((mode) => mode === value)
}
export type ThemeContextValue = { mode:ThemeMode; setMode:(mode:ThemeMode)=>void }

export const ThemeContext=createContext<ThemeContextValue|null>(null)

export function useTheme() {
  const context=useContext(ThemeContext)
  if(!context)throw new Error('useTheme must be used within ThemeProvider')
  return context
}
