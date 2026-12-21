import { addDays } from './days'
import type { Day, Sample } from './types'

export interface NpmRange {
  package: string
  start: Day
  end: Day
  downloads: { day: Day; downloads: number }[]
}

/** npm's downloads API serves at most 18 months per range; Beyond asks for a year the first time, then a month. */
export function npmRange(today: Day, lastDay: Day | null): { start: Day; end: Day } {
  const start = lastDay && lastDay > addDays(today, -30) ? addDays(lastDay, -7) : addDays(today, lastDay ? -30 : -365)
  return { start, end: today }
}

/** Scoped names keep their `@`; the `/` is escaped as npm's API wants it. */
export const npmRangePath = (name: string, r: { start: Day; end: Day }): string =>
  `/downloads/range/${r.start}:${r.end}/${name.replace('/', '%2F')}`

/** The registry's package document path (scoped names escaped the same way). */
export const npmPackagePath = (name: string): string => `/${name.replace('/', '%2F')}`

export function npmSamples(r: NpmRange): Sample[] {
  return r.downloads.map((d) => ({ metric: 'downloads', key: '', day: d.day, value: d.downloads }))
}

/** Whether a package's registry metadata points back at `owner/repo`: the proof it is this project's package. */
export function npmPointsAt(doc: { repository?: string | { url?: string } }, repo: string): boolean {
  const url = typeof doc.repository === 'string' ? doc.repository : doc.repository?.url
  if (!url) return false
  const normal = url.toLowerCase().replace(/^github:/, 'github.com/')
  const escaped = repo.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  // `owner/repo` alone is npm's shorthand for a GitHub repository
  return new RegExp(`github\\.com[/:]${escaped}(\\.git)?(/|#|$)`).test(normal) || normal === repo.toLowerCase()
}
