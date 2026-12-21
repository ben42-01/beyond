import { npmRange, npmRangePath, npmSamples, type NpmRange } from '@shared/npm'
import type { Day } from '@shared/types'
import { endpoints, type Http } from '../http'
import type { SourceResult } from './index'

/** Daily downloads from npm's public API: a year the first time, then the last month (npm corrects recent days). */
export async function snapshotNpm(name: string, http: Http, today: Day, lastOk: Day | null): Promise<SourceResult> {
  const range = npmRange(today, lastOk)
  try {
    const r = await http.json<NpmRange>(`${endpoints.npmApi}${npmRangePath(name, range)}`)
    if (!r) return { samples: [], errors: [`npm has no package called ${name}. If it's an app, its downloads come from GitHub Releases, counted with the repository; remove it from sources.yml.`] }
    return { samples: npmSamples(r), errors: [] }
  } catch (e) {
    return { samples: [], errors: [`downloads: ${e instanceof Error ? e.message : String(e)}`] }
  }
}
