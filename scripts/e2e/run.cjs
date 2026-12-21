// End-to-end harness (the sldev-io pattern): boots the built app (out/) with a temp userData, a fake gh first on
// PATH and a fake npm server, then runs a scenario that drives the UI. Nothing reaches GitHub or npm.
//
//   npm run e2e -- measure            # scripts/e2e/scenarios/measure.cjs
//
// Screenshots and the log land in .e2e-out/<scenario>/. Exit code 1 if any h.expect() failed.
const { app, BrowserWindow } = require('electron')
const fs = require('fs')
const http = require('http')
const os = require('os')
const path = require('path')

const name = process.argv.find((a) => !a.startsWith('-') && !a.endsWith('.cjs') && !a.includes('electron')) ?? 'measure'
const repoRoot = path.resolve(__dirname, '../..')
const out = path.join(repoRoot, '.e2e-out', name)
fs.rmSync(out, { recursive: true, force: true })
fs.mkdirSync(out, { recursive: true })
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'beyond-e2e-'))
app.commandLine.appendSwitch('disable-backgrounding-occluded-windows')
app.setPath('userData', path.join(tmp, 'userdata'))
const scenario = require(path.join(__dirname, 'scenarios', `${name}.cjs`))
const wait = (ms) => new Promise((r) => setTimeout(r, ms))

// fake npm: the downloads API and the registry, from test/fixtures/npm
const npmFixtures = path.join(repoRoot, 'test/fixtures/npm')
const npm = http.createServer((req, res) => {
  // the fixture project's website (BEYOND_SITE_REWRITE points https://widget.example here)
  if (req.url.startsWith('/site')) {
    res.writeHead(200, { 'Content-Type': 'text/html' })
    return res.end(fs.readFileSync(path.join(repoRoot, 'test/fixtures/site/index.html')))
  }
  const file = /^\/downloads\/range\/[^/]+\/widget-cli$/.test(req.url) ? 'range-year.json' : req.url === '/widget-cli' ? 'registry-widget-cli.json' : null
  res.writeHead(file ? 200 : 404, { 'Content-Type': 'application/json' })
  res.end(file ? fs.readFileSync(path.join(npmFixtures, file)) : '{"error":"not found"}')
})

npm.listen(0, '127.0.0.1', () => {
  const base = `http://127.0.0.1:${npm.address().port}`
  process.env.BEYOND_NPM_API = base
  process.env.BEYOND_NPM_REGISTRY = base
  process.env.BEYOND_SITE_REWRITE = `https://widget.example=>${base}/site`
  process.env.PATH = path.join(__dirname, 'fakebin') + path.delimiter + process.env.PATH
  process.env.FAKE_GH_LOG = path.join(tmp, 'gh.log')
  Object.assign(process.env, scenario.env ?? {})
  delete process.env.ELECTRON_RENDERER_URL
  require(path.join(repoRoot, 'out/main/index.js'))
})

app.whenReady().then(async () => {
  await wait(1500)
  const win = BrowserWindow.getAllWindows()[0]
  const wc = win.webContents
  wc.setBackgroundThrottling(false)
  const logs = []
  const failures = []
  wc.on('console-message', (e) => e.level !== 'debug' && logs.push(`[${e.level}] ${e.message}`))
  const js = (code) => wc.executeJavaScript(code)
  const h = {
    out,
    tmp,
    wait,
    js,
    log: (...a) => logs.push(a.join(' ')),
    expect: (cond, msg) => {
      logs.push(`${cond ? 'PASS' : 'FAIL'} ${msg}`)
      if (!cond) failures.push(msg)
    },
    until: async (fn, timeoutMs = 8000, everyMs = 200) => {
      const end = Date.now() + timeoutMs
      let v
      while (!(v = await fn()) && Date.now() < end) await wait(everyMs)
      return v
    },
    text: (sel) => js(`document.querySelector(${JSON.stringify(sel)})?.textContent ?? ''`),
    shot: async (file) => {
      wc.invalidate()
      await Promise.race([js('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))'), wait(1000)])
      fs.writeFileSync(path.join(out, `${file}.png`), (await win.capturePage()).toPNG())
    },
    click: (selector, text) =>
      js(`(() => { const el = [...document.querySelectorAll(${JSON.stringify(selector)})].find(e => ${text ? `e.textContent.includes(${JSON.stringify(text)})` : 'true'}); if (!el) return false; el.click(); return true })()`),
    setValue: (selector, value) =>
      js(`(() => {
        const el = document.querySelector(${JSON.stringify(selector)});
        if (!el) return false;
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, ${JSON.stringify(value)});
        el.dispatchEvent(new Event('input', { bubbles: true }));
        return true })()`)
  }
  let code = 0
  try {
    await scenario(h)
  } catch (e) {
    logs.push(`ERROR ${e && e.stack ? e.stack : e}`)
    failures.push(String(e))
  }
  if (failures.length) code = 1
  fs.writeFileSync(path.join(out, 'console.log'), logs.join('\n') + '\n')
  console.log(logs.filter((l) => /^(PASS|FAIL|ERROR)/.test(l)).join('\n'))
  console.log(failures.length ? `\n${failures.length} failed` : '\nall passed', `· ${out}`)
  npm.close()
  fs.rmSync(tmp, { recursive: true, force: true })
  app.exit(code)
})
