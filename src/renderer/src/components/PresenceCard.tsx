import { useState } from 'react'
import type { Dashboard } from '@shared/types'
import { message } from '../lib/errors'

const MARK = { ok: '✓', todo: '○', info: 'i' } as const

/** Where the project is (found and added) and the basics a visitor or a search notices first. */
export function PresenceCard({ d }: { d: Dashboard }): React.JSX.Element {
  const [link, setLink] = useState('')
  const [error, setError] = useState<string | null>(null)
  const { places, checks } = d.presence
  const todo = checks.filter((c) => c.state === 'todo').length

  const add = async (): Promise<void> => {
    try {
      await window.api.projects.addLink(d.project.id, link)
      setLink('')
      setError(null)
    } catch (e) {
      setError(message(e))
    }
  }

  return (
    <section className="card presence" data-testid="presence">
      <div className="presence-cols">
        <div>
          <div className="card-head" style={{ marginBottom: 6 }}>
            <h2>Where it is</h2>
            <span className="note">found from the project, plus links you add</span>
          </div>
          <table className="list places">
            <tbody>
              {places.map((p) => (
                <tr key={p.url}>
                  <td className="kind">{p.label}</td>
                  <td className="key" title={p.url}>
                    <button className="linkish" onClick={() => window.api.openExternal(p.url)}>
                      {p.url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '')}
                    </button>
                  </td>
                  <td className="num">
                    {!p.auto && (
                      <button className="linkish" aria-label={`Remove ${p.url}`} title="Remove this link" onClick={() => void window.api.projects.removeLink(d.project.id, p.url)}>
                        Remove
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="row" style={{ marginTop: 10 }}>
            <input
              data-testid="link-input"
              placeholder="Add a place: a social account, store page, directory…"
              value={link}
              spellCheck={false}
              onChange={(e) => setLink(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && link.trim() && void add()}
            />
            <button className="btn" disabled={!link.trim()} onClick={() => void add()}>
              Add
            </button>
          </div>
          {error && <p className="error" style={{ fontSize: 12, marginTop: 6 }}>{error}</p>}
        </div>
        <div>
          <div className="card-head" style={{ marginBottom: 6 }}>
            <h2>The basics</h2>
            <span className="note">{checks.length ? (todo ? `${todo} to look at` : 'all in place') : 'measured at the next snapshot'}</span>
          </div>
          <ul className="checks">
            {checks.map((c) => (
              <li key={c.id} className={c.state} data-check={c.id}>
                <span className="mark" aria-label={c.state === 'ok' ? 'done' : c.state === 'todo' ? 'to do' : 'note'}>
                  {MARK[c.state]}
                </span>
                <span>
                  {c.label}
                  <br />
                  <span className="subtle">{c.detail}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  )
}
