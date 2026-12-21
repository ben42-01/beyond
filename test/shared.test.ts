import { describe, expect, it } from 'vitest'
import { addDays, daysBetween } from '@shared/days'
import { installerKind, releaseSamples, releaseSummary, starSamples, trafficSamples } from '@shared/github'
import { analyticsIn, checklist, classifyLink, placesOf, readmeFacts } from '@shared/presence'
import { resolveTheme, themeFromArgv } from '@shared/theme'
import { npmPointsAt, npmRange, npmRangePath } from '@shared/npm'
import { parseProjectFile, projectFileText } from '@shared/projectFile'
import { parseGithubRepo, projectId } from '@shared/repo'
import { manifestPaths } from '../src/main/detect'

describe('parseGithubRepo', () => {
  it.each([
    ['https://github.com/ben42-01/sldev-io', 'ben42-01/sldev-io'],
    ['github.com/ben42-01/sldev-io.git', 'ben42-01/sldev-io'],
    ['https://github.com/ben42-01/sldev-io/tree/master/cli', 'ben42-01/sldev-io'],
    ['git@github.com:ben42-01/sldev-io.git', 'ben42-01/sldev-io'],
    ['git+https://github.com/acme/widget.js.git', 'acme/widget.js'],
    ['  acme/widget  ', 'acme/widget']
  ])('%s', (input, repo) => expect(parseGithubRepo(input)).toBe(repo))

  it.each(['', 'widget', 'https://gitlab.com/a/b', '../etc', 'a/b/c'])('refuses %j', (input) => expect(parseGithubRepo(input)).toBeNull())
})

describe('projectId', () => {
  it('makes a folder-safe, unique id', () => {
    expect(projectId('sldev CLI!', [])).toBe('sldev-cli')
    expect(projectId('widget', ['widget', 'widget-2'])).toBe('widget-3')
    expect(projectId('../..', [])).toBe('project')
  })
})

describe('days', () => {
  it('walks across months in UTC', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(daysBetween('2026-02-27', '2026-03-01')).toEqual(['2026-02-27', '2026-02-28', '2026-03-01'])
    expect(daysBetween('2026-03-02', '2026-03-01')).toEqual([])
  })
})

describe('github parsers', () => {
  it('keeps daily traffic and the 14-day totals apart', () => {
    const s = trafficSamples('views', { count: 9, uniques: 3, views: [{ timestamp: '2026-12-20T00:00:00Z', count: 9, uniques: 3 }] }, '2026-12-21')
    expect(s).toContainEqual({ metric: 'views.count', key: '', day: '2026-12-20', value: 9 })
    expect(s).toContainEqual({ metric: 'views.uniques14d', key: '', day: '2026-12-21', value: 3 })
  })
  it('counts stars per day', () => {
    expect(starSamples([{ starred_at: '2026-12-10T08:00:00Z' }, { starred_at: '2026-12-10T23:59:00Z' }, { starred_at: '2026-12-11T00:00:01Z' }])).toEqual([
      { metric: 'stars.new', key: '', day: '2026-12-10', value: 2 },
      { metric: 'stars.new', key: '', day: '2026-12-11', value: 1 }
    ])
  })
  it('keys asset downloads by tag and skips drafts', () => {
    const s = releaseSamples(
      [
        { tag_name: 'v1', assets: [{ name: 'a.dmg', download_count: 3 }] },
        { tag_name: 'v2', draft: true, assets: [{ name: 'b', download_count: 0 }] }
      ],
      '2026-12-21'
    )
    expect(s).toEqual([{ metric: 'asset.downloads', key: 'v1/a.dmg', day: '2026-12-21', value: 3 }])
  })
})

describe('npm', () => {
  it('asks for a year the first time, then a month back from the last good day', () => {
    expect(npmRange('2026-12-21', null)).toEqual({ start: '2025-12-21', end: '2026-12-21' })
    expect(npmRange('2026-12-21', '2026-12-20')).toEqual({ start: '2026-12-13', end: '2026-12-21' })
    expect(npmRange('2026-12-21', '2026-06-01')).toEqual({ start: '2026-11-21', end: '2026-12-21' })
  })
  it('escapes scoped names', () => expect(npmRangePath('@acme/widget', { start: '2026-01-01', end: '2026-01-02' })).toBe('/downloads/range/2026-01-01:2026-01-02/@acme%2Fwidget'))
  it('checks that a package points back at the repository', () => {
    expect(npmPointsAt({ repository: { url: 'git+https://github.com/ben42-01/sldev-io.git' } }, 'ben42-01/sldev-io')).toBe(true)
    expect(npmPointsAt({ repository: 'github:acme/widget' }, 'acme/widget')).toBe(true)
    expect(npmPointsAt({ repository: 'acme/widget' }, 'acme/widget')).toBe(true)
    expect(npmPointsAt({ repository: { url: 'https://github.com/acme/widget-extra' } }, 'acme/widget')).toBe(false)
    expect(npmPointsAt({ repository: { url: 'https://github.com/acmeXwidget' } }, 'acme.widget')).toBe(false)
    expect(npmPointsAt({}, 'acme/widget')).toBe(false)
  })
})

describe('sources.yml', () => {
  it('round-trips a project', () => {
    const p = { id: 'widget', name: 'Widget', description: 'Small: but "good"', github: 'acme/widget', npm: ['widget-cli', '@acme/w'], site: 'https://w.example', links: ['https://bsky.app/profile/w.example'], added: '2026-12-21' }
    const text = projectFileText(p)
    expect(text.startsWith('# sldev Beyond')).toBe(true)
    expect(parseProjectFile('widget', text)).toEqual(p)
  })
  it('accepts a hand-written file and drops what it cannot trust', () => {
    expect(parseProjectFile('x', 'github: https://github.com/acme/widget\nnpm: widget-cli\nadded: 2026-12-21\n')).toEqual({
      id: 'x',
      name: 'x',
      description: undefined,
      github: 'acme/widget',
      npm: ['widget-cli'],
      site: undefined,
      links: [],
      added: '2026-12-21'
    })
    expect(parseProjectFile('x', 'github: not a repo\n').github).toBeUndefined()
    expect(parseProjectFile('x', '').npm).toEqual([])
  })
})

