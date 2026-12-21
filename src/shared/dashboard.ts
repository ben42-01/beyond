import { addDays, daysBetween } from './days'
import { checklist, placesOf, type Facts } from './presence'
import type { Dashboard, Day, FunnelStage, KeyedValue, Project, RunInfo, Sample, SeriesPoint, SourceId } from './types'

/** A stored sample with the source and target it was read from. */
export interface Row extends Sample {
  source: SourceId
  target: string
}

const sum = (xs: number[]): number => xs.reduce((a, b) => a + b, 0)

/** The rows of one metric, optionally of one key. */
const of = (rows: Row[], metric: string): Row[] => rows.filter((r) => r.metric === metric)

/** A point metric's value on the last day it was measured, summed over targets and keys measured that day. */
function latest(rows: Row[], metric: string): number | null {
  const m = of(rows, metric)
  if (!m.length) return null
  const day = m.reduce((d, r) => (r.day > d ? r.day : d), '')
  return sum(m.filter((r) => r.day === day).map((r) => r.value))
}

/** Per key, the value on the last day it was measured; sorted high to low. */
function latestByKey(rows: Row[], metric: string, gone = false): KeyedValue[] {
  const m = of(rows, metric)
  const lastDay = m.reduce((d, r) => (r.day > d ? r.day : d), '')
  const byKey = new Map<string, Row>()
  for (const r of m) if (!byKey.has(r.key) || r.day > byKey.get(r.key)!.day) byKey.set(r.key, r)
  // a referrer or path that fell out of the top list is old news; a release asset that vanished is history worth keeping
  return [...byKey.values()]
    .filter((r) => gone || r.day === lastDay)
    .map((r) => ({ key: r.key, value: r.value, ...(gone ? { gone: r.day < lastDay } : {}) }))
    .sort((a, b) => b.value - a.value || a.key.localeCompare(b.key))
}

/** A daily metric summed per day over targets. */
function daily(rows: Row[], metric: string): Map<Day, number> {
  const out = new Map<Day, number>()
  for (const r of of(rows, metric)) out.set(r.day, (out.get(r.day) ?? 0) + r.value)
  return out
}

const fmt = (n: number): string => n.toLocaleString('en-US')

/** The presence facts on the last day each was measured. */
function factsOf(gh: Row[], npm: Row[], site: Row[]): Facts {
  const one = (rows: Row[], metric: string): number | undefined => latest(rows, metric) ?? undefined
  const npmKeywords: Record<string, number> = {}
  for (const target of [...new Set(npm.map((r) => r.target))]) {
    const v = latest(npm.filter((r) => r.target === target), 'fact.keywords')
    if (v !== null) npmKeywords[target] = v
  }
  return {
    description: one(gh, 'fact.description'),
    homepage: one(gh, 'fact.homepage'),
    topics: one(gh, 'fact.topics'),
    license: one(gh, 'fact.license'),
    readmeImage: one(gh, 'fact.readme.image'),
    readmeInstall: one(gh, 'fact.readme.install'),
    releases: one(gh, 'fact.releases'),
    npmKeywords,
    siteUp: one(site, 'site.up'),
    siteAnalytics: latestByKey(site, 'site.analytics').map((a) => a.key)
  }
}

export function buildDashboard(project: Project, rows: Row[], runs: RunInfo[], today: Day): Dashboard {
  const gh = rows.filter((r) => r.source === 'github')
  const npm = rows.filter((r) => r.source === 'npm')
  const site = rows.filter((r) => r.source === 'site')
  const facts = factsOf(gh, npm, site)

  const views = daily(gh, 'views.count')
  const viewUniques = daily(gh, 'views.uniques')
  const clones = daily(gh, 'clones.count')
  const cloneUniques = daily(gh, 'clones.uniques')
  const viewDays = [...views.keys()].sort()

  const newStars = daily(gh, 'stars.new')
  const starDays = [...newStars.keys()].sort()
  let running = 0
  const stars: SeriesPoint[] = starDays.length
    ? daysBetween(starDays[0], today).map((day) => ({ day, value: (running += newStars.get(day) ?? 0) }))
    : []

  const npmDaily = daily(npm, 'downloads')
  const npmDays = [...npmDaily.keys()].sort()
  const npmSeries: SeriesPoint[] = npmDays.length ? daysBetween(npmDays[0], today).map((day) => ({ day, value: npmDaily.get(day) ?? 0 })) : []
  const monthAgo = addDays(today, -29)
  const npm30 = npm.length ? sum(npmSeries.filter((p) => p.day >= monthAgo).map((p) => p.value)) : null

  const assets = latestByKey(gh, 'asset.downloads', true)
  const assetTotal = assets.length ? sum(assets.map((a) => a.value)) : null
  const starTotal = latest(gh, 'stars.total')
  const starsMonth = sum([...newStars].filter(([d]) => d >= monthAgo).map(([, v]) => v))
  const referrers = latestByKey(gh, 'referrer.uniques14d')
  const hasGithub = !!project.github

  const funnel: FunnelStage[] = [
    {
      id: 'discover',
      label: 'Discover',
      value: hasGithub && gh.length ? sum(referrers.map((r) => r.value)) : null,
      detail: hasGithub ? `visitors sent by ${referrers.length} other site${referrers.length === 1 ? '' : 's'}, last 14 days` : 'no repository to read referrers from'
    },
    {
      id: 'visit',
      label: 'Visit',
      value: latest(gh, 'views.uniques14d'),
      detail: 'unique visitors to the repository, last 14 days'
    },
    {
      id: 'install',
      label: 'Install',
      value: npm30 ?? assetTotal,
      detail:
        npm30 !== null
          ? `npm downloads, last 30 days (mirrors and bots included)${assetTotal !== null ? `; ${fmt(assetTotal)} release downloads counted` : ''}`
          : assetTotal !== null
            ? 'release asset downloads, of the releases GitHub still counts or Beyond saw'
            : 'no package or release downloads measured'
    },
    {
      id: 'star',
      label: 'Star',
      value: starTotal,
      detail: starTotal === null ? 'no repository' : `${starsMonth ? `+${fmt(starsMonth)}` : 'none'} in the last 30 days`
    },
    {
      id: 'writes',
      label: 'Writes in',
      value: latest(gh, 'others.items'),
      detail: 'issues and pull requests opened by someone other than the owner, all time'
    }
  ]

  return {
    project,
    running: false,
    runs,
    funnel,
    views: viewDays.map((day) => ({ day, views: views.get(day) ?? 0, uniques: viewUniques.get(day) ?? 0 })),
    clones: [...clones.keys()].sort().map((day) => ({ day, clones: clones.get(day) ?? 0, uniques: cloneUniques.get(day) ?? 0 })),
    stars,
    npm: npmSeries,
    referrers,
    paths: latestByKey(gh, 'path.count14d'),
    assets,
    presence: { places: placesOf(project, (facts.releases ?? 0) > 0), checks: checklist(project, facts) },
    trafficKept: { since: viewDays[0] ?? null, days: viewDays.length }
  }
}

/** The CSV Beyond writes to the workspace's metrics folder, so losing the database never loses history. */
export function toCsv(rows: Row[]): string {
  const q = (s: string): string => (/[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s)
  const sorted = [...rows].sort((a, b) => a.day.localeCompare(b.day) || a.source.localeCompare(b.source) || a.target.localeCompare(b.target) || a.metric.localeCompare(b.metric) || a.key.localeCompare(b.key))
  return ['day,source,target,metric,key,value', ...sorted.map((r) => [r.day, r.source, q(r.target), r.metric, q(r.key), String(r.value)].join(','))].join('\n') + '\n'
}
