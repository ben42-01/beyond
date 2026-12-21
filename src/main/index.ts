import { app, BrowserWindow, dialog, ipcMain, nativeTheme, shell } from 'electron'
import { existsSync } from 'fs'
import { homedir } from 'os'
import { isAbsolute, join } from 'path'
import { dayOf } from '@shared/days'
import { classifyLink } from '@shared/presence'
import { parseGithubRepo, projectId } from '@shared/repo'
import { resolveTheme, THEME_ARG, WINDOW_COLORS, type ResolvedTheme, type ThemePref } from '@shared/theme'
import { DEFAULT_SETTINGS, type NewProject, type Project, type Settings } from '@shared/types'
import { MetricsDb } from './db'
import { detect, missingOnNpm } from './detect'
import { realHttp } from './http'
import { Measure } from './measure'
import { JsonStore } from './store'
import { initWorkspace, listProjects, removeProject, saveProject } from './workspace'

const isMac = process.platform === 'darwin'
let win: BrowserWindow | null = null
let settings: JsonStore<Settings>
let db: MetricsDb
let measure: Measure

const workspace = (): string | null => settings.get().workspace
const projects = (): Project[] => {
  const ws = workspace()
  return ws ? listProjects(ws) : []
}
const project = (id: string): Project => {
  const p = projects().find((x) => x.id === id)
  if (!p) throw new Error(`No project ${id} in the workspace`)
  return p
}

const theme = (): ResolvedTheme => resolveTheme(settings.get().theme, nativeTheme.shouldUseDarkColors)

/** The native parts of the window (background, title-bar buttons) in the theme, and the page told. */
function applyTheme(): void {
  // native dialogs follow the setting too
  nativeTheme.themeSource = settings.get().theme
  if (!win) return
  const c = WINDOW_COLORS[theme()]
  win.setBackgroundColor(c.background)
  if (!isMac) win.setTitleBarOverlay({ color: c.background, symbolColor: c.symbol, height: 36 })
  win.webContents.send('theme:changed', theme())
}

function createWindow(): void {
  const t = theme()
  const c = WINDOW_COLORS[t]
  win = new BrowserWindow({
    width: 1280,
    height: 860,
    minWidth: 760,
    minHeight: 480,
    show: false,
    backgroundColor: c.background,
    title: 'sldev Beyond',
    // macOS and Windows take the icon from the app bundle
    ...(process.platform === 'linux' ? { icon: app.isPackaged ? join(process.resourcesPath, 'icon.png') : join(__dirname, '../../build/icons/512x512.png') } : {}),
    titleBarStyle: 'hidden',
    ...(isMac ? { trafficLightPosition: { x: 12, y: 12 } } : { titleBarOverlay: { color: c.background, symbolColor: c.symbol, height: 36 } }),
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      // read by the preload, so the page paints in the right theme before settings load
      additionalArguments: [THEME_ARG + t],
      sandbox: true,
      contextIsolation: true
    }
  })
  win.once('ready-to-show', () => win?.show())
  // links open in the browser, never inside the app
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https:\/\//.test(url)) void shell.openExternal(url)
    return { action: 'deny' }
  })
  win.webContents.on('will-navigate', (e) => e.preventDefault())
  if (process.env.ELECTRON_RENDERER_URL) void win.loadURL(process.env.ELECTRON_RENDERER_URL)
  else void win.loadFile(join(__dirname, '../renderer/index.html'))
  win.on('closed', () => (win = null))
}