describe('manifestPaths', () => {
  it('finds package.json near the top, not in dependencies or examples', () => {
    const tree = ['package.json', 'cli/package.json', 'packages/core/package.json', 'node_modules/x/package.json', 'examples/demo/package.json', 'a/b/c/package.json'].map((path) => ({ path, type: 'blob' }))
    expect(manifestPaths(tree)).toEqual(['package.json', 'cli/package.json', 'packages/core/package.json'])
  })
})

describe('releases', () => {
  it('tells installers from update metadata', () => {
    expect(['sldev-io-1.2.0.AppImage', 'sldev-io_1.2.0_amd64.deb', 'x-setup.exe', 'x.dmg', 'latest-linux.yml', 'x.exe.blockmap', 'x.tar.gz'].map(installerKind)).toEqual([
      'AppImage',
      'deb',
      'Windows installer',
      'dmg',
      null,
      null,
      'archive'
    ])
  })
  it('summarises what a repository ships', () => {
    expect(releaseSummary([])).toBeNull()
    expect(
      releaseSummary([
        { tag_name: 'v2-draft', draft: true, assets: [] },
        { tag_name: 'v1.2.0', assets: [{ name: 'a.AppImage', download_count: 1 }, { name: 'latest.yml', download_count: 9 }] },
        { tag_name: 'v1.1.0', assets: [{ name: 'a.dmg', download_count: 1 }] }
      ])
    ).toEqual({ latest: 'v1.2.0', kinds: ['AppImage', 'dmg'], files: 2 })
  })
})

describe('theme', () => {
  it('is dark unless asked otherwise', () => {
    expect(resolveTheme(undefined, false)).toBe('dark')
    expect(resolveTheme('light', true)).toBe('light')
    expect(resolveTheme('system', false)).toBe('light')
    expect(resolveTheme('system', true)).toBe('dark')
    expect(themeFromArgv(['electron', '--beyond-theme=light'])).toBe('light')
    expect(themeFromArgv([])).toBe('dark')
  })
})

describe('presence', () => {
  it.each([
    ['https://bsky.app/profile/sldev.io', 'social', 'Bluesky'],
    ['https://x.com/sldev', 'social', 'X'],
    ['https://mastodon.social/@sldev', 'social', 'Mastodon'],
    ['https://fosstodon.org/@someone/', 'social', 'Mastodon'],
    ['https://www.youtube.com/@sldev', 'video', 'YouTube'],
    ['https://github.com/sindresorhus/awesome-electron', 'listing', 'awesome list'],
    ['https://github.com/acme/widget', 'code', 'GitHub'],
    ['https://marketplace.visualstudio.com/items?itemName=a.b', 'store', 'VS Code Marketplace'],
    ['https://www.producthunt.com/posts/widget', 'listing', 'Product Hunt'],
    ['https://news.ycombinator.com/item?id=1', 'community', 'Hacker News'],
    ['https://example.org/blog/widget', 'other', 'Link']
  ])('%s is %s (%s)', (url, kind, label) => expect(classifyLink(url)).toMatchObject({ kind, label }))

  it('refuses what is not a web address', () => {
    expect(classifyLink('bsky.app/profile/x')).toBeNull()
    expect(classifyLink('javascript:alert(1)')).toBeNull()
    expect(classifyLink('file:///etc/passwd')).toBeNull()
  })

  it('lists found places first and skips links that repeat them', () => {
    const p = { id: 'w', name: 'w', github: 'acme/widget', npm: ['widget-cli'], site: 'https://w.example', links: ['https://w.example/', 'https://bsky.app/profile/w'], added: '' }
    expect(placesOf(p, true).map((x) => [x.label, x.auto])).toEqual([
      ['GitHub', true],
      ['GitHub Releases', true],
      ['npm', true],
      ['Website', true],
      ['Bluesky', false]
    ])
  })

  it('reads what a README shows', () => {
    expect(readmeFacts('# x\n\n![demo](docs/demo.gif)\n\n## Installation\n')).toEqual({ image: true, install: true })
    expect(readmeFacts('# x\n\nJust words.')).toEqual({ image: false, install: false })
    expect(readmeFacts('Run `pip install x`').install).toBe(true)
    expect(readmeFacts('<img src="shot.png">').image).toBe(true)
  })

  it('recognises analytics tools a site loads', () => {
    expect(analyticsIn('<script defer data-domain="x" src="https://plausible.io/js/script.js"></script>')).toEqual(['Plausible'])
    expect(analyticsIn('<script src="/_vercel/insights/script.js"></script>')).toEqual(['Vercel Analytics'])
    expect(analyticsIn('<h1>no tracking</h1>')).toEqual([])
  })

  it('checks only what was measured, and says what to do', () => {
    const p = { id: 'w', name: 'w', github: 'acme/widget', npm: [], links: [], added: '' }
    expect(checklist(p, { npmKeywords: {}, siteAnalytics: [] })).toEqual([])
    const c = checklist(p, { topics: 0, license: 1, releases: 0, npmKeywords: {}, siteAnalytics: [] })
    expect(c.map((x) => [x.id, x.state])).toEqual([
      ['topics', 'todo'],
      ['license', 'ok'],
      ['releases', 'todo']
    ])
    expect(c[0].detail).toBe('No topics: add a few words people search for.')
  })
})
