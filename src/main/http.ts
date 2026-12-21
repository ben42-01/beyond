import { execFile } from 'child_process'

/** How sources reach the network: the user's gh for GitHub, plain HTTPS for public APIs. Tests pass a fake. */
export interface Http {
  /** `gh api <path>`; rejects with a message a person can act on */
  gh<T>(path: string, accept?: string): Promise<T>
  /** GET a public JSON API; null on 404 */
  json<T>(url: string): Promise<T | null>
  /** GET a public page (the project's own website); its status and up to 1 MB of its HTML */
  page(url: string): Promise<{ status: number; html: string }>
}

/** Public endpoints, overridable so the e2e harness can serve fixtures. */
export const endpoints = {
  npmApi: process.env.BEYOND_NPM_API || 'https://api.npmjs.org',
  npmRegistry: process.env.BEYOND_NPM_REGISTRY || 'https://registry.npmjs.org'
}

/** e2e only: `BEYOND_SITE_REWRITE=<from>=><to>` serves a fixture website from the harness instead of the internet. */
function siteUrl(url: string): string {
  const [from, to] = (process.env.BEYOND_SITE_REWRITE ?? '').split('=>')
  return from && to && url.startsWith(from) ? to + url.slice(from.length) : url
}

/** What a failed gh call means, in the words the dashboard shows. */
export function ghError(stderr: string, path: string, code: number | string | null): string {
  if (code === 'ENOENT') return 'Beyond reads GitHub through the GitHub CLI, and gh is not installed. Install it, then run gh auth login.'
  if (/auth login|not logged|authentication/i.test(stderr)) return 'gh is not logged in. Run gh auth login, then take a snapshot again.'
  if (/push access|HTTP 403/i.test(stderr) && path.includes('/traffic/'))
    return 'GitHub shows traffic only to people who can push to the repository. Log gh in as an owner or collaborator.'
  if (/HTTP 404/.test(stderr)) return `GitHub has no ${path.split('?')[0]} (a private repository gh can't see, or a typo).`
  if (/rate limit/i.test(stderr)) return 'GitHub rate limit reached. Beyond will try again later.'
  return (stderr.trim().split('\n')[0] || `gh api ${path} failed`).slice(0, 300)
}

export const realHttp: Http = {
  gh<T>(path: string, accept?: string): Promise<T> {
    // argv, no shell: the path never passes through one
    const args = ['api', ...(accept ? ['-H', `Accept: ${accept}`] : []), path]
    return new Promise((resolve, reject) => {
      execFile('gh', args, { timeout: 60000, maxBuffer: 64 * 1024 * 1024 }, (err, stdout, stderr) => {
        if (err) return reject(new Error(ghError(stderr, path, (err as NodeJS.ErrnoException).code ?? null)))
        try {
          resolve(JSON.parse(stdout) as T)
        } catch {
          reject(new Error(`Unexpected answer from gh api ${path}`))
        }
      })
    })
  },
  async json<T>(url: string): Promise<T | null> {
    const res = await fetch(url, { headers: { 'User-Agent': 'sldev-beyond', Accept: 'application/json' }, signal: AbortSignal.timeout(30000) })
    if (res.status === 404) return null
    if (!res.ok) throw new Error(`${new URL(url).host} answered ${res.status}`)
    return (await res.json()) as T
  },
  async page(url: string): Promise<{ status: number; html: string }> {
    const res = await fetch(siteUrl(url), { headers: { 'User-Agent': 'sldev-beyond', Accept: 'text/html' }, redirect: 'follow', signal: AbortSignal.timeout(20000) })
    return { status: res.status, html: (await res.text()).slice(0, 1024 * 1024) }
  }
}
