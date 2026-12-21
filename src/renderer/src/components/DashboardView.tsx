import { useCallback, useEffect, useState } from 'react'
import type { Dashboard, KeyedValue, RunInfo } from '@shared/types'
import { message } from '../lib/errors'
import { Columns, Line } from './Charts'
import { PresenceCard } from './PresenceCard'

const fmt = (n: number): string => n.toLocaleString('en-US')

function ago(iso: string): string {
  const d = new Date(iso)
  const today = new Date().toDateString() === d.toDateString()
  const time = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  return today ? `today at ${time}` : `${d.toLocaleDateString()} at ${time}`
}

function Card({
  title,
  note,
  tableable,
  children
}: {
  title: string
  note?: string
  tableable?: boolean
  children: (table: boolean) => React.ReactNode
}): React.JSX.Element {
  const [table, setTable] = useState(false)
  return (
    <section className="card">
      <div className="card-head">
        <h2>{title}</h2>
        <span className="row">
          {note && <span className="note">{note}</span>}
          {tableable && (
            <button className="linkish" style={{ fontSize: 11 }} onClick={() => setTable(!table)}>
              {table ? 'Chart' : 'Table'}
            </button>
          )}
        </span>
      </div>
      {children(table)}
    </section>
  )
}

function List({ items, empty, unit }: { items: KeyedValue[]; empty: string; unit: string }): React.JSX.Element {
  if (!items.length) return <div className="empty">{empty}</div>
  return (
    <table className="list">
      <tbody>
        {items.slice(0, 10).map((r) => (
          <tr key={r.key}>
            <td className="key" title={r.key}>
              {r.key}
              {r.gone && <span className="tag">no longer on GitHub</span>}
            </td>
            <td className="num">
              {fmt(r.value)} <span className="subtle">{unit}</span>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function Status({ d, onSnapshot }: { d: Dashboard; onSnapshot: () => void }): React.JSX.Element {
  const last = d.runs.reduce<RunInfo | null>((a, r) => (!a || r.at > a.at ? r : a), null)
  const problems = d.runs.filter((r) => r.error)
  return (
    <>
      <div className="row" style={{ justifyContent: 'flex-end', flexShrink: 0 }}>
        <span className="status-line" data-testid="status">
          {d.running ? (
            <>
              <span className="dot busy" /> Measuring…
            </>
          ) : last ? (
            <>Measured {ago(last.at)}</>
          ) : (
            <>Not measured yet</>
          )}
        </span>
        <button className="btn" disabled={d.running} onClick={onSnapshot}>
          Measure now
        </button>
      </div>
      {problems.length > 0 && !d.running && (
        <div className="notice" data-testid="problems">
          {problems.map((r) => `${r.target}: ${r.error}`).join('\n')}
        </div>
      )}
    </>
  )
}

/** Asks before removing: says what goes (the project's folder) and what stays (its measured history). */
function RemoveProject({ d, onRemoved }: { d: Dashboard; onRemoved: () => void }): React.JSX.Element {
  const [asking, setAsking] = useState(false)
  const [error, setError] = useState<string | null>(null)
  if (!asking)
    return (
      <button className="btn ghost" onClick={() => setAsking(true)}>
        Remove project…
      </button>
    )
  return (
    <div className="confirm" data-testid="confirm-remove">
      <p>
        Remove <b>{d.project.name}</b> from Beyond? Its folder <span className="mono">projects/{d.project.id}</span> is deleted from the
        workspace. The numbers measured so far stay, and come back if you add the same repository or package again.
      </p>
      {error && <p className="error">{error}</p>}
      <div className="row">
        <button
          className="btn danger"
          onClick={() =>
            void window.api.projects
              .remove(d.project.id)
              .then(onRemoved)
              .catch((e) => setError(message(e)))
          }
        >
          Remove
        </button>
        <button className="btn ghost" onClick={() => setAsking(false)}>
          Cancel
        </button>
      </div>
    </div>
  )
}

export function DashboardView({ id, onRemoved }: { id: string; onRemoved: () => void }): React.JSX.Element {
  const [d, setD] = useState<Dashboard | null>(null)
  const [error, setError] = useState<string | null>(null)
  const load = useCallback(() => {
    window.api
      .dashboard(id)
      .then((x) => {
        setD(x)
        setError(null)
      })
      .catch((e) => setError(message(e)))
  }, [id])
  useEffect(() => {
    setD(null)
    load()
    return window.api.onChanged((changed) => changed === id && load())
  }, [id, load])

  if (error) return <p className="error">{error}</p>
  if (!d) return <p className="muted">Loading…</p>
  const p = d.project
  const views = d.views.map((v) => ({ day: v.day, value: v.uniques }))
  const npm90 = d.npm.slice(-90)
  const clones = d.clones.reduce((a, c) => a + c.clones, 0)

  return (
    <div className="page" data-testid="dashboard">
      <div className="dash-head">
        <div>
          <h1>{p.name}</h1>
          {p.description && <p className="muted">{p.description}</p>}
          <div className="links">
            {p.github && (
              <button className="linkish" onClick={() => window.api.openExternal(`https://github.com/${p.github}`)}>
                {p.github}
              </button>
            )}
            {p.npm.map((n) => (
              <button key={n} className="linkish" onClick={() => window.api.openExternal(`https://www.npmjs.com/package/${n}`)}>
                npm: {n}
              </button>
            ))}
            {p.site && /^https:\/\//.test(p.site) && (
              <button className="linkish" onClick={() => window.api.openExternal(p.site!)}>
                {p.site.replace(/^https:\/\//, '')}
              </button>
            )}
          </div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, alignItems: 'flex-end' }}>
          <Status d={d} onSnapshot={() => void window.api.snapshot(id).catch((e) => setError(message(e)))} />
          <RemoveProject d={d} onRemoved={onRemoved} />
        </div>
      </div>

      <div className="funnel" data-testid="funnel">
        {d.funnel.map((s) => (
          <div className="stage" key={s.id} data-stage={s.id}>
            <span className="label">{s.label}</span>
            {s.value === null ? <span className="value none">not measured</span> : <span className="value">{fmt(s.value)}</span>}
            <span className="detail">{s.detail}</span>
          </div>
        ))}
      </div>

      <PresenceCard d={d} />

      <div className="grid2">
        <Card
          title="Unique visitors per day"
          tableable={views.length > 0}
          note={d.trafficKept.days ? `${d.trafficKept.days} days kept since ${d.trafficKept.since}; GitHub keeps 14` : undefined}
        >
          {(t) => (views.length ? <Columns data={views} unit="visitors" table={t} /> : <div className="empty">No traffic yet. GitHub shows it to people who can push to the repository.</div>)}
        </Card>
        <Card title="Stars" tableable={d.stars.length > 0} note={d.stars.length ? 'current stargazers, by the day they starred' : undefined}>
          {(t) => (d.stars.length ? <Line data={d.stars} unit="stars" table={t} /> : <div className="empty">No star dates yet.</div>)}
        </Card>
        {p.npm.length > 0 && (
          <Card title="npm downloads per day" tableable={npm90.length > 0} note="last 90 days, mirrors and bots included">
            {(t) => (npm90.length ? <Columns data={npm90} unit="downloads" table={t} /> : <div className="empty">No downloads measured yet.</div>)}
          </Card>
        )}
        {p.github && (
          <Card title="Release downloads" note="per asset, as GitHub counted it">
            {() => <List items={d.assets} empty="No release assets." unit="" />}
          </Card>
        )}
        {p.github && (
          <Card title="Where visitors came from" note="unique visitors, last 14 days">
            {() => <List items={d.referrers} empty="No referring sites in the last 14 days." unit="" />}
          </Card>
        )}
        {p.github && (
          <Card title="Most visited pages" note={`views, last 14 days · ${fmt(clones)} clones kept`}>
            {() => <List items={d.paths} empty="No page views in the last 14 days." unit="" />}
          </Card>
        )}
      </div>
    </div>
  )
}
