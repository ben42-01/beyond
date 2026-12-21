import { useEffect, useState } from 'react'
import type { Settings } from '@shared/types'
import { message } from '../lib/errors'

/** First run: where Beyond keeps its plain files. */
export function Welcome({ onDone }: { onDone: (s: Settings) => void }): React.JSX.Element {
  const [dir, setDir] = useState('')
  const [error, setError] = useState<string | null>(null)
  useEffect(() => void window.api.workspace.suggested().then(setDir), [])
  const use = async (): Promise<void> => {
    try {
      onDone(await window.api.workspace.use(dir.trim()))
    } catch (e) {
      setError(message(e))
    }
  }
  return (
    <div className="panel" data-testid="welcome">
      <h1>Help people find what you built</h1>
      <p className="muted">
        Beyond keeps track of where your project stands, helps you find the people who need it, and suggests small, honest steps to
        reach them. Nothing goes public without your click, and your data stays on this machine.
      </p>
      <div className="field">
        <label htmlFor="ws">Where should Beyond keep its files?</label>
        <div className="row">
          <input id="ws" value={dir} onChange={(e) => setDir(e.target.value)} spellCheck={false} />
          <button
            className="btn"
            onClick={async () => {
              const picked = await window.api.workspace.choose()
              if (picked) setDir(picked)
            }}
          >
            Choose…
          </button>
        </div>
        <span className="subtle" style={{ fontSize: 12 }}>
          Your projects, plans and history, as plain files you can read and edit.
        </span>
      </div>
      {error && <p className="error">{error}</p>}
      <div className="row">
        <button className="btn primary" disabled={!dir.trim()} onClick={use}>
          Use this folder
        </button>
      </div>
    </div>
  )
}
