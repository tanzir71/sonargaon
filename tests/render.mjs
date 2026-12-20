import assert from 'node:assert/strict'
import { preview } from 'vite'
import { chromium } from 'playwright'
import { newRun } from '../src/jobs/run.ts'
import { makeSaves } from '../src/jobs/save.ts'
import { start } from '../src/sim/walk.ts'
import { mkdir } from 'node:fs/promises'
await mkdir('local-reports', { recursive: true })
const sv = await preview({ preview: { host: '127.0.0.1', port: 4276 }, logLevel: 'error' })
const b = await chromium.launch({ channel: 'chrome' })
try {
  for (const [width, height] of [
    [844, 390],
    [1440, 810],
  ]) {
    const page = await b.newPage({ viewport: { width, height }, serviceWorkers: 'block' })
    const r = newRun({ seed: 'maku-1412' })
    r.era = 2
    r.thread = start()
    r.thread.x = -25
    r.thread.z = -6
    r.thread.prev = { x: -25, z: -6 }
    r.deeds.push({ plot: 0, era: 1, paper: 2, paid: 100 })
    r.causes.push({ plot: 0, era: 2, kind: 'school' })
    const st = new Map(),
      s = makeSaves({
        getItem: (k) => st.get(k),
        setItem: (k, v) => st.set(k, v),
        removeItem: (k) => st.delete(k),
      })
    s.saveRun(r)
    await page.addInitScript(
      (values) => {
        for (const [k, v] of values) localStorage.setItem(k, v)
        const gl = WebGL2RenderingContext.prototype
        const stats = (window.stats = { calls: 0, tris: 0, frames: [], frame: 0 })
        addEventListener(
          'keydown',
          (e) => {
            if (e.key === 'Tab') stats.tabAt = stats.frame
          },
          true,
        )
        const scissor = gl.scissor
        gl.scissor = function (x, y, width, height) {
          if (stats.tabAt !== undefined && width < this.drawingBufferWidth)
            stats.splitDelay ??= stats.frame - stats.tabAt
          return scissor.call(this, x, y, width, height)
        }
        for (const key of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced']) {
          const draw = gl[key]
          gl[key] = function (...args) {
            stats.calls++
            if (args[0] === 4)
              stats.tris +=
                (args[key.startsWith('drawArrays') ? 2 : 1] * (key.endsWith('Instanced') ? args.at(-1) : 1)) /
                3
            return draw.apply(this, args)
          }
        }
        function frame(t) {
          stats.frame++
          if (stats.calls) stats.frames.push({ t, calls: stats.calls, tris: stats.tris })
          stats.calls = stats.tris = 0
          requestAnimationFrame(frame)
        }
        requestAnimationFrame(frame)
      },
      [...st],
    )
    const errors = [],
      bodies = []
    page
      .context()
      .on('requestfinished', (request) => bodies.push(request.sizes().then((s) => s.responseBodySize)))
    page.on('pageerror', (e) => errors.push(e.message))
    await page.goto(sv.resolvedUrls.local[0])
    await page.locator('[data-act=resume]').click()
    await page.waitForSelector('#map')
    const bytes = (await Promise.all(bodies)).reduce((sum, b) => sum + b, 0)
    console.log(width, 'first view response bytes', bytes)
    assert.ok(bytes > 0 && bytes < 5000000)
    for (const mode of ['street', 'compare']) {
      if (mode === 'compare') await page.keyboard.down('Tab')
      await page.waitForTimeout(1200)
      await page.evaluate(() => (window.stats.frames = []))
      await page.waitForTimeout(2400)
      const stats = await page.evaluate(() => {
        const f = window.stats.frames
        return {
          calls: Math.max(...f.map((q) => q.calls)),
          triangles: Math.max(...f.map((q) => q.tris)),
          fps: Math.round((1000 * (f.length - 1)) / (f.at(-1).t - f[0].t)),
        }
      })
      if (mode === 'compare') {
        const delay = await page.evaluate(() => window.stats.splitDelay)
        console.log(width, 'frames to split', delay)
        assert.ok(delay <= 2)
      }
      console.log(width, mode, stats)
      assert.ok(stats.calls > 0 && stats.calls <= (width < 900 ? 120 : 250))
      assert.ok(stats.triangles > 0 && stats.triangles <= (width < 900 ? 200000 : 600000))
      await page.screenshot({ path: 'local-reports/' + width + '-' + mode + '.png' })
    }
    await page.keyboard.up('Tab')
    await page.waitForTimeout(300)
    await page.keyboard.press('e')
    await page.waitForTimeout(300)
    await page.screenshot({ path: 'local-reports/' + width + '-plot.png' })
    assert.deepEqual(errors, [])
    await page.close()
  }
} finally {
  await b.close()
  sv.httpServer.close()
}
