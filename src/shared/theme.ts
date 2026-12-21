export type ThemePref = 'system' | 'dark' | 'light'
export type ResolvedTheme = 'dark' | 'light'

/** What a theme setting means right now; `system` follows the OS. Unknown values are dark, the sldev default. */
export function resolveTheme(pref: ThemePref | undefined | null, systemDark: boolean): ResolvedTheme {
  if (pref === 'light') return 'light'
  if (pref === 'system') return systemDark ? 'dark' : 'light'
  return 'dark'
}

/** The native window around the page: its background before the page paints and the title-bar overlay buttons. */
export const WINDOW_COLORS: Record<ResolvedTheme, { background: string; symbol: string }> = {
  // the same greys as --background in app.css for each theme
  dark: { background: '#0a0a0a', symbol: '#9a9a9a' },
  light: { background: '#fcfcfc', symbol: '#4a4a4a' }
}

/** The switch main passes to the window, so the first paint already has the right theme. */
export const THEME_ARG = '--beyond-theme='

export function themeFromArgv(argv: readonly string[]): ResolvedTheme {
  const arg = argv.find((a) => a.startsWith(THEME_ARG))
  return arg?.slice(THEME_ARG.length) === 'light' ? 'light' : 'dark'
}
