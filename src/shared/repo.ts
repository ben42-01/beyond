/**
 * `owner/repo` from what an owner pastes: a GitHub URL (https, ssh, .git, a deep link into the repo) or `owner/repo`.
 * null for anything else, so the form can say so instead of guessing.
 */
export function parseGithubRepo(input: string): string | null {
  const s = input.trim()
  const m =
    /^(?:https?:\/\/)?(?:www\.)?github\.com[/:]([\w.-]+)\/([\w.-]+?)(?:\.git)?(?:[/?#].*)?$/i.exec(s) ??
    /^git@github\.com:([\w.-]+)\/([\w.-]+?)(?:\.git)?$/i.exec(s) ??
    /^(?:git\+)?(?:ssh:\/\/git@|https?:\/\/)github\.com\/([\w.-]+)\/([\w.-]+?)(?:\.git)?$/i.exec(s) ??
    /^([\w.-]+)\/([\w.-]+)$/.exec(s)
  if (!m) return null
  const [owner, repo] = [m[1], m[2]]
  if (owner === '.' || owner === '..' || repo === '.' || repo === '..') return null
  return `${owner}/${repo}`
}

/** A project id that is safe as a folder name and unique among `taken`. */
export function projectId(name: string, taken: string[]): string {
  const base =
    name
      .toLowerCase()
      .replace(/[^a-z0-9._-]+/g, '-')
      .replace(/^[-.]+|[-.]+$/g, '')
      .slice(0, 60) || 'project'
  let id = base
  for (let i = 2; taken.includes(id); i++) id = `${base}-${i}`
  return id
}
