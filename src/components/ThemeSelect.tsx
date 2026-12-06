import { Palette } from 'lucide-react'
import { themeModes, useTheme, type ThemeMode } from '../providers/themeContext'

export function ThemeSelect() {
  const { mode, setMode } = useTheme()

  return (
    <label className="theme-select">
      <Palette size={17} aria-hidden="true" />
      <select aria-label="Color theme" value={mode} onChange={(event) => setMode(event.target.value as ThemeMode)}>
        {themeModes.map((option) => <option key={option} value={option}>{option[0].toUpperCase() + option.slice(1)}</option>)}
      </select>
    </label>
  )
}
