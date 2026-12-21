import { mkdtempSync, readFileSync, rmSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { Project } from '@shared/types'
import { MetricsDb } from '../src/main/db'
import { detect, missingOnNpm } from '../src/main/detect'
import { ghError } from '../src/main/http'
import { Measure } from '../src/main/measure'
import { snapshotGithub } from '../src/main/sources/github'
import { listProjects, removeProject, saveProject } from '../src/main/workspace'
import { fakeHttp } from './fakeHttp'

const widget: Project = { id: 'widget', name: 'Widget', github: 'acme/widget', npm: ['widget-cli'], site: 'https://widget.example', links: [], added: '2026-12-21' }
const NOW = new Date('2026-12-21T12:00:00Z')

let dir: string
let db: MetricsDb
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'beyond-test-'))
  db = new MetricsDb(join(dir, 'beyond.db'))
})
afterEach(() => {
  db.close()
  rmSync(dir, { recursive: true, force: true })
})

const measure = (http = fakeHttp(), projects = [widget]): Measure =>
  new Measure(db, http, () => join(dir, 'ws'), () => projects, () => {}, () => NOW)

describe('a snapshot', () => {
  it('fills the dashboard from GitHub and npm', async () => {
    const m = measure()
    await m.snapshot(widget)
    const d = m.dashboard(widget)
    const stage = (id: string) => d.funnel.find((f) => f.id === id)!
    expect(stage('discover').value).toBe(7)
    expect(stage('visit').value).toBe(9)
    expect(stage('star').value).toBe(3)
    expect(stage('star').detail).toBe('+2 in the last 30 days')
    expect(stage('writes').value).toBe(2)
    // the fixture's downloads cycle 0..6 by day: four weeks (84) plus 0 and 1
    expect(stage('install').value).toBe(85)
    expect(stage('install').detail).toContain('6 release downloads counted')
    expect(d.views).toHaveLength(14)
    expect(d.trafficKept).toEqual({ since: '2026-12-08', days: 14 })
    expect(d.stars.at(-1)).toEqual({ day: '2026-12-21', value: 3 })
    expect(d.stars[0].day).toBe('2026-11-02')
    expect(d.referrers.map((r) => r.key)).toEqual(['github.com', 'news.ycombinator.com'])
    expect(d.assets).toEqual([
      { key: 'v1.1.0/widget-1.1.0.AppImage', value: 4, gone: false },
      { key: 'v1.1.0/widget-1.1.0.dmg', value: 2, gone: false }
    ])
    expect(d.runs.map((r) => [r.source, r.ok, r.error])).toEqual([
      ['github', true, null],
      ['npm', true, null],
      ['site', true, null]
    ])
  })

  it('records where the project is and its basics', async () => {
    const m = measure()
    await m.snapshot(widget)
    const { places, checks } = m.dashboard(widget).presence
    expect(places.map((p) => p.label)).toEqual(['GitHub', 'GitHub Releases', 'npm', 'Website'])
    expect(Object.fromEntries(checks.map((c) => [c.id, c.state]))).toEqual({
      description: 'ok',
      topics: 'todo',
      license: 'ok',
      homepage: 'ok',
      'readme-image': 'todo',
      'readme-install': 'ok',
      releases: 'ok',
      'npm-keywords-widget-cli': 'ok',
      'site-up': 'ok',
      'site-analytics': 'info'
    })
    expect(checks.find((c) => c.id === 'site-analytics')!.detail).toContain('Plausible')
  })

    it('exports the whole history to the workspace as CSV', async () => {
    await measure().snapshot(widget)
    const csv = readFileSync(join(dir, 'ws', 'metrics', 'widget.csv'), 'utf8').split('\n')
    expect(csv[0]).toBe('day,source,target,metric,key,value')
    expect(csv).toContain('2026-12-08,github,acme/widget,views.count,,1')
    expect(csv).toContain('2026-12-21,github,acme/widget,asset.downloads,v1.1.0/widget-1.1.0.dmg,2')
  })

  it('keeps the traffic GitHub forgets, and release assets that were deleted', async () => {
    db.put('github', 'acme/widget', [
      { metric: 'views.count', key: '', day: '2026-11-01', value: 8 },
      { metric: 'asset.downloads', key: 'v1.0.0/widget-1.0.0.AppImage', day: '2026-11-01', value: 11 }
    ])
    const m = measure()
    await m.snapshot(widget)
    const d = m.dashboard(widget)
    expect(d.trafficKept).toEqual({ since: '2026-11-01', days: 15 })
    expect(d.assets.find((a) => a.key.startsWith('v1.0.0'))).toEqual({ key: 'v1.0.0/widget-1.0.0.AppImage', value: 11, gone: true })
  })

  it('stores what worked when traffic is refused, and says why once', async () => {
    const refused = ghError('gh: Must have push access to view repository collaborators. (HTTP 403)', 'repos/acme/widget/traffic/views', 1)
    const m = measure(fakeHttp([[/\/traffic\//, refused]]))
    await m.snapshot(widget)
    const d = m.dashboard(widget)
    expect(d.funnel.find((f) => f.id === 'star')!.value).toBe(3)
    expect(d.funnel.find((f) => f.id === 'visit')!.value).toBeNull()
    const gh = d.runs.find((r) => r.source === 'github')!
    expect(gh.ok).toBe(true)
    expect(gh.error).toBe(`views, clones, referrers, paths: ${refused}`)
  })

  it('logs a failed run without losing earlier numbers, and stays due', async () => {
    const m = measure()
    await m.snapshot(widget)
    expect(m.due()).toEqual([])
    const later = new Measure(db, fakeHttp([[/./, 'offline']]), () => null, () => [widget], () => {}, () => new Date('2026-12-22T09:00:00Z'))
    await later.snapshot(widget)
    expect(later.dashboard(widget).funnel.find((f) => f.id === 'star')!.value).toBe(3)
    expect(later.dashboard(widget).runs.every((r) => !r.ok)).toBe(true)
    expect(later.due()).toEqual([widget])
  })

  it('runs one snapshot at a time per project', async () => {
    const http = fakeHttp()
    const m = measure(http)
    await Promise.all([m.snapshot(widget), m.snapshot(widget)])
    expect(http.calls.filter((c) => c === 'repos/acme/widget')).toHaveLength(1)
  })

  it('says null, not 0, for what a project does not measure', async () => {
    const pkgOnly: Project = { id: 'p', name: 'p', npm: ['widget-cli'], links: [], added: '2026-12-21' }
    const m = measure(fakeHttp(), [pkgOnly])
    await m.snapshot(pkgOnly)
    const d = m.dashboard(pkgOnly)
    expect(d.funnel.map((f) => f.value)).toEqual([null, null, 85, null, null])
  })
})

describe('GitHub source', () => {
  it('skips star dates for big repositories and keeps the total', async () => {
    const http = fakeHttp()
    const base = http.gh
    http.gh = async <T>(p: string, a?: string) => (p === 'repos/acme/widget' ? ({ ...(await base<object>(p)), stargazers_count: 5000 } as T) : base<T>(p, a))
    const r = await snapshotGithub('acme/widget', http, '2026-12-21')
    expect(r.samples.some((s) => s.metric === 'stars.new')).toBe(false)
    expect(r.samples).toContainEqual({ metric: 'stars.total', key: '', day: '2026-12-21', value: 5000 })
  })
})

describe('detect', () => {
  it('finds the repository and its published npm packages', async () => {
    const d = await detect('https://github.com/acme/widget', fakeHttp())
    expect(d).toEqual({
      github: 'acme/widget',
      name: 'widget',
      description: 'A small widget for big jobs',
      homepage: 'https://widget.example',
      releases: { latest: 'v1.1.0', kinds: ['AppImage', 'dmg'], files: 2 },
      npm: [{ name: 'widget-cli', path: 'cli/package.json', verified: true }]
    })
  })
  it('names what npm does not have, such as an app published only as installers', async () => {
    expect(await missingOnNpm(['widget-cli', 'missing-pkg'], fakeHttp())).toEqual(['missing-pkg'])
  })
  it('explains what it can read', async () => {
    await expect(detect('https://gitlab.com/a/b', fakeHttp())).rejects.toThrow(/GitHub for now/)
  })
})

describe('workspace', () => {
  it('saves projects as sources.yml and lists them back', () => {
    const ws = join(dir, 'ws')
    saveProject(ws, widget)
    saveProject(ws, { ...widget, id: 'another', name: 'Another' })
    expect(listProjects(ws).map((p) => p.id)).toEqual(['another', 'widget'])
    expect(readFileSync(join(ws, 'README.md'), 'utf8')).toContain('Beyond workspace')
  })
  it('removes a project folder and nothing else', async () => {
    const ws = join(dir, 'ws')
    saveProject(ws, widget)
    await measure().snapshot(widget)
    removeProject(ws, 'widget')
    expect(listProjects(ws)).toEqual([])
    expect(readFileSync(join(ws, 'metrics', 'widget.csv'), 'utf8')).toContain('views.count')
    expect(db.rows([{ source: 'github', target: 'acme/widget' }]).length).toBeGreaterThan(0)
    expect(() => removeProject(ws, '../ws')).toThrow(/No project/)
  })
})
