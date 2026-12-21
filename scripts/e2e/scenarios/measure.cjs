// M0's first slice end to end: choose a workspace, add a project by its URL, the first snapshot fills the dashboard,
// and the workspace holds sources.yml and the exported history.
const fs = require('fs')
const path = require('path')

module.exports = async (h) => {
  h.expect(await h.until(() => h.js(`!!document.querySelector('[data-testid=welcome]')`)), 'first run asks for a workspace folder')
  h.expect((await h.js('document.documentElement.dataset.theme')) === 'dark', 'dark is the default theme, as in sldev-io')
  h.expect((await h.text('.titlebar')).includes('sldev Beyond'), 'the title bar carries the sldev Beyond wordmark')
  await h.shot('0-welcome')
  const ws = path.join(h.tmp, 'workspace')
  await h.setValue('#ws', ws)
  await h.click('button', 'Use this folder')
  h.expect(await h.until(() => h.js(`!!document.querySelector('[data-testid=add-project]')`)), 'then asks for the first project')
  h.expect(fs.existsSync(path.join(ws, 'README.md')), 'the workspace gets a README explaining its folders')

  await h.setValue('[data-testid=repo-input]', 'https://github.com/acme/widget')
  await h.click('button', 'Look it up')
  h.expect(await h.until(() => h.js(`!!document.querySelector('[data-testid=add-confirm]')`)), 'the repository is detected')
  const form = await h.text('[data-testid=add-project]')
  h.expect(form.includes('acme/widget') && form.includes('A small widget for big jobs'), 'shows the repository and its description')
  h.expect(form.includes('widget-cli') && form.includes('points back at this repository'), 'finds the npm package in cli/ and verifies it')
  h.expect(form.includes('Downloads from GitHub Releases') && form.includes('AppImage · dmg'), 'shows the app installers on GitHub Releases')
  h.expect(form.includes('widget.example') && form.includes('analytics tool'), 'shows the website and says visits come later')
  h.expect(!form.includes('widget-app'), 'a private package.json is not offered')
  await h.shot('1-detected')

  // an app's name typed as an npm package is refused before anything is saved
  await h.setValue('#extra', 'widget')
  await h.click('[data-testid=add-confirm]')
  h.expect(await h.until(async () => (await h.text('[data-testid=add-project] .error')).includes('npm has no package called widget')), 'an unknown npm name is refused')
  h.expect((await h.text('[data-testid=add-project] .error')).includes('GitHub Releases are already counted'), 'and the refusal says where app downloads come from')
  h.expect(!fs.existsSync(path.join(ws, 'projects', 'widget')), 'nothing was saved')
  await h.shot('1b-refused')
  await h.setValue('#extra', '')

  await h.click('[data-testid=add-confirm]')
  h.expect(await h.until(() => h.js(`!!document.querySelector('[data-testid=dashboard]')`)), 'adding opens the dashboard')
  h.expect(await h.until(async () => (await h.text('[data-testid=status]')).includes('Measured today'), 10000), 'the first snapshot runs right away')
  await h.wait(300)
  const stage = (id) => h.text(`[data-stage=${id}] .value`)
  h.expect((await stage('visit')) === '9', `Visit shows 9 unique visitors (${await stage('visit')})`)
  h.expect((await stage('star')) === '3', 'Star shows 3')
  h.expect((await stage('writes')) === '2', 'Writes in shows 2')
  h.expect((await stage('install')) === '85', `Install shows npm's last 30 days (${await stage('install')})`)
  h.expect(!(await h.js(`!!document.querySelector('[data-testid=problems]')`)), 'no problems reported')
  h.expect((await h.text('[data-testid=dashboard]')).includes('14 days kept since 2026-12-08'), 'says how much traffic history Beyond keeps')
  await h.shot('2-dashboard')

  // hover a column: the tooltip names the day and the value
  await h.js(`document.querySelector('.chart .hit').dispatchEvent(new MouseEvent('mouseover', { bubbles: true }))`)
  await h.wait(200)
  h.expect((await h.text('.tip')).includes('Dec 8'), 'hovering a day shows its tooltip')
  await h.click('.linkish', 'Table')
  await h.wait(200)
  h.expect((await h.text('.card table.list')).includes('2026-12-21'), 'the chart has a table view')

  // the theme switch: light, then back to dark
  await h.click('.seg button', 'Light')
  h.expect(await h.until(async () => (await h.js('document.documentElement.dataset.theme')) === 'light'), 'Light switches the page to the light theme')
  await h.click('.linkish', 'Chart')
  await h.wait(300)
  await h.shot('3-dashboard-light')
  await h.click('.seg button', 'Dark')
  h.expect(await h.until(async () => (await h.js('document.documentElement.dataset.theme')) === 'dark'), 'and Dark back')
  const saved = () => JSON.parse(fs.readFileSync(path.join(h.tmp, 'userdata', 'settings.json'), 'utf8')).theme
  h.expect(await h.until(() => saved() === 'dark', 3000), 'the choice is kept in settings')

  const yml = fs.readFileSync(path.join(ws, 'projects', 'widget', 'sources.yml'), 'utf8')
  h.expect(yml.includes('github: acme/widget') && yml.includes('- widget-cli'), 'sources.yml records the repository and package')
  const csv = fs.readFileSync(path.join(ws, 'metrics', 'widget.csv'), 'utf8')
  h.expect(csv.includes('2026-12-08,github,acme/widget,views.count,,1'), 'metrics/widget.csv keeps the daily traffic')
  // remove asks first, then deletes the project folder and keeps the history
  await h.click('button', 'Remove project…')
  h.expect(await h.until(() => h.js(`!!document.querySelector('[data-testid=confirm-remove]')`)), 'Remove asks for confirmation')
  await h.shot('4-confirm-remove')
  await h.click('[data-testid=confirm-remove] button', 'Cancel')
  h.expect(fs.existsSync(path.join(ws, 'projects', 'widget')), 'Cancel keeps the project')
  await h.click('button', 'Remove project…')
  await h.click('[data-testid=confirm-remove] button', 'Remove')
  h.expect(await h.until(() => h.js(`!!document.querySelector('[data-testid=add-project]')`)), 'removing the only project goes back to adding one')
  h.expect(!fs.existsSync(path.join(ws, 'projects', 'widget')), 'the project folder is gone')
  h.expect(fs.existsSync(path.join(ws, 'metrics', 'widget.csv')), 'its exported history stays')
  h.expect(!(await h.text('.sidebar')).includes('acme/widget'), 'and it is gone from the sidebar')

  const calls = fs.readFileSync(path.join(h.tmp, 'gh.log'), 'utf8').split('\n').filter(Boolean)
  h.expect(calls.every((c) => c.startsWith('api ') && !/(-X|--method)\s+(POST|PUT|PATCH|DELETE)/.test(c)), `only read-only gh api calls (${calls.length})`)
}
