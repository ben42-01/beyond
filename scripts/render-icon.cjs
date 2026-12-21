// Renders build/icon.svg to build/icon.png (1024²) and build/icons/<n>x<n>.png with Chromium:
//   npx electron scripts/render-icon.cjs
const { app, BrowserWindow, nativeImage } = require('electron')
const fs = require('fs')
const path = require('path')

app.disableHardwareAcceleration()
app.whenReady().then(async () => {
  const svg = fs.readFileSync(path.join(__dirname, '../build/icon.svg'), 'utf8')
  const win = new BrowserWindow({ width: 1024, height: 1024, show: false, useContentSize: true, webPreferences: { offscreen: true } })
  await win.loadURL('data:text/html,' + encodeURIComponent(`<body style="margin:0;background:#0a0a0a">${svg}</body>`))
  await new Promise((r) => setTimeout(r, 300))
  const img = (await win.webContents.capturePage({ x: 0, y: 0, width: 1024, height: 1024 })).resize({ width: 1024, height: 1024 })
  fs.writeFileSync(path.join(__dirname, '../build/icon.png'), img.toPNG())
  for (const n of [16, 24, 32, 48, 64, 128, 256, 512]) {
    fs.writeFileSync(path.join(__dirname, `../build/icons/${n}x${n}.png`), nativeImage.createFromBuffer(img.toPNG()).resize({ width: n, height: n, quality: 'best' }).toPNG())
  }
  app.quit()
})
