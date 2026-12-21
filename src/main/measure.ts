import { buildDashboard, toCsv } from '@shared/dashboard'
import { dayOf } from '@shared/days'
import type { Dashboard, Project } from '@shared/types'
import type { MetricsDb } from './db'
import type { Http } from './http'
import { readTarget, targetsOf } from './sources'
import { writeMetrics } from './workspace'

/**
 * Takes snapshots and serves dashboards. A snapshot reads every target of a project, stores what came back (a part
 * that failed leaves the rest), logs the run and exports the project's full history to the workspace as CSV.
 */
export class Measure {
  private running = new Map<string, Promise<void>>()
  private timer: NodeJS.Timeout | null = null

  constructor(
    private db: MetricsDb,
    private http: Http,
    private workspace: () => string | null,
    private projects: () => Project[],
    private changed: (projectId: string) => void,
    private now: () => Date = () => new Date()
  ) {}

  /** One snapshot at a time per project; asking again while it runs waits for the same one. */
  snapshot(p: Project): Promise<void> {
    const busy = this.running.get(p.id)
    if (busy) return busy
    const run = this.take(p).finally(() => this.running.delete(p.id))
    this.running.set(p.id, run)
    this.changed(p.id)
    return run
  }

  isRunning(id: string): boolean {
    return this.running.has(id)
  }

  private async take(p: Project): Promise<void> {
    const today = dayOf(this.now())
    await Promise.all(
      targetsOf(p).map(async (t) => {
        const r = await readTarget(t, this.http, today, this.db.lastOkDay(t.source, t.target))
        this.db.put(t.source, t.target, r.samples)
        // ok when something came back: a repo without push access still has stars worth a day
        this.db.logRun({ ...t, at: this.now().toISOString(), ok: r.samples.length > 0, error: r.errors.length ? r.errors.join('\n') : null })
      })
    )
    const ws = this.workspace()
    if (ws) writeMetrics(ws, p.id, toCsv(this.db.rows(targetsOf(p))))
    this.changed(p.id)
  }

  dashboard(p: Project): Dashboard {
    const targets = targetsOf(p)
    return buildDashboard(p, this.db.rows(targets), this.db.lastRuns(targets), dayOf(this.now()))
  }

  /** Projects with a target not yet read today. */
  due(): Project[] {
    const today = dayOf(this.now())
    return this.projects().filter((p) => targetsOf(p).some((t) => this.db.lastOkDay(t.source, t.target) !== today))
  }

  /**
   * The daily snapshot while the app is open: shortly after start, then hourly for whatever isn't done today. A missed
   * day needs no special case: GitHub returns 14 days of traffic and every star's date, npm a month of downloads.
   * A target that keeps failing is tried again each hour, which stays far inside GitHub's rate limits.
   */
  start(delayMs = 3000, everyMs = 60 * 60 * 1000): void {
    const tick = (): void => {
      for (const p of this.due()) void this.snapshot(p).catch((e) => console.error('snapshot', p.id, e))
    }
    setTimeout(tick, delayMs)
    this.timer = setInterval(tick, everyMs)
  }

  stop(): void {
    if (this.timer) clearInterval(this.timer)
  }
}
