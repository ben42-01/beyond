import { dayOf } from './days'
import type { Day, Sample } from './types'

// The shapes of the GitHub REST answers Beyond reads, only the fields it uses.
export interface GhTraffic {
  count: number
  uniques: number
  views?: { timestamp: string; count: number; uniques: number }[]
  clones?: { timestamp: string; count: number; uniques: number }[]
}
export interface GhPopular {
  referrer?: string
  path?: string
  count: number
  uniques: number
}
export interface GhRepo {
  full_name: string
  description: string | null
  homepage: string | null
  stargazers_count: number
  forks_count: number
  subscribers_count?: number
  default_branch: string
  topics?: string[]
  license?: { spdx_id: string } | null
}
export interface GhStargazer {
  starred_at: string
}
export interface GhRelease {
  tag_name: string
  draft?: boolean
  assets: { name: string; download_count: number }[]
}

/** GitHub serves the star dates of at most this many pages of 100 without a fight; past it only the total is kept. */
export const STAR_PAGES = 40

/** Daily views or clones, plus GitHub's own 14-day totals (its uniques can't be summed from the days). */
export function trafficSamples(kind: 'views' | 'clones', t: GhTraffic, today: Day): Sample[] {
  const days = (kind === 'views' ? t.views : t.clones) ?? []
  return [
    ...days.flatMap((d) => [
      { metric: `${kind}.count`, key: '', day: dayOf(d.timestamp), value: d.count },
      { metric: `${kind}.uniques`, key: '', day: dayOf(d.timestamp), value: d.uniques }
    ]),
    { metric: `${kind}.count14d`, key: '', day: today, value: t.count },
    { metric: `${kind}.uniques14d`, key: '', day: today, value: t.uniques }
  ]
}

/** Top referrers or paths over GitHub's 14 days, as seen today. */
export function popularSamples(kind: 'referrer' | 'path', list: GhPopular[], today: Day): Sample[] {
  return list.flatMap((p) => {
    const key = (kind === 'referrer' ? p.referrer : p.path) ?? ''
    return [
      { metric: `${kind}.count14d`, key, day: today, value: p.count },
      { metric: `${kind}.uniques14d`, key, day: today, value: p.uniques }
    ]
  })
}

export function repoSamples(r: GhRepo, today: Day): Sample[] {
  return [
    { metric: 'stars.total', key: '', day: today, value: r.stargazers_count },
    { metric: 'forks.total', key: '', day: today, value: r.forks_count },
    { metric: 'watchers.total', key: '', day: today, value: r.subscribers_count ?? 0 },
    // presence facts: what a visitor or a search sees on the repository page
    { metric: 'fact.description', key: '', day: today, value: r.description?.trim() ? 1 : 0 },
    { metric: 'fact.homepage', key: '', day: today, value: r.homepage?.trim() ? 1 : 0 },
    { metric: 'fact.topics', key: '', day: today, value: r.topics?.length ?? 0 },
    { metric: 'fact.license', key: '', day: today, value: r.license && r.license.spdx_id !== 'NOASSERTION' ? 1 : 0 }
  ]
}

/** New stars per day from the stargazers' dates. Only current stargazers: someone who unstarred left no date. */
export function starSamples(list: GhStargazer[]): Sample[] {
  const perDay = new Map<Day, number>()
  for (const s of list) perDay.set(dayOf(s.starred_at), (perDay.get(dayOf(s.starred_at)) ?? 0) + 1)
  return [...perDay].map(([day, value]) => ({ metric: 'stars.new', key: '', day, value }))
}

/** Download counts per release asset, keyed `tag/asset`, so a deleted release keeps the last count Beyond saw. */
export function releaseSamples(list: GhRelease[], today: Day): Sample[] {
  return list
    .filter((r) => !r.draft)
    .flatMap((r) => r.assets.map((a) => ({ metric: 'asset.downloads', key: `${r.tag_name}/${a.name}`, day: today, value: a.download_count })))
}

/** Issues and pull requests opened by anyone but the owner: the people who wrote in. */
export const othersQuery = (repo: string): string => `repo:${repo} -author:${repo.split('/')[0]}`

/** Installer and package files people download from a release, by kind; update metadata (.yml, .blockmap) isn't one. */
const KINDS: [RegExp, string][] = [
  [/\.appimage$/i, 'AppImage'],
  [/\.deb$/i, 'deb'],
  [/\.rpm$/i, 'rpm'],
  [/\.(snap|flatpak)$/i, 'Snap/Flatpak'],
  [/\.dmg$/i, 'dmg'],
  [/\.pkg$/i, 'pkg'],
  [/\.(exe|msi|msix)$/i, 'Windows installer'],
  [/\.apk$/i, 'apk'],
  [/\.vsix$/i, 'vsix'],
  [/\.(zip|tar\.gz|tgz|tar\.xz)$/i, 'archive']
]

export function installerKind(name: string): string | null {
  return KINDS.find(([re]) => re.test(name))?.[1] ?? null
}

/** What a repository ships on GitHub Releases: the latest release and the kinds of files people download. */
export function releaseSummary(list: GhRelease[]): { latest: string; kinds: string[]; files: number } | null {
  const published = list.filter((r) => !r.draft)
  if (!published.length) return null
  const names = published.flatMap((r) => r.assets.map((a) => a.name))
  const kinds = [...new Set(names.map(installerKind).filter((k): k is string => !!k))]
  return { latest: published[0].tag_name, kinds, files: names.filter((n) => installerKind(n)).length }
}
