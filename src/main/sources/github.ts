import {
  othersQuery,
  popularSamples,
  releaseSamples,
  repoSamples,
  STAR_PAGES,
  starSamples,
  trafficSamples,
  type GhPopular,
  type GhRelease,
  type GhRepo,
  type GhStargazer,
  type GhTraffic
} from '@shared/github'
import { readmeFacts } from '@shared/presence'
import type { Day, Sample } from '@shared/types'
import type { Http } from '../http'
import type { SourceResult } from './index'

async function pages<T>(http: Http, path: string, max: number, accept?: string): Promise<T[]> {
  const out: T[] = []
  for (let page = 1; page <= max; page++) {
    const list = await http.gh<T[]>(`${path}${path.includes('?') ? '&' : '?'}per_page=100&page=${page}`, accept)
    out.push(...list)
    if (list.length < 100) break
  }
  return out
}

/**
 * Everything GitHub tells the repository's owner: stars with their dates, 14 days of traffic (views, clones,
 * referrers, paths), release downloads and the issues others opened. Each part fails on its own, so a token
 * without push access still gets stars and releases. Read-only calls.
 */
export async function snapshotGithub(repo: string, http: Http, today: Day): Promise<SourceResult> {
  const samples: Sample[] = []
  const errors: string[] = []
  const part = async (name: string, f: () => Promise<Sample[]>): Promise<void> => {
    try {
      samples.push(...(await f()))
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e)
      // the four traffic calls fail alike without push access: say it once
      const same = errors.findIndex((x) => x.endsWith(`: ${msg}`))
      if (same < 0) errors.push(`${name}: ${msg}`)
      else errors[same] = `${errors[same].split(': ')[0]}, ${name}: ${msg}`
    }
  }
  const r = `repos/${repo}`
  let info: GhRepo | null = null
  await part('repository', async () => {
    info = await http.gh<GhRepo>(r)
    return repoSamples(info, today)
  })
  if (!info) return { samples, errors }
  const stars = (info as GhRepo).stargazers_count
  await Promise.all([
    part('views', async () => trafficSamples('views', await http.gh<GhTraffic>(`${r}/traffic/views`), today)),
    part('clones', async () => trafficSamples('clones', await http.gh<GhTraffic>(`${r}/traffic/clones`), today)),
    part('referrers', async () => popularSamples('referrer', await http.gh<GhPopular[]>(`${r}/traffic/popular/referrers`), today)),
    part('paths', async () => popularSamples('path', await http.gh<GhPopular[]>(`${r}/traffic/popular/paths`), today)),
    part('stars', async () =>
      stars > STAR_PAGES * 100 ? [] : starSamples(await pages<GhStargazer>(http, `${r}/stargazers`, STAR_PAGES, 'application/vnd.github.star+json'))
    ),
    part('releases', async () => {
      const list = await pages<GhRelease>(http, `${r}/releases`, 10)
      return [...releaseSamples(list, today), { metric: 'fact.releases', key: '', day: today, value: list.filter((x) => !x.draft).length }]
    }),
    part('readme', async () => {
      const file = await http.gh<{ content: string }>(`${r}/readme`).catch((e: Error) => {
        // no README is a fact worth showing, not an error
        if (/has no/.test(e.message)) return { content: '' }
        throw e
      })
      const f = readmeFacts(Buffer.from(file.content, 'base64').toString('utf8'))
      return [
        { metric: 'fact.readme.image', key: '', day: today, value: f.image ? 1 : 0 },
        { metric: 'fact.readme.install', key: '', day: today, value: f.install ? 1 : 0 }
      ]
    }),
    part('issues', async () => {
      const s = await http.gh<{ total_count: number }>(`search/issues?q=${encodeURIComponent(othersQuery(repo))}&per_page=1`)
      return [{ metric: 'others.items', key: '', day: today, value: s.total_count }]
    })
  ])
  return { samples, errors }
}
