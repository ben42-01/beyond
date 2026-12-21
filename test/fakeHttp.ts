import { readFileSync } from 'fs'
import { join } from 'path'
import type { Http } from '../src/main/http'

const fixture = (f: string): unknown => JSON.parse(readFileSync(join(__dirname, 'fixtures', f), 'utf8'))

/** gh paths and URLs Beyond asks for, answered from recorded-shape fixtures; anything else fails loudly. */
const routes: [RegExp, string][] = [
  [/^repos\/acme\/widget$/, 'github/repo.json'],
  [/^repos\/acme\/widget\/traffic\/views$/, 'github/views.json'],
  [/^repos\/acme\/widget\/traffic\/clones$/, 'github/clones.json'],
  [/^repos\/acme\/widget\/traffic\/popular\/referrers$/, 'github/referrers.json'],
  [/^repos\/acme\/widget\/traffic\/popular\/paths$/, 'github/paths.json'],
  [/^repos\/acme\/widget\/stargazers\?per_page=100&page=1$/, 'github/stargazers.json'],
  [/^repos\/acme\/widget\/releases\?per_page=100&page=1$/, 'github/releases.json'],
  [/^search\/issues\?q=repo%3Aacme%2Fwidget%20-author%3Aacme&per_page=1$/, 'github/search-others.json'],
  [/^repos\/acme\/widget\/git\/trees\/main\?recursive=1$/, 'github/tree.json'],
  [/^repos\/acme\/widget\/contents\/package\.json$/, 'github/contents-package.json'],
  [/^repos\/acme\/widget\/contents\/cli\/package\.json$/, 'github/contents-cli-package.json'],
  [/^repos\/acme\/widget\/readme$/, 'github/readme.json'],
  [/^https:\/\/api\.npmjs\.org\/downloads\/range\/[\d-]+:2026-12-21\/widget-cli$/, 'npm/range-year.json'],
  [/^https:\/\/registry\.npmjs\.org\/widget-cli$/, 'npm/registry-widget-cli.json']
]

export interface FakeHttp extends Http {
  calls: string[]
}

/** `fail` maps a path pattern to the error gh would give, to test partial failures. */
export function fakeHttp(fail: [RegExp, string][] = []): FakeHttp {
  const calls: string[] = []
  const answer = (path: string): unknown => {
    calls.push(path)
    const f = fail.find(([re]) => re.test(path))
    if (f) throw new Error(f[1])
    const r = routes.find(([re]) => re.test(path))
    if (!r) throw new Error(`no fixture for ${path}`)
    return fixture(r[1])
  }
  return {
    calls,
    gh: async <T>(path: string) => answer(path) as T,
    page: async (url: string) => {
      calls.push(url)
      const f = fail.find(([re]) => re.test(url))
      if (f) throw new Error(f[1])
      return { status: 200, html: readFileSync(join(__dirname, 'fixtures', 'site', 'index.html'), 'utf8') }
    },
    json: async <T>(url: string) => {
      if (url.includes('/missing-pkg')) {
        calls.push(url)
        return null
      }
      return answer(url) as T
    }
  }
}
