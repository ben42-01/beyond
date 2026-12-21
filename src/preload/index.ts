import { contextBridge, ipcRenderer } from 'electron'
import { themeFromArgv } from '@shared/theme'
import type { BeyondApi } from './api'

const api: BeyondApi = {
  initialTheme: themeFromArgv(process.argv),
  settings: { get: () => ipcRenderer.invoke('settings:get'), setTheme: (pref) => ipcRenderer.invoke('settings:setTheme', pref) },
  onTheme: (cb) => {
    const listener = (_e: unknown, t: 'dark' | 'light'): void => cb(t)
    ipcRenderer.on('theme:changed', listener)
    return () => ipcRenderer.removeListener('theme:changed', listener)
  },
  workspace: {
    suggested: () => ipcRenderer.invoke('workspace:suggested'),
    choose: () => ipcRenderer.invoke('workspace:choose'),
    use: (dir) => ipcRenderer.invoke('workspace:use', dir)
  },
  projects: {
    list: () => ipcRenderer.invoke('projects:list'),
    pickFolder: () => ipcRenderer.invoke('projects:pickFolder'),
    detect: (input) => ipcRenderer.invoke('projects:detect', input),
    add: (p) => ipcRenderer.invoke('projects:add', p),
    remove: (id) => ipcRenderer.invoke('projects:remove', id),
    addLink: (id, url) => ipcRenderer.invoke('projects:addLink', id, url),
    removeLink: (id, url) => ipcRenderer.invoke('projects:removeLink', id, url)
  },
  dashboard: (id) => ipcRenderer.invoke('dashboard:get', id),
  snapshot: (id) => ipcRenderer.invoke('snapshot:run', id),
  openExternal: (url) => ipcRenderer.invoke('shell:open', url),
  onChanged: (cb) => {
    const listener = (_e: unknown, id: string): void => cb(id)
    ipcRenderer.on('data:changed', listener)
    return () => ipcRenderer.removeListener('data:changed', listener)
  }
}

contextBridge.exposeInMainWorld('api', api)
