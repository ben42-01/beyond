import type { Day, Project, Sample, SourceId } from '@shared/types'
import type { Http } from '../http'
import { snapshotGithub } from './github'
import { snapshotNpm } from './npm'
import { snapshotSite } from './site'

/** What one source read: the samples that came back, and a line per part that didn't. */
export interface SourceResult {
  samples: Sample[]
  errors: string[]
}

export interface Target {
  source: SourceId
  target: string
}

/** The things a project measures, one per source and target. */
export function targetsOf(p: Project): Target[] {
  return [
    ...(p.github ? [{ source: 'github' as const, target: p.github }] : []),
    ...p.npm.map((target) => ({ source: 'npm' as const, target })),
    ...(p.site && /^https?:\/\//.test(p.site) ? [{ source: 'site' as const, target: p.site }] : [])
  ]
}

export function readTarget(t: Target, http: Http, today: Day, lastOk: Day | null): Promise<SourceResult> {
  if (t.source === 'github') return snapshotGithub(t.target, http, today)
  if (t.source === 'site') return snapshotSite(t.target, http, today)
  return snapshotNpm(t.target, http, today, lastOk)
}
