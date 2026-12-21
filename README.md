# Beyond

**sldev Beyond** is a free, open-source desktop app for developers who built something good that nobody knows about
yet. Add your project, and agents help you measure where you stand, find the people who need it, plan small honest
experiments and draft the posts. You approve everything that goes public.

Early days: the first piece works from source. Add a project (a GitHub repository, and the npm packages it publishes)
and Beyond takes a daily snapshot while it's open: stars with their dates, repository traffic, referrers and popular
pages, clones, release downloads, npm downloads, and the issues other people opened. It keeps the history GitHub
drops after 14 days, in its database and as CSV in your workspace folder. It reads GitHub through your
[GitHub CLI](https://cli.github.com) login (`gh auth login`), and only reads.

```bash
npm ci
npm run dev:nosandbox
```

The plan, the rules and the architecture are in [AGENTS.md](AGENTS.md).

Part of the sldev family, next to the [sldev-io](https://github.com/ben42-01/sldev-io) desktop app and the sldev CLI.

Licensed under Apache-2.0.
