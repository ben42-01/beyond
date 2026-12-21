import { execFile } from 'child_process'
import { existsSync, statSync } from 'fs'
import { isAbsolute } from 'path'
import { releaseSummary, type GhRelease, type GhRepo } from '@shared/github'
import { npmPackagePath, npmPointsAt } from '@shared/npm'
import { parseGithubRepo } from '@shared/repo'
import type { Detected } from '@shared/types'
import { endpoints, type Http } from './http'

/** The repository a local folder pushes to, from its `origin` remote. */
function originOf(dir: string): Promise<string | null> {
  return new Promise((resolve) => execFile('git', ['remote', 'get-url', 'origin'], { cwd: dir, timeout: 10000 }, (err, out) => resolve(err ? null : out.trim())))
}

/** package.json files near the top of the tree (a monorepo's packages, a CLI in `cli/`), not dependencies. */
export function manifestPaths(tree: { path: string; type: string }[]): string[] {
  return tree
    .filter((e) => e.type === 'blob' && /(^|\/)package\.json$/.test(e.path) && e.path.split('/').length <= 3)
    .map((e) => e.path)
    .filter((p) => !/(^|\/)(node_modules|test|tests|fixtures|examples?|e2e)\//.test(p))
    .sort((a, b) => a.split('/').length - b.split('/').length || a.localeCompare(b))
    .slice(0, 12)
}

/**
 * What Beyond can find from a repository URL or a local folder: the repository, its description and site, and the
 * npm packages it publishes (each checked against the registry: verified when the package points back at the repo).
 * Read-only.
 */
export async function detect(input: string, http: Http): Promise<Detected> {
  let source = input.trim()
  if (isAbsolute(source) && existsSync(source) && statSync(source).isDirectory()) {
    const origin = await originOf(source)
    if (!origin) throw new Error('That folder has no git remote called origin. Paste the repository URL instead.')
    source = origin
  }
  const repo = parseGithubRepo(source)
  if (!repo) throw new Error('Beyond reads projects from GitHub for now. Paste a github.com URL or owner/repo.')
  const info = await http.gh<GhRepo>(`repos/${repo}`)
  const full = info.full_name || repo
  const tree = await http
    .gh<{ tree: { path: string; type: string }[] }>(`repos/${full}/git/trees/${encodeURIComponent(info.default_branch)}?recursive=1`)
    .catch(() => ({ tree: [] }))
  const names = new Map<string, string>()
  for (const path of manifestPaths(tree.tree)) {
    try {
      const file = await http.gh<{ content: string }>(`repos/${full}/contents/${path}`)
      const pkg = JSON.parse(Buffer.from(file.content, 'base64').toString('utf8')) as { name?: string; private?: boolean }
      if (pkg.name && !pkg.private && !names.has(pkg.name)) names.set(pkg.name, path)
    } catch {
      // an unreadable or invalid manifest is just not a package
    }
  }
  const npm: Detected['npm'] = []
  for (const [name, path] of names) {
    const doc = await http.json<{ repository?: string | { url?: string } }>(`${endpoints.npmRegistry}${npmPackagePath(name)}`).catch(() => null)
    if (doc) npm.push({ name, path, verified: npmPointsAt(doc, full) })
  }
  const releases = releaseSummary(await http.gh<GhRelease[]>(`repos/${full}/releases?per_page=100&page=1`).catch(() => []))
  return { github: full, name: full.split('/')[1], description: info.description ?? '', homepage: info.homepage ?? '', releases, npm }
}

/** The names npm doesn't have: checked before a project is saved, so a typo or an app's name isn't measured as a package. */
export async function missingOnNpm(names: string[], http: Http): Promise<string[]> {
  const missing: string[] = []
  for (const name of names) if (!(await http.json(`${endpoints.npmRegistry}${npmPackagePath(name)}`))) missing.push(name)
  return missing
}
