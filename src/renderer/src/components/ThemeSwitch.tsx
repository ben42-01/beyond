import { useEffect, useState } from 'react'
import type { ThemePref } from '@shared/theme'

const CHOICES: { value: ThemePref; label: string }[] = [
  { value: 'dark', label: 'Dark' },
  { value: 'light', label: 'Light' },
  { value: 'system', label: 'System' }
]

export function ThemeSwitch(): React.JSX.Element {
  const [pref, setPref] = useState<ThemePref | null>(null)
  useEffect(() => void window.api.settings.get().then((s) => setPref(s.theme)), [])
  return (
    <div className="seg" role="radiogroup" aria-label="Theme">
      {CHOICES.map((c) => (
        <button
          key={c.value}
          role="radio"
          aria-checked={pref === c.value}
          className={pref === c.value ? 'on' : ''}
          onClick={() => void window.api.settings.setTheme(c.value).then((s) => setPref(s.theme))}
        >
          {c.label}
        </button>
      ))}
    </div>
  )
}
