import { useState } from 'react'
import type { Detected, Project } from '@shared/types'
import { message } from '../lib/errors'

/**
 * Paste a repository or pick a folder; Beyond detects what it can and shows it for the owner to confirm. Nothing is
 * written until they press Add.
 */
export function AddProject({ first, onAdded, onCancel }: { first: boolean; onAdded: (p: Project) => void; onCancel?: () => void }): React.JSX.Element {
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [found, setFound] = useState<Detected | null>(null)
  const [name, setName] = useState('')
  const [picked, setPicked] = useState<Set<string>>(new Set())
  const [extra, setExtra] = useState('')

  const run = async (source: string): Promise<void> => {
    setBusy(true)
    setError(null)
    setFound(null)
    try {
      const d = await window.api.projects.detect(source)
      setFound(d)
      setName(d.name)
      setPicked(new Set(d.npm.filter((p) => p.verified).map((p) => p.name)))
    } catch (e) {
      setError(message(e))
    } finally {
      setBusy(false)
    }
  }

  const add = async (): Promise<void> => {
    if (!found) return
    setBusy(true)
    setError(null)
    try {
      const npm = [...picked, ...extra.split(/[\s,]+/).filter(Boolean)]
      onAdded(await window.api.projects.add({ name, description: found.description, github: found.github, npm, site: found.homepage }))
    } catch (e) {
      setError(message(e))
      setBusy(false)
    }
  }

  const toggle = (n: string): void => {
    const next = new Set(picked)
    if (next.has(n)) next.delete(n)
    else next.add(n)
    setPicked(next)
  }

  return (
    <div className="panel" data-testid="add-project">
      <h1>{first ? 'Add your first project' : 'Add a project'}</h1>
      <p className="muted">
        Paste its GitHub repository, or pick its folder. Beyond reads what it can find (stars, traffic, releases, the npm packages it
        publishes) through your GitHub CLI login, and only reads.
      </p>
      <div className="row">
        <input
          data-testid="repo-input"
          placeholder="https://github.com/you/project"
          value={input}
          spellCheck={false}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && input.trim() && void run(input)}
        />
        <button className="btn" disabled={busy || !input.trim()} onClick={() => void run(input)}>
          Look it up
        </button>
        <button
          className="btn ghost"
          disabled={busy}
          onClick={async () => {
            const dir = await window.api.projects.pickFolder()
            if (dir) {
              setInput(dir)
              void run(dir)
            }
          }}
        >
          Pick folder…
        </button>
      </div>
      {busy && !found && <p className="muted">Looking…</p>}
      {error && !found && <p className="error">{error}</p>}
      {found && (
        <>
          <div className="field">
            <label htmlFor="pname">Name</label>
            <input id="pname" value={name} onChange={(e) => setName(e.target.value)} />
            {found.description && <span className="muted">{found.description}</span>}
          </div>
          <div className="field" data-testid="found">
            <label>What Beyond will measure</label>
            <div className="check found">
              <span className="tick">✓</span>
              <span>
                Repository <span className="mono">{found.github}</span>
                <br />
                <span className="subtle">Stars, visitors and where they came from, clones, issues and pull requests from others.</span>
              </span>
            </div>
            <div className="check found">
              <span className="tick">{found.releases ? '✓' : '–'}</span>
              {found.releases ? (
                <span>
                  Downloads from GitHub Releases <span className="subtle">(latest {found.releases.latest})</span>
                  <br />
                  <span className="subtle">
                    {found.releases.kinds.length ? `${found.releases.kinds.join(' · ')}: ` : ''}
                    {found.releases.files} downloadable file{found.releases.files === 1 ? '' : 's'}, counted per file. This is where a desktop app's
                    installs show up.
                  </span>
                </span>
              ) : (
                <span className="subtle">No GitHub releases yet. Their downloads will be counted once there are some.</span>
              )}
            </div>
            {found.npm.map((p) => (
              <label key={p.name} className="check">
                <input type="checkbox" checked={picked.has(p.name)} onChange={() => toggle(p.name)} />
                <span>
                  npm package <span className="mono">{p.name}</span> <span className="subtle">from {p.path}</span>
                  <br />
                  <span className="subtle">
                    Daily downloads.{' '}
                    {p.verified ? 'Its npm page points back at this repository.' : 'Its npm page does not point at this repository: check it is yours.'}
                  </span>
                </span>
              </label>
            ))}
            {found.homepage && (
              <div className="check found">
                <span className="tick">–</span>
                <span>
                  Website <span className="mono">{found.homepage.replace(/^https?:\/\//, '')}</span>
                  <br />
                  <span className="subtle">Visits need an analytics tool you already use. Beyond will ask about it later.</span>
                </span>
              </div>
            )}
          </div>
          <div className="field">
            <label htmlFor="extra">Other npm packages (optional)</label>
            <input id="extra" placeholder="package-name, @scope/other" value={extra} onChange={(e) => setExtra(e.target.value)} spellCheck={false} />
            <span className="subtle" style={{ fontSize: 12 }}>
              Only packages published on npmjs.com. An app on GitHub Releases is already counted above.
            </span>
          </div>
          {error && <p className="error">{error}</p>}
          <div className="row">
            <button className="btn primary" data-testid="add-confirm" disabled={busy || !name.trim()} onClick={() => void add()}>
              Add and take the first snapshot
            </button>
            {onCancel && (
              <button className="btn ghost" onClick={onCancel}>
                Cancel
              </button>
            )}
          </div>
        </>
      )}
      {!found && onCancel && (
        <div className="row">
          <button className="btn ghost" onClick={onCancel}>
            Cancel
          </button>
        </div>
      )}
    </div>
  )
}
