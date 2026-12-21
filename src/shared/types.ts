import type { Check, Place } from './presence'
import type { ThemePref } from './theme'

/** A day in UTC, `YYYY-MM-DD`: the unit every series is stored in. */
export type Day = string

/** Where a number comes from: one source module reading one target (a repository, a package). */
export type SourceId = 'github' | 'npm' | 'site'

/**
 * One measured value. `key` splits a metric by something (a referrer, a path, a release asset); '' when it doesn't.
 * Daily metrics hold that day's value; point metrics (`*.total`, `*.14d`) hold what the source said on that day.
 */
export interface Sample {
  metric: string
  key: string
  day: Day
  value: number
}

/** A project as `projects/<id>/sources.yml` in the workspace says it: the workspace is the source of truth. */
export interface Project {
  id: string
  name: string
  description?: string
  /** `owner/repo` on GitHub */
  github?: string
  /** npm package names */
  npm: string[]
  site?: string
  /** other places the project is, added by the owner: social accounts, store pages, directories */
  links: string[]
  added: Day
}

export interface Settings {
  /** the workspace folder (projects, experiments, drafts, exported metrics); null until the owner picks one */
  workspace: string | null
  theme: ThemePref
}

export const DEFAULT_SETTINGS: Settings = { workspace: null, theme: 'dark' }

/** What Beyond found when asked to add a project: the owner confirms or edits it before anything is written. */
export interface Detected {
  github: string
  name: string
  description: string
  homepage: string
  /** what the repository ships on GitHub Releases (an app's installers, a CLI's binaries); null without releases */
  releases: { latest: string; kinds: string[]; files: number } | null
  /** npm packages published from the repository; `verified` when the package's own metadata points back at it */
  npm: { name: string; path: string; verified: boolean }[]
}

/** The last snapshot of one target, as the run log keeps it. */
export interface RunInfo {
  source: SourceId
  target: string
  at: string
  ok: boolean
  error: string | null
}

export interface SeriesPoint {
  day: Day
  value: number
}

export interface KeyedValue {
  key: string
  value: number
  /** for release assets: whether GitHub still lists it (deleted assets keep only what Beyond saw) */
  gone?: boolean
}

/** Everything the dashboard shows for one project, computed in main from the database. */
export interface Dashboard {
  project: Project
  /** a snapshot is being taken right now */
  running: boolean
  runs: RunInfo[]
  funnel: FunnelStage[]
  views: { day: Day; views: number; uniques: number }[]
  clones: { day: Day; clones: number; uniques: number }[]
  stars: SeriesPoint[]
  npm: SeriesPoint[]
  referrers: KeyedValue[]
  paths: KeyedValue[]
  assets: KeyedValue[]
  /** where the project is, and the basics a visitor or a search notices first */
  presence: { places: Place[]; checks: Check[] }
  /** the first day Beyond has traffic for, and how many days of it: GitHub alone keeps 14 */
  trafficKept: { since: Day | null; days: number }
}

export interface FunnelStage {
  id: 'discover' | 'visit' | 'install' | 'star' | 'writes'
  label: string
  /** null: not measured, said plainly rather than shown as 0 */
  value: number | null
  detail: string
}

/** What the add form sends back: the detected project as the owner confirmed or edited it. */
export type NewProject = Omit<Project, 'id' | 'added' | 'links'> & { links?: string[] }
