# AGENTS.md: working on Beyond

Beyond ("sldev Beyond" wherever it stands alone, since "beyond" on its own is too common a word to be found) is a
local-first desktop app for developers who built something good that nobody knows about yet. You add your project (a
repository, a package, an app, a site) and agents help you get it in front of the people who need it: they measure where
you stand, learn what your project really is and who it's for, watch where those people talk, plan small experiments,
draft the posts, and tell you afterwards what worked. You approve everything that goes public.

It's for the solo maintainer, the indie hacker, the side project with a good README and 3 stars: people who are good
at building and have no marketing team, no budget and no wish to spam anyone. It works for any kind of project: an
open-source library, a CLI, a desktop or mobile app, a VS Code extension, a small SaaS, a game.

Part of the sldev family (the sldev-io app and the sldev CLI build software with agents; Beyond takes it into the world).
It shares their look and their rules, but it doesn't need them: Beyond works for projects that have never heard of sldev.

Free and open source (Apache-2.0), like the rest of sldev: no paywall, licence or locked feature, ever. A desktop app
(Linux, Windows, macOS): the owner's data never leaves their machine, and there is no Beyond server.

Repo: https://github.com/ben42-01/beyond · default branch `master` · npm name, if a CLI ever ships:
`sldev-beyond` (`beyond` and `beyond-cli` are taken)

## How we know it works: our own projects first

Beyond is judged in public on real projects, starting with ours. The first two are **sldev-io** (desktop app) and
**sldev-cli** (`npm i -g sldev-cli`), and Beyond itself is the third: a growth tool that can't grow itself isn't
credible. Every feature is built for a general project and proven on these three, and a project that isn't ours is the
next proof (M5). Where our projects stood on 2026-12-21:

| Signal | sldev-io | sldev-cli |
|---|---|---|
| GitHub stars | 1 | (same repo) |
| Repo views, last 14 days | 20 (2 unique, mostly the owner) | |
| Installer downloads counted | ~1 (old releases are deleted after 3 days, and their counts with them) | |
| npm downloads, last 30 days | | 1,020 (includes mirrors and bots) |
| Website visits | unknown (no analytics, by choice) | unknown |
| People who wrote in (issues, discussions, not the owner) | 0 | 0 |

That table is the typical starting point Beyond is for: a real product, numbers nobody watches, history that quietly
disappears, and a field that moves every week. The case studies (what we tried, the numbers before and after) are
published as they happen, and they are Beyond's best marketing if it works.

## What it does: the loop

```
  Measure ──▶ Know ──▶ Listen ──▶ Plan ──▶ Make ──▶ Approve ──▶ Publish ──▶ Learn ──┐
     ▲                                                                              │
     └──────────────────────────────────────────────────────────────────────────────┘
```

1. **Measure**: daily snapshots of every number Beyond can read honestly for the project's sources: GitHub (stars over
   time, traffic views, clones, referrers, popular paths; GitHub keeps only 14 days, so Beyond keeps the history),
   release asset downloads, package registries (npm, PyPI, crates.io, RubyGems, NuGet, Homebrew, Docker Hub), extension
   stores (VS Code Marketplace, Open VSX), site visits from an analytics tool the owner already uses (Plausible, Umami,
   Vercel, GoatCounter…), video views, mentions. One funnel per project, shaped to its kind: **discover → visit →
   install/sign up → star/sponsor/pay → writes in**. Beyond never adds tracking to the user's project.
2. **Know**: a project brief, written by an agent from the real material (README, docs, changelog, site, store page)
   and corrected by the owner: who it's for, the jobs it does, what is truly different from the alternatives, proof
   points (each one pointing at a file, a release or a number), the alternatives people use today, and what it must
   never claim. Every draft later is checked against the brief.
3. **Listen**: a radar over public sources (Hacker News via Algolia, Reddit, GitHub search and trending, Stack Overflow,
   dev.to, YouTube, the release notes of the alternatives the brief names). A weekly digest of: what alternatives
   shipped, trends worth a response, and **conversations where people ask for what the project does**, each with the
   link and why it matters.
4. **Plan**: a few growth experiments, each with a hypothesis, a channel, the artifact, the metric it should move and a
   time window ("A Show HN with a 60-second demo lifts unique repo visitors above 300 in 7 days"). Beyond suggests
   from a playbook of what works for the project's kind and stage (launch posts, awesome lists and directories,
   comparison pages, tutorials, answering real questions, a changelog people can follow), and from what earlier
   experiments taught.
