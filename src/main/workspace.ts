import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'fs'
import { join } from 'path'
import { parseProjectFile, projectFileText } from '@shared/projectFile'
import type { Project } from '@shared/types'

const README = `# Beyond workspace

sldev Beyond keeps its plans here, as plain files you can read, edit and keep in git (a private repository is a good
home for this folder). Nothing here goes into your projects' own repositories unless you put it there.

- \`projects/<id>/sources.yml\`: what Beyond measures for each project
- \`metrics/<id>.csv\`: every number Beyond has measured, exported after each snapshot, including the traffic GitHub
  forgets after 14 days. The app's database is a cache of these; losing it never loses history.
`

/** Writes `file` whole or not at all. */
function writeAtomic(file: string, text: string): void {
  const tmp = `${file}.tmp`
  writeFileSync(tmp, text)
  renameSync(tmp, file)
}

export function initWorkspace(root: string): void {
  mkdirSync(join(root, 'projects'), { recursive: true })
  mkdirSync(join(root, 'metrics'), { recursive: true })
  if (!existsSync(join(root, 'README.md'))) writeFileSync(join(root, 'README.md'), README)
}

export function listProjects(root: string): Project[] {
  const dir = join(root, 'projects')
  if (!existsSync(dir)) return []
  return readdirSync(dir, { withFileTypes: true })
    .filter((d) => d.isDirectory() && existsSync(join(dir, d.name, 'sources.yml')))
    .flatMap((d) => {
      try {
        return [parseProjectFile(d.name, readFileSync(join(dir, d.name, 'sources.yml'), 'utf8'))]
      } catch (e) {
        // a hand-edited file with a YAML mistake shouldn't hide the other projects
        console.error(`projects/${d.name}/sources.yml`, e)
        return []
      }
    })
    .sort((a, b) => a.name.localeCompare(b.name))
}

export function saveProject(root: string, p: Project): void {
  initWorkspace(root)
  mkdirSync(join(root, 'projects', p.id), { recursive: true })
  writeAtomic(join(root, 'projects', p.id, 'sources.yml'), projectFileText(p))
}

/**
 * Removes a project's folder (its sources.yml, and later its brief and feedback). The measured history stays: the
 * database keys it by repository and package, and metrics/<id>.csv is left in place.
 */
export function removeProject(root: string, id: string): void {
  // only a project listProjects knows: an id is a folder name, never a path
  if (!listProjects(root).some((p) => p.id === id)) throw new Error(`No project ${id} in the workspace`)
  rmSync(join(root, 'projects', id), { recursive: true, force: true })
}

export function writeMetrics(root: string, id: string, csv: string): void {
  mkdirSync(join(root, 'metrics'), { recursive: true })
  writeAtomic(join(root, 'metrics', `${id}.csv`), csv)
}
