import { preview } from 'vite'
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { newRun, act } from '../src/jobs/run.ts'
import { townAt, askFor, rentOf } from '../src/jobs/timeline.ts'
import { short } from '../src/jobs/money.ts'
import { makeSaves } from '../src/jobs/save.ts'
import { start } from '../src/sim/walk.ts'
import { readFile, mkdir } from 'node:fs/promises'
await mkdir('local-reports', { recursive: true })
const sites = JSON.parse(await readFile('public/world/sites.json', 'utf8'))
const sv = await preview({ preview: { host: '127.0.0.1', port: 4280 }, logLevel: 'error' })
const b = await chromium.launch({ channel: 'chrome' })
const errors = []
function monitor(page) {
  page.setDefaultTimeout(12000)
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (e) => {
    if (e.type() === 'error') errors.push(e.text().slice(0, 160))
  })
}
try {
  const page = await b.newPage({ serviceWorkers: 'block' })
  monitor(page)
  const r = newRun({ seed: 'maku-1412' })
  r.era = 2
  r.thread = start()
  r.purse[2] = 20000
  r.thread.x = -25
  r.thread.z = -6
  r.thread.prev = { x: -25, z: -6 }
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
    },
    [...st],
  )
  const click = (key) =>
    page
      .locator('[data-act="' + key + '"]:visible')
      .first()
      .click()
  await page.goto(sv.resolvedUrls.local[0])
  await click('resume')
  await page.waitForSelector('#map')
  await page.keyboard.press('e')
  const price = askFor(r, 2, townAt(sites, r, 2)[0])
  assert.ok(price > 0)
  assert.ok((await page.locator('[data-act=buy]').innerText()).includes(short(price)))
  await click('buy')
  assert.ok(act.buy(sites, r, 0))
  await click('build')
  await click('seeschool')
  await click('confirm')
  assert.ok(act.build(sites, r, 0, 'school'))
  await page.waitForSelector('#map')
  await page.keyboard.press('e')
  const p = townAt(sites, r, 2)[0]
  const text = await page.locator('article').innerText()
  assert.ok(text.includes(p.use + ' · mine') && text.includes('Value ' + short(p.price)), text)
  await click('j')
  await page.waitForSelector('[data-act=take0]')
  await click('play')
  await page.keyboard.press('b')
  const entry = await page.locator('[data-act=track0]').innerText()
  assert.ok(
    entry.includes('Panam 1 · ' + p.use) &&
      entry.includes('mine · ' + short(p.price) + ' · Rent ' + short(rentOf(p))),
    entry,
  )
  await click('track0')
  await page.keyboard.down('Tab')
  await page.waitForSelector('.seam')
  await page.keyboard.press('1')
  await page.waitForFunction(() => document.querySelector('#cy')?.textContent === '1412')
  await page.waitForTimeout(600)
  await page.keyboard.up('Tab')
  await page.waitForSelector('#map')
  await page.keyboard.press('Escape')
  await page.waitForSelector('body.pause')
  const saved = await page.evaluate(() =>
    JSON.parse(
      ['a', 'b']
        .map((k) => JSON.parse(localStorage.getItem('tana-poren.run.' + k)))
        .filter(Boolean)
        .sort((a, b) => b.n - a.n)[0].body,
    ),
  )
  assert.deepEqual(saved.purse, r.purse)
  assert.deepEqual(saved.causes, r.causes)
  assert.deepEqual(saved.deeds, r.deeds)
  console.log('PASS · Panam 1 purchase, school preview and build, board, book, rent and time comparison')
  await page.close()
  const blocked = await b.newPage({ serviceWorkers: 'block' })
  monitor(blocked)
  await blocked.addInitScript(() =>
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw Error('Storage blocked')
      },
    }),
  )
  await blocked.goto(sv.resolvedUrls.local[0])
  await blocked.getByText(/Storage unavailable/).waitFor()
  await blocked.locator('[data-act=new]').click()
  await blocked.locator('[data-act=start]').click()
  await blocked.locator('[data-act=throw]').click()
  await blocked.waitForSelector('#map')
  await blocked.keyboard.press('Escape')
  await blocked.getByText(/cannot save/).waitFor()
  console.log('PASS · blocked storage warns at title and pause, and play continues')
  await blocked.locator('[data-act=play]').click()
  for (let turn = 2; turn <= 10; turn++) {
    await blocked.waitForSelector('#map')
    await blocked.keyboard.press('e')
    await blocked.locator('[data-act=throw]').click()
    if (turn % 2 === 0) {
      await blocked.waitForSelector('#ripple')
      if (turn === 2) {
        await blocked.waitForTimeout(2600)
        await blocked.screenshot({ path: 'local-reports/ride.png' })
        await blocked.waitForSelector('body.play')
      } else await blocked.locator('[data-act=skip]').click()
    }
    if (turn === 6) {
      await blocked.getByText(/Missed 80,000 taka/).waitFor()
      await blocked.locator('[data-act=play]').click()
    }
  }
  await blocked.waitForSelector('#map')
  await blocked.keyboard.press('b')
  await blocked.locator('[data-act=account]').click()
  await blocked.getByText(/Throw 10 · 1 of 3/).waitFor()
  console.log('PASS · ten consecutive throws, forward ride, skip and first missed payment')
  assert.deepEqual(errors, [])
} catch (error) {
  console.log(errors)
  for (const p of b.contexts().flatMap((c) => c.pages()))
    console.log((await p.locator('body').innerText()).slice(0, 400))
  throw error
} finally {
  await b.close()
  sv.httpServer.close()
}
