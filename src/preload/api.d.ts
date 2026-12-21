import type { ResolvedTheme, ThemePref } from '../shared/theme'
import type { Dashboard, Detected, NewProject, Project, Settings } from '../shared/types'

/** The typed bridge the renderer sees as `window.api`. Tokens and the database never cross it. */
export interface BeyondApi {
  /** the theme the window opened with, so the first paint is right */
  initialTheme: ResolvedTheme
  settings: { get(): Promise<Settings>; setTheme(pref: ThemePref): Promise<Settings> }
  /** the theme on screen changed (the setting, or the OS under System); returns the unsubscribe */
  onTheme(cb: (theme: ResolvedTheme) => void): () => void
  workspace: {
    suggested(): Promise<string>
    choose(): Promise<string | null>
    use(dir: string): Promise<Settings>
  }
  projects: {
    list(): Promise<Project[]>
    pickFolder(): Promise<string | null>
    detect(input: string): Promise<Detected>
    add(p: NewProject): Promise<Project>
    /** deletes projects/<id>/ from the workspace; measured history stays */
    remove(id: string): Promise<void>
    /** another place the project is (a social account, a store page, a directory), kept in its sources.yml */
    addLink(id: string, url: string): Promise<void>
    removeLink(id: string, url: string): Promise<void>
  }
  dashboard(id: string): Promise<Dashboard>
  snapshot(id: string): Promise<void>
  openExternal(url: string): Promise<void>
  /** a project's numbers changed (a snapshot started or finished); returns the unsubscribe */
  onChanged(cb: (projectId: string) => void): () => void
}

declare global {
  interface Window {
    api: BeyondApi
  }
}
