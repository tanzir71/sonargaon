import { preview } from 'vite'
import { chromium, firefox, webkit } from 'playwright'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
await mkdir('local-reports', { recursive: true })
const server = await preview({ preview: { port: 4261, host: '127.0.0.1' }, logLevel: 'error' })
const base = process.env.PLAY_URL || server.resolvedUrls.local[0]
async function play(browserName, phone) {
  const type = browserName === 'webkit' ? webkit : browserName === 'firefox' ? firefox : chromium
  const b = await type.launch(type === chromium ? { channel: browserName } : {})
  const tag = browserName + (phone ? '-phone' : '-desktop')
  const ctx = await b.newContext({
    viewport: phone ? { width: 844, height: 390 } : { width: 1440, height: 810 },
    hasTouch: phone,
  })
  const page = await ctx.newPage(),
    errors = []
  page.setDefaultTimeout(25000)
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (e) => {
    if (e.type() === 'error') {
      console.log(tag, e.location(), e.text().slice(0, 200))
      errors.push(e.text().slice(0, 125))
    }
  })
  page.on('response', (r) => {
    if (!r.ok() && r.status() !== 304) errors.push(r.status() + ' ' + r.url())
  })
  const click = async (key) => {
    const locator = page.locator('[data-act="' + key + '"]:visible').first()
    if (phone) await locator.tap()
    else await locator.click()
  }
  const shot = async (label) => {
    await page.screenshot({ path: 'local-reports/' + tag + '-' + label + '.png' })
    assert.equal(
      await page.locator('.mark').evaluate((e) => {
        const r = e.getBoundingClientRect()
        return document.elementFromPoint(r.left + 5, r.top + 6) === e
      }),
      true,
    )
  }
  try {
    await page.goto(base, { waitUntil: 'domcontentloaded' })
    await page.waitForSelector('#menu [data-act="new"]')
    await shot('title')
    await click('new')
    await page.fill('#seed', 'maku-1412')
    await click('start')
    await page.waitForSelector('[data-act=throw]')
    await shot('loom')
    await click('throw')
    await page.waitForSelector('#map')
    await page.waitForTimeout(800)
    await shot('street')
    await click('j')
    await shot('board')
    await click('take0')
    await page.waitForSelector('#strip')
    await page.waitForTimeout(3000)
    await shot('job')
    await page
      .getByText(/^Deliver at/)
      .first()
      .waitFor({ timeout: 5000 })
    if (phone) {
      const box = await page.locator('#stick').boundingBox()
      await page.mouse.move(box.x + 55, box.y + 55)
      await page.mouse.down()
      await page.mouse.move(box.x + 78, box.y + 70)
      await page.waitForTimeout(1300)
      await page.mouse.up()
    } else {
      await page.keyboard.down('d')
      await page.waitForTimeout(1250)
      await page.keyboard.up('d')
      await page.keyboard.down('Tab')
      await page.waitForTimeout(500)
      await shot('compare')
      await page.keyboard.up('Tab')
    }
    await page.waitForTimeout(Number(process.env.PLAY_MS || 60000))
    await shot('after')
    await click('escape')
    await page.waitForSelector('.pause')
    const save = () =>
      page.evaluate(() =>
        JSON.parse(
          ['a', 'b']
            .map((k) => JSON.parse(localStorage.getItem('tana-poren.run.' + k)))
            .filter(Boolean)
            .sort((a, b) => b.n - a.n)[0].body,
        ),
      )
    const first = await save()
    assert.equal(first.era, 2)
    assert.ok(first.job)
    assert.ok(first.thread.length > 1)
    await page.waitForFunction(() => navigator.serviceWorker.controller !== null, null, { timeout: 35000 })
    await ctx.setOffline(true)
    await page.reload({ waitUntil: 'domcontentloaded' })
    await click('resume')
    await page.waitForSelector('#strip')
    await shot('resumed')
    await click('escape')
    await page.waitForSelector('.pause')
    const second = await save()
    assert.equal(first.job.id, second.job.id)
    assert.equal(first.score, second.score)
    assert.equal(first.thread.length, second.thread.length)
    assert.deepEqual(first.thread.pins, second.thread.pins)
    assert.deepEqual(errors, [])
    console.log(
      tag,
      'PASS',
      first.dayS.toFixed(1),
      'simulated seconds',
      first.thread.length.toFixed(1),
      'm, offline resume',
      first.stage,
    )
  } catch (e) {
    console.log(
      tag,
      'FAIL',
      e.message.slice(0, 480),
      errors.slice(0, 4),
      (await page.locator('body').innerText()).slice(0, 200),
    )
    await page.screenshot({ path: 'local-reports/' + tag + '-error.png' }).catch(() => {})
    process.exitCode = 1
  } finally {
    await b.close()
  }
}
try {
  for (const browser of process.argv.slice(2).length ? process.argv.slice(2) : ['chrome']) {
    await Promise.all(
      (process.env.ONLY_DESKTOP ? [false] : [false, true]).map((mobile) => play(browser, mobile)),
    )
  }
} finally {
  server.httpServer.close()
}
