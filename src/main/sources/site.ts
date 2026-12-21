import { analyticsIn } from '@shared/presence'
import type { Day } from '@shared/types'
import type { Http } from '../http'
import type { SourceResult } from './index'

/**
 * The project's own website: whether it answers, and which analytics tool it already loads (so Beyond can offer to
 * read that tool later). One GET of the home page a day; Beyond adds nothing to the site.
 */
export async function snapshotSite(url: string, http: Http, today: Day): Promise<SourceResult> {
  try {
    const r = await http.page(url)
    const up = r.status >= 200 && r.status < 400
    return {
      samples: [
        { metric: 'site.up', key: '', day: today, value: up ? 1 : 0 },
        ...(up ? analyticsIn(r.html).map((tool) => ({ metric: 'site.analytics', key: tool, day: today, value: 1 })) : [])
      ],
      errors: up ? [] : [`the home page answered ${r.status}`]
    }
  } catch (e) {
    // no answer at all can be this machine being offline: record nothing rather than call the site down
    return { samples: [], errors: [`the home page did not load (${e instanceof Error ? e.message : String(e)})`] }
  }
}