5. **Make**: drafts built from the project's real material, never from thin air: a release becomes a launch kit (a Show
   HN text, one post per community written for its rules, a Bluesky/X thread, a dev.to article, a comparison page, a
   demo video script), a feature becomes a demo, a docs page becomes a tutorial. Agent-written, human-edited.
6. **Approve**: every public word passes the owner's click. A draft shows the brief lines and sources it relies on, and
   the channel's self-promotion rules next to it.
7. **Publish**: first as a copy-ready kit with tagged links (`?ref=beyond-<experiment>`); later through official APIs
   where a channel allows it, still only on a click, at a planned time.
8. **Learn**: when the window closes, the experiment gets its result from the measured numbers, a verdict (worked,
   didn't, unclear) and a lesson the next plan reads. Feedback from real people (bugs, wishes, confusion) is collected
   per project and can be filed as issues in its repository, labelled as suggestions, on a click.

## Product principles (things that must stay true)

- **Honest growth only.** No fake accounts, sockpuppets, bought stars, vote rings, review swaps, automated DMs, mass
  cold email, comment spam or astroturfing. When the owner posts about their project, the post says they built it.
  These requests don't exist in the code: there is no "post as someone else" path to misuse. Beyond's users are often
  people with a small reputation to protect, and one flagged post can cost them a community.
- **Every claim has a source.** A draft may only state what the brief backs with a file, a release or a measured
  number. No invented testimonials, benchmarks or user counts. A claim without a source is flagged red.
- **A person approves everything public.** Agents measure, research and draft; publishing, replying, emailing and
  opening PRs to other people's repositories (awesome lists, directories) happen only on the owner's click, one at a time.
- **Respect each channel's rules.** Channel profiles hold self-promotion rules, cadence limits and etiquette (a
  subreddit's self-promotion ratio, Show HN's guidelines). Beyond ships profiles for the common channels and the owner
  can edit them. The planner won't schedule what a profile forbids, and the limits are code, not prompt text.
- **Read-only by default, official APIs only.** Collectors use public APIs within their terms and rate limits; no
  scraping behind logins, no browser automation against sites that forbid it.
- **Local-first and private.** The owner's data stays on their machine; tokens in the OS keychain; no telemetry; the
  only network calls are the sources and channels the owner turned on, each listed on the privacy page.
- **Agent-agnostic, bring your own agent.** Agent work runs through the CLI agents the user already has (Claude Code,
  Codex, Gemini CLI, OpenCode, Copilot, Cursor Agent…), the way sldev-io starts them, so Beyond needs no API keys of
  its own and charges nothing per token. With the sldev CLI installed, jobs can run as sldev panes instead.