function handlers(): void {
  ipcMain.handle('settings:get', () => settings.get())
  ipcMain.handle('settings:setTheme', (_e, pref: ThemePref) => {
    if (!['system', 'dark', 'light'].includes(pref)) throw new Error(`Unknown theme ${pref}`)
    settings.set({ theme: pref })
    applyTheme()
    return settings.get()
  })
  ipcMain.handle('workspace:suggested', () => join(homedir(), 'beyond-workspace'))
  ipcMain.handle('workspace:choose', async () => {
    const r = await dialog.showOpenDialog(win!, { title: 'Choose the Beyond workspace folder', properties: ['openDirectory', 'createDirectory'] })
    return r.canceled ? null : (r.filePaths[0] ?? null)
  })
  ipcMain.handle('workspace:use', (_e, dir: string) => {
    if (typeof dir !== 'string' || !isAbsolute(dir)) throw new Error('The workspace must be an absolute folder path')
    initWorkspace(dir)
    settings.set({ workspace: dir })
    settings.flush()
    measure.start(500)
    return settings.get()
  })
  ipcMain.handle('projects:list', () => projects())
  ipcMain.handle('projects:pickFolder', async () => {
    const r = await dialog.showOpenDialog(win!, { title: 'Pick the project folder', properties: ['openDirectory'] })
    return r.canceled ? null : (r.filePaths[0] ?? null)
  })
  ipcMain.handle('projects:detect', (_e, input: string) => detect(String(input), realHttp))
  ipcMain.handle('projects:add', async (_e, input: NewProject) => {
    const ws = workspace()
    if (!ws) throw new Error('Choose a workspace folder first')
    const github = input.github ? parseGithubRepo(input.github) : null
    if (input.github && !github) throw new Error(`${input.github} isn't a GitHub repository`)
    const npm = [...new Set((input.npm ?? []).map((n) => String(n).trim()).filter(Boolean))]
    if (!github && !npm.length) throw new Error('A project needs a repository or a package to measure')
    const missing = await missingOnNpm(npm, realHttp)
    if (missing.length)
      throw new Error(
        `npm has no package called ${missing.join(', ')}. Only add packages published on npmjs.com: an app's downloads from GitHub Releases are already counted with the repository.`
      )
    const name = String(input.name ?? '').trim() || github?.split('/')[1] || npm[0]
    const p: Project = {
      id: projectId(name, projects().map((x) => x.id)),
      name,
      description: input.description?.trim() || undefined,
      github: github ?? undefined,
      npm,
      site: input.site?.trim() || undefined,
      links: [],
      added: dayOf(new Date())
    }
    saveProject(ws, p)
    // the first snapshot right away: it is what keeps the 14 days of traffic GitHub would drop
    void measure.snapshot(p).catch((e) => console.error('snapshot', p.id, e))
    return p
  })
  ipcMain.handle('projects:addLink', (_e, id: string, url: string) => {
    const ws = workspace()
    const p = project(id)
    const place = classifyLink(String(url))
    if (!ws || !place) throw new Error('That is not a web address. Paste the full link, starting with https://')
    if (!p.links.includes(place.url)) saveProject(ws, { ...p, links: [...p.links, place.url] })
    win?.webContents.send('data:changed', id)
  })
  ipcMain.handle('projects:removeLink', (_e, id: string, url: string) => {
    const ws = workspace()
    const p = project(id)
    if (ws) saveProject(ws, { ...p, links: p.links.filter((l) => l !== url) })
    win?.webContents.send('data:changed', id)
  })
  ipcMain.handle('projects:remove', (_e, id: string) => {
    const ws = workspace()
    if (!ws) throw new Error('No workspace')
    removeProject(ws, String(id))
  })
  ipcMain.handle('dashboard:get', (_e, id: string) => {
    const p = project(id)
    return { ...measure.dashboard(p), running: measure.isRunning(id) }
  })
  ipcMain.handle('snapshot:run', (_e, id: string) => measure.snapshot(project(id)))
  ipcMain.handle('shell:open', (_e, url: string) => {
    if (typeof url === 'string' && /^https:\/\//.test(url)) return shell.openExternal(url)
  })
}

app.whenReady().then(() => {
  settings = new JsonStore<Settings>(app.getPath('userData'), 'settings', DEFAULT_SETTINGS)
  const ws = workspace()
  // a workspace folder that was moved or deleted: ask again rather than recreate it somewhere surprising
  if (ws && !existsSync(ws)) settings.set({ workspace: null })
  db = new MetricsDb(join(app.getPath('userData'), 'beyond.db'))
  measure = new Measure(db, realHttp, workspace, projects, (id) => win?.webContents.send('data:changed', id))
  nativeTheme.themeSource = settings.get().theme
  nativeTheme.on('updated', () => settings.get().theme === 'system' && applyTheme())
  handlers()
  createWindow()
  if (workspace()) measure.start()
  app.on('activate', () => BrowserWindow.getAllWindows().length === 0 && createWindow())
})

app.on('window-all-closed', () => {
  if (!isMac) app.quit()
})

app.on('before-quit', () => {
  measure?.stop()
  settings?.flush()
  db?.close()
})
