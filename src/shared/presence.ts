import type { Project } from './types'

/** What kind of place a link is: where people find, follow or install a project. */
export type PlaceKind = 'code' | 'package' | 'download' | 'store' | 'website' | 'social' | 'video' | 'community' | 'listing' | 'other'

export interface Place {
  kind: PlaceKind
  /** the service, as people call it: "npm", "Bluesky", "awesome list" */
  label: string
  url: string
  /** found by Beyond (from the repository and its packages) rather than added by the owner */
  auto: boolean
}

/** Hosts Beyond recognises, most specific first. Anything else is still kept, as "Link". */
const HOSTS: [RegExp, PlaceKind, string][] = [
  [/^github\.com\/[^/]+\/awesome[^/]*/i, 'listing', 'awesome list'],
  [/^github\.com\/sponsors\//i, 'other', 'GitHub Sponsors'],
  [/^github\.com\/[^/]+\/[^/]+\/releases/i, 'download', 'GitHub Releases'],
  [/^github\.com\//i, 'code', 'GitHub'],
  [/^gitlab\.com\//i, 'code', 'GitLab'],
  [/^(www\.)?npmjs\.com\/package\//i, 'package', 'npm'],
  [/^pypi\.org\/project\//i, 'package', 'PyPI'],
  [/^crates\.io\/crates\//i, 'package', 'crates.io'],
  [/^rubygems\.org\/gems\//i, 'package', 'RubyGems'],
  [/^(www\.)?nuget\.org\/packages\//i, 'package', 'NuGet'],
  [/^formulae\.brew\.sh\//i, 'package', 'Homebrew'],
  [/^hub\.docker\.com\//i, 'package', 'Docker Hub'],
  [/^marketplace\.visualstudio\.com\//i, 'store', 'VS Code Marketplace'],
  [/^open-vsx\.org\//i, 'store', 'Open VSX'],
  [/^apps\.apple\.com\//i, 'store', 'App Store'],
  [/^play\.google\.com\//i, 'store', 'Google Play'],
  [/^flathub\.org\//i, 'store', 'Flathub'],
  [/^snapcraft\.io\//i, 'store', 'Snap Store'],
  [/^(www\.)?microsoft\.com\/.*store/i, 'store', 'Microsoft Store'],
  [/^[^/]*\.itch\.io/i, 'store', 'itch.io'],
  [/^store\.steampowered\.com\//i, 'store', 'Steam'],
  [/^(www\.)?(x|twitter)\.com\//i, 'social', 'X'],
  [/^bsky\.app\//i, 'social', 'Bluesky'],
  [/^(www\.)?linkedin\.com\//i, 'social', 'LinkedIn'],
  [/^(www\.)?threads\.net\//i, 'social', 'Threads'],
  [/^(www\.)?(youtube\.com|youtu\.be)\//i, 'video', 'YouTube'],
  [/^(www\.)?tiktok\.com\//i, 'video', 'TikTok'],
  [/^(www\.|old\.)?reddit\.com\//i, 'community', 'Reddit'],
  [/^news\.ycombinator\.com\//i, 'community', 'Hacker News'],
  [/^lobste\.rs\//i, 'community', 'Lobsters'],
  [/^dev\.to\//i, 'community', 'dev.to'],
  [/^(www\.)?discord\.(gg|com)\//i, 'community', 'Discord'],
  [/^(www\.)?producthunt\.com\//i, 'listing', 'Product Hunt'],
  [/^(www\.)?alternativeto\.net\//i, 'listing', 'AlternativeTo'],
  [/^(www\.)?medium\.com\//i, 'community', 'Medium'],
  [/^[^/]*\.substack\.com/i, 'community', 'Substack']
]

/** A Mastodon profile on any server: `https://<server>/@name`. */
const MASTODON = /^[^/]+\/@[\w.]+\/?$/

/** What a link is, from its address. A plain `https://` URL is required; anything else is refused. */
export function classifyLink(input: string): Place | null {
  let url: URL
  try {
    url = new URL(input.trim())
  } catch {
    return null
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null
  const hostPath = `${url.host}${url.pathname}`
  const hit = HOSTS.find(([re]) => re.test(hostPath))
  if (hit) return { kind: hit[1], label: hit[2], url: url.href, auto: false }
  if (MASTODON.test(hostPath)) return { kind: 'social', label: 'Mastodon', url: url.href, auto: false }
  return { kind: 'other', label: 'Link', url: url.href, auto: false }
}

/** Every place the project is: what Beyond knows from the project itself, then the owner's links. */
export function placesOf(p: Project, hasReleases: boolean): Place[] {
  const auto: Place[] = [
    ...(p.github ? [{ kind: 'code' as const, label: 'GitHub', url: `https://github.com/${p.github}`, auto: true }] : []),
    ...(p.github && hasReleases ? [{ kind: 'download' as const, label: 'GitHub Releases', url: `https://github.com/${p.github}/releases`, auto: true }] : []),
    ...p.npm.map((n) => ({ kind: 'package' as const, label: 'npm', url: `https://www.npmjs.com/package/${n}`, auto: true })),
    ...(p.site ? [{ kind: 'website' as const, label: 'Website', url: p.site, auto: true }] : [])
  ]
  const known = new Set(auto.map((a) => a.url.replace(/\/$/, '')))
  const owned = (p.links ?? []).flatMap((l) => {
    const c = classifyLink(l)
    return c && !known.has(c.url.replace(/\/$/, '')) ? [c] : []
  })
  return [...auto, ...owned]
}

/** What a README shows a visitor: a picture of the project (image, GIF, video) and how to install it. */
export function readmeFacts(md: string): { image: boolean; install: boolean } {
  const image =
    /!\[[^\]]*\]\([^)]+\)/.test(md) || /<img\s[^>]*src=/i.test(md) || /<video\s/i.test(md) || /\.(gif|mp4|webm)\b/i.test(md) || /user-attachments\/assets\//.test(md)
  const install = /^#{1,4}\s.*\b(install(ation|ing)?|get(ting)? started|downloads?|quick ?start|setup)\b/im.test(md) || /\b(npm i(nstall)?|pip install|cargo install|brew install|go install|docker run)\b/.test(md)
  return { image, install }
}

/** Analytics tools a site's own HTML loads; empty when none Beyond recognises. */
const ANALYTICS: [RegExp, string][] = [
  [/plausible\.io\/js|data-domain=.*plausible/i, 'Plausible'],
  [/umami|data-website-id=/i, 'Umami'],
  [/goatcounter/i, 'GoatCounter'],
  [/\/_vercel\/insights|@vercel\/analytics|va\.vercel-scripts\.com/i, 'Vercel Analytics'],
  [/cloudflareinsights\.com/i, 'Cloudflare Web Analytics'],
  [/simpleanalytics/i, 'Simple Analytics'],
  [/usefathom\.com|cdn\.usefathom/i, 'Fathom'],
  [/googletagmanager\.com|google-analytics\.com/i, 'Google Analytics'],
  [/posthog/i, 'PostHog']
]

export function analyticsIn(html: string): string[] {
  return ANALYTICS.filter(([re]) => re.test(html)).map(([, name]) => name)
}

export type CheckState = 'ok' | 'todo' | 'info'

export interface Check {
  id: string
  label: string
  state: CheckState
  /** why it matters or what Beyond saw, in one line */
  detail: string
}

/** The latest value of each fact, as the dashboard reads them from the samples. Missing: never measured. */
export interface Facts {
  description?: number
  homepage?: number
  topics?: number
  license?: number
  readmeImage?: number
  readmeInstall?: number
  releases?: number
  /** per npm package: its number of keywords */
  npmKeywords: Record<string, number>
  siteUp?: number
  siteAnalytics: string[]
}

/** The basics a visitor or a search notices first, each with what to do about it. Only what was measured. */
export function checklist(p: Project, f: Facts): Check[] {
  const out: Check[] = []
  const add = (id: string, measured: number | undefined, ok: boolean, label: string, good: string, todo: string): void => {
    if (measured === undefined) return
    out.push({ id, label, state: ok ? 'ok' : 'todo', detail: ok ? good : todo })
  }
  if (p.github) {
    add('description', f.description, !!f.description, 'Repository description', 'Says what it is in one line.', 'Add one line on the repository page: it shows in search results and link previews.')
    add('topics', f.topics, (f.topics ?? 0) >= 3, 'Repository topics', `${f.topics} topics help GitHub search and topic pages find it.`, `${f.topics ? `Only ${f.topics}` : 'No'} topics: add a few words people search for.`)
    add('license', f.license, !!f.license, 'License', 'People can see they may use it.', 'No license: many people and companies won\'t use code without one.')
    add('homepage', f.homepage, !!f.homepage, 'Website on the repository', 'The repository links to the website.', 'Set the website in the repository details so visitors find it.')
    add('readme-image', f.readmeImage, !!f.readmeImage, 'README shows the project', 'Has a screenshot, GIF or video.', 'No screenshot, GIF or video: a picture is the fastest way to show what it does.')
    add('readme-install', f.readmeInstall, !!f.readmeInstall, 'README says how to install', 'Visitors can try it right away.', 'No install or getting-started section found.')
    add('releases', f.releases, (f.releases ?? 0) > 0 || p.npm.length > 0, 'Something to install', f.releases ? `${f.releases} release${f.releases === 1 ? '' : 's'} on GitHub.` : 'Published on npm.', 'No release or package yet: people need a version to download.')
  }
  for (const [name, n] of Object.entries(f.npmKeywords))
    out.push({
      id: `npm-keywords-${name}`,
      label: `npm keywords for ${name}`,
      state: n >= 3 ? 'ok' : 'todo',
      detail: n >= 3 ? `${n} keywords help npm search find it.` : `${n ? `Only ${n}` : 'No'} keywords in package.json: npm search uses them.`
    })
  if (p.site) {
    add('site-up', f.siteUp, !!f.siteUp, 'Website answers', 'It loaded when Beyond checked.', 'It did not load when Beyond checked.')
    if (f.siteUp)
      out.push({
        id: 'site-analytics',
        label: 'Website visits',
        state: 'info',
        detail: f.siteAnalytics.length
          ? `Uses ${f.siteAnalytics.join(', ')}. Beyond can read it in a later version.`
          : 'No analytics tool found, so visits aren\'t measured. That can be a deliberate choice.'
      })
  }
  return out
}