- **The project's own rules win.** The brief carries the project's constraints (free and open source, no telemetry, a
  licence, things the owner won't do), and Beyond never proposes something that breaks them.
- **Small steps for small teams.** A plan the owner can do in an hour or two a week beats a perfect one nobody follows.
  Beyond proposes a few experiments at a time, never a 40-item content calendar.

## Architecture (planned)

An Electron desktop app on sldev-io's stack and patterns, so the look, the IPC shape, the stores and the e2e harness carry
over (copy what's needed; shared code can move to a package later, not on day one).

```
src/main/        Electron main (Node): everything privileged
  index.ts         window, ipcMain handlers, startup
  db.ts            SQLite through node:sqlite (built into Node, as in sldev-io's context.ts): the measured numbers
  store.ts         atomic JSON files in userData for settings (sldev-io's JsonStore)
  vault.ts         tokens with Electron safeStorage (Keychain, DPAPI, the Linux keyring); secrets never reach the renderer.
                   On Linux without a keyring safeStorage falls back to a fixed key (`basic_text`): the vault checks
                   getSelectedStorageBackend(), says so and refuses to store tokens rather than pretend they're safe
  sources/         one module per source behind one interface (detect, snapshot, history); read-only, rate-limited:
                   github, releases, npm, pypi, crates, rubygems, nuget, homebrew, dockerhub, vscode, openvsx,
                   plausible, umami, vercel, goatcounter, youtube, hn, reddit, devto…
  agents.ts        agent jobs through the user's CLI agents (argv, no shell, like sldev-io's launch.ts), or sldev panes
  channels/        later: official-API publishers (Bluesky, dev.to, Mastodon, X, Reddit), each only on a click
  scheduler.ts     the daily snapshot while the app is open; a missed day is caught up from what the source still keeps
                   (GitHub traffic 14 days, stars with their dates, npm per day). Optional: start at login in the tray
src/preload/     the typed window.api bridge
src/shared/      pure, unit-tested logic: metrics math, funnels per project kind, the experiment state machine,
                 channel rules, claim checking, the playbook
src/renderer/    React UI in the sldev look: monochrome, sharp, the blue→green→purple gradient. Views: Projects,
                 Dashboard (funnel and trends), Radar, Experiments, Drafts
skills/          prompts and SKILL.md files: brief, radar digest, plan, drafts, draft review
playbook/        what tends to work, per project kind and stage, as Markdown the planner reads
channels/        the shipped channel profiles (rules, cadence, etiquette), copied into a workspace to edit
scripts/e2e/     the sldev-io harness pattern: drive the real app, fake agent CLIs and fake API servers, screenshots
```

**Adding a project** is the first screen: paste a repository URL or pick a folder. Beyond detects what it can (the
package registries the repo publishes to, its releases, its site from the README or package metadata), asks for the
rest, and shows the first snapshot right away, including the 14 days of GitHub traffic that would otherwise be lost.

**Storage, three kinds and no more:**

| What | Where | Why |
|---|---|---|
| Briefs, channels, experiments, drafts, digests | Markdown in the workspace folder (git) | the source of truth, readable and editable by people and agents |
| Snapshots and time series (stars, traffic, downloads, mentions) | SQLite in userData (`beyond.db`) | grows every day and needs queries ("views per week by referrer"); a JSON file rewritten on each change doesn't scale there |
| Settings, window state | JSON stores in userData | small, read whole, written atomically |
| Tokens (GitHub, analytics, channel APIs) | the OS's secure storage through `safeStorage`, encrypted file in userData | never in the workspace, the database, logs or the window |

No lowdb: the JSON store already does its job, and SQLite does what it can't. History that sources forget (GitHub's 14
days of traffic, deleted release assets) is also exported to `metrics/*.csv` in the workspace, so losing the database
never loses it.

**The workspace**: one folder for all the owner's projects (a private git repo is a good home for it), outside the
projects themselves, so nothing lands in a project's repository unless the owner puts it there:

```
projects/<id>/brief.md        audience, jobs, differences, alternatives, proof points with sources, never-claims
projects/<id>/sources.yml     repo, packages, stores, site and analytics, video channel, alternatives to watch
projects/<id>/feedback.md     what real people said, with links
channels/<id>.md              rules, cadence, etiquette, what worked before (edited copies of the shipped profiles)
experiments/<date>-<slug>.md  project, hypothesis, channel, artifact, metric, window, result, lesson
drafts/<experiment>/…         the drafts and their approval state
digests/<week>.md             the radar's weekly digest
metrics/*.csv                 exported history the sources drop
```

**With sldev** (optional): agent jobs can run as sldev CLI panes, so they show up in `sldev` like any mission, and
feedback can be filed as proposed cards on a project's sldev board (its `.sldev/drafts`, the sldev-stories format).
Nothing in Beyond depends on it.

## Milestones

Each milestone is built for any project and judged on our three (sldev-io, sldev-cli, Beyond), with "done when" stated
against real data.

- **M0 Measure**: add a project; sources for GitHub (stars with dates, traffic, referrers, paths), releases, npm and
  PyPI; daily snapshot while the app is open; dashboard with the funnel. **Done when** a week of history exists for our
  projects, including the traffic GitHub would have dropped, and a Python project adds with no special handling.
- **M1 Know**: briefs drafted from the project's own material and accepted by the owner, with alternatives and the
  "never claim" list. **Done when** the owner says the briefs for sldev-io and sldev-cli are right.
- **M2 Listen**: the weekly radar digest with links. **Done when** two digests in a row each surface at least three
  conversations worth joining that the owner hadn't found.
- **M3 Make**: launch kits with claim checking and channel rules. **Done when** a kit for an sldev-io release is
  published (by hand) and its experiment closes with a measured result.
- **M4 Learn**: the experiment loop end to end, the weekly report, feedback collected. **Done when** four experiments
  have closed and the plan for week five cites their lessons.
- **M5 Someone else's project**: a first release of Beyond for other developers, and one project that isn't ours run
  through M0 to M4 with its owner, as a published case study. **Done when** that owner would recommend it.
- **M6 Sustain**: what the months taught about money, for our projects (sponsors, services) and for Beyond (whether a
  paid hosted or team version should exist next to the free app). Decided with data, not before.

**Targets for our own projects in the first 90 days** are the owner's to set in M0 (a proposal for sldev-io: 250 GitHub
stars, 1,000 unique repo visitors a month, 300 installer downloads, 10 people who wrote in who aren't the owner).

## Where we are (update at the end of each session)

As of 2026-12-21, on `master`:

- **Built (M0, first slice):** add a project from a GitHub URL or folder, with detection of its npm packages, release
  installers and website; daily snapshot while open (GitHub stars with dates, traffic, referrers, paths, clones,
  release downloads, issues from others; npm downloads; the website answering); dashboard with the funnel, charts and
  table views; CSV export to `metrics/`; remove project; dark (default) and light theme in the sldev look.
- **Built: the presence inventory.** "Where it is" (places found plus links the owner adds, recognised by address,
  kept as `links:` in `sources.yml`) and "The basics" (description, topics, license, README picture and install
  section, npm keywords, website up, which analytics tool it loads), stored daily as `fact.*` and `site.*` samples.
- **Found on sldev-io** (the first recommendations, not to be fixed by hand, per Decided below): no repository
  topics, no screenshot or GIF in the README, no npm keywords on `sldev-cli`, no site analytics (by choice).
- **M0 still to do:** PyPI, and a week of real history (the owner runs the app daily).
- **Next:** M1 Know, the first agent feature: run the owner's CLI agent to draft `projects/<id>/brief.md` from the
  project's material and its presence, for the owner to correct. Then a first assessment that proposes 2–3
  experiments from the record and the brief.

## Commands

```bash
npm ci
npm run dev:nosandbox   # the app with HMR (Ubuntu needs --no-sandbox, as sldev-io)
npm run typecheck
npm test                # vitest; sources against fixtures in test/fixtures, never live APIs
npm run e2e -- <name>   # scripts/e2e/scenarios/<name>.cjs: the built app with a fake gh and a fake npm server,
                        # screenshots and log in .e2e-out/<name>/ (scenarios: measure, no-traffic)
npm run dist:linux      # installers into dist/
```

Before you call a change done: typecheck, tests, and for UI an e2e scenario and a look at its screenshots.

## Testing without side effects

Sources are tested against recorded API responses (fixtures), never live endpoints. Channels are tested against fake
servers. No test posts, comments, stars, emails or opens a PR anywhere, and no test spends the owner's agent quota:
agent jobs run against fake CLIs (sldev-io's `scripts/e2e/fakebin` pattern).

## Conventions

As in sldev-io: TypeScript, small modules, named exports, comments only for the non-obvious why, exact dependency
versions, imperative commit messages. Copy in the product follows the sldev voice: plain words, concrete, no hype,
and kind to a reader who is nervous about promoting their own work.

## Decided

- 2026-12-21: name **Beyond** ("sldev Beyond"); for any developer's project, proven first on sldev-io, sldev-cli and
  itself; **free and open source**; a **desktop app**; SQLite (`node:sqlite`) for the numbers, Markdown for the
  workspace, JSON stores for settings, OS secure storage for tokens (no lowdb).
- 2026-12-21: Beyond gets a page on the sldev site (`/beyond`, a fourth family member), **only when Beyond is released**.
  Nothing about it goes on the site before.
- 2026-12-21: **Changes to our own projects come out of Beyond's work, not before it.** Measurement gaps in sldev-io
  (no site analytics, old releases deleted with their download counts by `KEEP_DAYS`) are not fixed ahead: Beyond's M0
  finds and records them, and its recommendations, approved by the owner, are what changes sldev-io. That's the first
  proof that the tool gives value.
- 2026-12-21: **GitHub is read through the owner's `gh` login** (`gh api`, argv, read-only), as sldev-io does, so
  M0 stores no GitHub token. The vault arrives with the first source that needs its own token (analytics, channels).
- 2026-12-21: samples are keyed by **source and target** (a repository, a package), not by project, so two projects
  sharing a repository (sldev-io and sldev-cli) share its history, and removing a project never loses numbers.
- 2026-12-21: **presence is part of the record**: where a project is and its basics are measured daily like numbers,
  so an experiment can show what changed. The website check is one GET of the home page; no answer at all records
  nothing (the owner may be offline) rather than "down".
- 2026-12-21: first-run copy stays generic (what Beyond is for); source details (GitHub's 14 days, `gh`) appear only
  where they matter.

## Open questions

1. Which channels does the first version ship profiles for? (Proposal: Hacker News, Reddit, Bluesky, Mastodon, dev.to,
   Lobsters, YouTube, awesome lists and directories.)
2. Is a project's brief allowed into its own repository (so its agents can read it), or does it always stay in the
   workspace?
