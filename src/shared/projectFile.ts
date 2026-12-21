import { parse, stringify } from 'yaml'
import { parseGithubRepo } from './repo'
import type { Project } from './types'

const HEADER = `# sldev Beyond: what to measure for this project. Edit it freely; Beyond reads it again on start.
# github: owner/repo · npm: package names · site: the project's website · links: other places it is
`

/** `projects/<id>/sources.yml` → Project. Unknown fields are ignored; a bad repository is dropped, not guessed. */
export function parseProjectFile(id: string, text: string): Project {
  const y = (parse(text) ?? {}) as Record<string, unknown>
  const str = (v: unknown): string | undefined => (typeof v === 'string' && v.trim() ? v.trim() : undefined)
  const npm = Array.isArray(y.npm) ? y.npm.filter((n): n is string => typeof n === 'string' && !!n.trim()).map((n) => n.trim()) : str(y.npm) ? [str(y.npm)!] : []
  const github = str(y.github) ? (parseGithubRepo(str(y.github)!) ?? undefined) : undefined
  // yaml reads an unquoted date as a string with the default schema, but be safe about Date objects
  const added = y.added instanceof Date ? y.added.toISOString().slice(0, 10) : (str(y.added) ?? '')
  const links = Array.isArray(y.links) ? y.links.filter((l): l is string => typeof l === 'string' && /^https?:\/\//.test(l.trim())).map((l) => l.trim()) : []
  return { id, name: str(y.name) ?? id, description: str(y.description), github, npm, site: str(y.site), links, added }
}

export function projectFileText(p: Project): string {
  const body: Record<string, unknown> = { name: p.name }
  if (p.description) body.description = p.description
  if (p.github) body.github = p.github
  body.npm = p.npm
  if (p.site) body.site = p.site
  if (p.links.length) body.links = p.links
  body.added = p.added
  return HEADER + stringify(body)
}
