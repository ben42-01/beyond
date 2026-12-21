import { useEffect, useState } from 'react'
import type { Project, Settings } from '@shared/types'
import { AddProject } from './components/AddProject'
import { DashboardView } from './components/DashboardView'
import { Logo } from './components/Logo'
import { ThemeSwitch } from './components/ThemeSwitch'
import { Welcome } from './components/Welcome'

export function App(): React.JSX.Element {
  const [settings, setSettings] = useState<Settings | null>(null)
  const [projects, setProjects] = useState<Project[]>([])
  const [selected, setSelected] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)

  const reload = async (): Promise<Project[]> => {
    const list = await window.api.projects.list()
    setProjects(list)
    return list
  }
  useEffect(() => {
    void window.api.settings.get().then(setSettings)
    void reload().then((list) => setSelected((s) => s ?? list[0]?.id ?? null))
  }, [])

  const isMac = navigator.userAgent.includes('Mac')
  const titlebar = (
    <header className={`titlebar${isMac ? ' mac' : ''}`}>
      <Logo size={16} />
      <span className="wordmark">
        <span className="subtle">sldev</span> Beyond
      </span>
    </header>
  )

  if (!settings) return <div className="app">{titlebar}</div>
  if (!settings.workspace)
    return (
      <div className="app" style={{ gridTemplateColumns: '1fr' }}>
        {titlebar}
        <main className="main">
          <Welcome onDone={(s) => setSettings(s)} />
        </main>
      </div>
    )

  const onAdded = (p: Project): void => {
    void reload()
    setSelected(p.id)
    setAdding(false)
  }
  const showAdd = adding || projects.length === 0

  return (
    <div className="app">
      {titlebar}
      <nav className="sidebar">
        <div className="section">Projects</div>
        {projects.map((p) => (
          <button
            key={p.id}
            className={`item${p.id === selected && !showAdd ? ' active' : ''}`}
            onClick={() => {
              setSelected(p.id)
              setAdding(false)
            }}
          >
            <span>{p.name}</span>
            <span className="sub">{p.github ?? p.npm.join(', ')}</span>
          </button>
        ))}
        <button className="btn ghost add" onClick={() => setAdding(true)}>
          + Add project
        </button>
        <div className="sidebar-foot">
          <ThemeSwitch />
        </div>
      </nav>
      <main className="main">
        {showAdd ? (
          <AddProject first={projects.length === 0} onAdded={onAdded} onCancel={projects.length ? () => setAdding(false) : undefined} />
        ) : selected ? (
          <DashboardView
            id={selected}
            onRemoved={() =>
              void reload().then((list) => {
                setSelected(list[0]?.id ?? null)
                setAdding(false)
              })
            }
          />
        ) : null}
      </main>
    </div>
  )
}
