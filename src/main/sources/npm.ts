import { npmPackagePath, npmRange, npmRangePath, npmSamples, type NpmRange } from '@shared/npm'
import type { Day } from '@shared/types'
import { endpoints, type Http } from '../http'
import type { SourceResult } from './index'

/** Daily downloads from npm's public API: a year the first time, then the last month (npm corrects recent days). */
export async function snapshotNpm(name: string, http: Http, today: Day, lastOk: Day | null): Promise<SourceResult> {
  const range = npmRange(today, lastOk)
  try {
    const r = await http.json<NpmRange>(`${endpoints.npmApi}${npmRangePath(name, range)}`)
    if (!r) return { samples: [], errors: [`npm has no package called ${name}. If it's an app, its downloads come from GitHub Releases, counted with the repository; remove it from sources.yml.`] }
    // what npm search reads: a missing document only costs the fact, not the downloads
    const doc = await http.json<{ keywords?: string[]; versions?: Record<string, { keywords?: string[] }>; 'dist-tags'?: { latest?: string } }>(`${endpoints.npmRegistry}${npmPackagePath(name)}`).catch(() => null)
    const latest = doc?.['dist-tags']?.latest
    const keywords = (latest && doc?.versions?.[latest]?.keywords) || doc?.keywords
    const facts = doc ? [{ metric: 'fact.keywords', key: '', day: today, value: Array.isArray(keywords) ? keywords.length : 0 }] : []
    return { samples: [...npmSamples(r), ...facts], errors: [] }
  } catch (e) {
    return { samples: [], errors: [`downloads: ${e instanceof Error ? e.message : String(e)}`] }
  }
}
