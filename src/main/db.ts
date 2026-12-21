import type { DatabaseSync } from 'node:sqlite'
import type { Row } from '@shared/dashboard'
import type { Day, RunInfo, Sample, SourceId } from '@shared/types'

const SCHEMA = 1

/**
 * The measured numbers: every sample keyed by source, target (a repository, a package), metric, key and day, so a
 * snapshot taken twice in a day replaces its own values. Keyed by target rather than project: two projects that share
 * a repository share its history, and removing a project never loses it.
 */
export class MetricsDb {
  private db: DatabaseSync

  constructor(file: string) {
    // loaded on use, not imported: a static import of node:sqlite is resolved by the bundler, which doesn't know it
    const sqlite = process.getBuiltinModule('node:sqlite') as typeof import('node:sqlite') | undefined
    if (!sqlite) throw new Error('This build of Node has no node:sqlite')
    this.db = new sqlite.DatabaseSync(file)
    this.db.exec(`
      PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL;
      CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS samples (
        source TEXT NOT NULL, target TEXT NOT NULL, metric TEXT NOT NULL, key TEXT NOT NULL, day TEXT NOT NULL,
        value REAL NOT NULL, PRIMARY KEY (source, target, metric, key, day)) WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS runs (
        source TEXT NOT NULL, target TEXT NOT NULL, at TEXT NOT NULL, ok INTEGER NOT NULL, error TEXT,
        PRIMARY KEY (source, target, at));
      INSERT OR IGNORE INTO meta (key, value) VALUES ('schema', '${SCHEMA}');
    `)
  }

  put(source: SourceId, target: string, samples: Sample[]): void {
    const st = this.db.prepare('INSERT OR REPLACE INTO samples (source, target, metric, key, day, value) VALUES (?, ?, ?, ?, ?, ?)')
    this.db.exec('BEGIN')
    try {
      for (const s of samples) st.run(source, target, s.metric, s.key, s.day, s.value)
      this.db.exec('COMMIT')
    } catch (e) {
      this.db.exec('ROLLBACK')
      throw e
    }
  }

  logRun(run: RunInfo): void {
    this.db.prepare('INSERT OR REPLACE INTO runs (source, target, at, ok, error) VALUES (?, ?, ?, ?, ?)').run(run.source, run.target, run.at, run.ok ? 1 : 0, run.error)
  }

  /** The most recent run of each target. */
  lastRuns(targets: { source: SourceId; target: string }[]): RunInfo[] {
    const st = this.db.prepare('SELECT source, target, at, ok, error FROM runs WHERE source = ? AND target = ? ORDER BY at DESC LIMIT 1')
    return targets.flatMap((t) => {
      const r = st.get(t.source, t.target) as { source: SourceId; target: string; at: string; ok: number; error: string | null } | undefined
      return r ? [{ ...r, ok: !!r.ok }] : []
    })
  }

  /** The last day a target was read without an error, or null if never. */
  lastOkDay(source: SourceId, target: string): Day | null {
    const r = this.db.prepare('SELECT max(at) AS at FROM runs WHERE source = ? AND target = ? AND ok = 1').get(source, target) as { at: string | null }
    return r.at ? r.at.slice(0, 10) : null
  }

  rows(targets: { source: SourceId; target: string }[]): Row[] {
    const st = this.db.prepare('SELECT source, target, metric, key, day, value FROM samples WHERE source = ? AND target = ?')
    return targets.flatMap((t) => st.all(t.source, t.target) as unknown as Row[])
  }

  close(): void {
    this.db.close()
  }
}
