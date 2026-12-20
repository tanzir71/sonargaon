// Run the seeded job and economy simulations against the production TypeScript modules.
import fs from 'fs'
import { heatAt, TWISTS, TYPES, makeOffers, basesAt, seasonOf } from '../src/jobs/generator.js'
import { newRun, offersFor, act, summary, cartRoom } from '../src/jobs/run.js'
import { makeSaves } from '../src/jobs/save.js'
import { makeRng } from '../src/jobs/rng.js'
import { jobText, stageText, twistText, payText } from '../src/jobs/text.en.js'
import {
  townAt,
  untouched,
  ripple,
  worthAt,
  papersMissing,
  breaksAt,
  askFor,
  rentOf,
  motifsAt,
} from '../src/jobs/timeline.js'
import {
  BOOKS,
  CAUSES,
  DUES,
  duesAt,
  ERAS,
  FUTURE,
  GOODS,
  HOME,
  LIMITS,
  MOTIFS,
  RIVER_TAKES,
  SAVE,
  STIR,
} from '../src/tuning.js'
import { short } from '../src/jobs/money.js'
let bad = 0
const ok = (c, m, x) => {
  if (!c && bad++ < 20)
    console.log('FAIL', m, typeof x === 'object' ? JSON.stringify(x).slice(0, 300) : (x ?? ''))
}
const sites = JSON.parse(
    fs.readFileSync(process.argv[2] || new URL('../public/world/sites.json', import.meta.url)),
  ),
  plots = sites.filter((s) => s.kind === 'plot'),
  types = {},
  areas = {},
  lostIn = {}
let checked = 0,
  jobs = 0,
  nights = 0
const t0 = performance.now(),
  copy = (o) => JSON.parse(JSON.stringify(o))
const check = (offers, run) => {
  ok(offers.length === 3, 'three offers')
  for (const j of offers) {
    checked++
    ok(
      j.stages.every((s) => sites[s.site].kind !== 'mosque'),
      'mosques are landmarks',
    )
    const t = jobText(j)
    ok(
      !/undefined|NaN|null/.test(
        [t.title, t.line, twistText(j), payText(j), ...j.stages.map((_, i) => stageText(j, i))].join(' '),
      ),
      'text',
      t,
    )
    ok(
      j.dayS.every((s) => s <= LIMITS.maxJobS) &&
        j.dayS.length === 1 + j.stages.filter((s) => s.kind === 'sleep').length,
      'a day too long',
      j.dayS,
    )
    ok(!j.timeLimitS || j.timeLimitS >= j.expectedS * LIMITS.slackMin - 1, 'time')
    ok(j.pay > 0 && j.score > 0, 'reward', j.id)
    ok(
      j.twists.every((k) => !TWISTS[k].seasons || TWISTS[k].seasons.includes(j.season)),
      'season',
      j.twists,
    )
    ok(
      j.stages.every((s) => s.kind !== 'jump' || run.open.includes(s.p.era)),
      'jump to a closed stop',
    )
    const far = Object.fromEntries(sites[run.loom].links)
    ok(
      j.stages.every((s) => (far[s.site] ?? 0) <= run.spoolM),
      'past the end of the thread',
      j.id,
    )
    if (j.deed) ok(!run.deeds.some((d) => d.plot === j.deed.plot), 'already yours')
  }
  ok(offers[0].type !== 'reclaim', 'the calm offer is calm')
}
const playJob = (run, rng, pFail = 0.06) => {
  const offers = offersFor(sites, run)
  check(offers, run)
  const j = offers[rng.int(0, 2)],
    had = run.deeds.length
  types[j.type] = (types[j.type] || 0) + 1
  jobs++
  act.accept(run, j)
  let swore = false
  for (let i = 0; i < 20; i++) {
    const s = run.job.stages[run.stage]
    if (s.kind === 'jump') {
      if (!act.jump(sites, run, s.p.era)) ok(false, 'jump refused')
      if (run.over) return
    }
    if (s.kind === 'sleep') {
      nights++
      const e = run.era
      act.stay(sites, run, s.site)
      ok(run.era === e && run.siteId === s.site, 'a night out stays out')
      if (run.over) return
    }
    const r = act.stageDone(run)
    swore ||= run.aboard.witnesses > 0
    if (r === 'done') break
  }
  ok(swore === (j.type === 'reclaim'), 'witnesses only on the big job', j.type)
  if (rng.chance(pFail)) act.fail(run)
  else {
    act.complete(sites, run)
    if (j.deed) {
      ok(
        run.deeds.length === had + 1 && papersMissing(run.deeds.at(-1)) === 0,
        'a won plot comes with every paper',
      )
      areas[sites[j.deed.plot].area] = (areas[sites[j.deed.plot].area] || 0) + 1
      lostIn[ERAS[j.where].year] = (lostIn[ERAS[j.where].year] || 0) + 1
    }
  }
  ok(run.aboard.witnesses === 0 && run.aboard.people === 0, 'people go home')
}
const sane = (run) => {
  ok(
    run.purse.every((p) => p >= 0 && Number.isFinite(p)),
    'purse',
    run.purse,
  )
  ok(run.stir >= 0 && run.stir <= STIR.max, 'stir')
  ok(cartRoom(run) >= 0, 'cart')
}

// 1. Every place, every stop, shallow to very deep
for (const e of ERAS.keys())
  for (const jobIndex of [0, 1, 4, 11, 40, 400])
    for (const spoolM of [1000, 2800]) {
      const run = { ...newRun({ seed: 'grid' }), era: e, jobIndex, spoolM, open: [0, 1, 2, 3, 4, 5] }
      for (const s of basesAt(sites, run, e))
        check(offersFor(sites, { ...run, siteId: s.id }), { ...run, siteId: s.id })
    }
// 2. The promises about time
{
  const run = newRun({ seed: 'time' }),
    before = ERAS.map((_, e) => townAt(sites, run, e))
  run.causes.push({ plot: 3, kind: 'haat', era: 2 }, { plot: 3, kind: 'road', era: 2 })
  const after = ERAS.map((_, e) => townAt(sites, run, e))
  ok(
    [0, 1].every((e) => JSON.stringify(after[e]) === JSON.stringify(before[e])),
    'a change never reaches back',
  )
  ok(
    ripple(before[4], after[4]).length > 3 && after[5][3].price > before[5][3].price * 1.5,
    'a change reaches forward and to the neighbours',
    ripple(before[4], after[4]).length,
  )
  ok(after[4][28].price === before[4][28].price, 'and stops at its reach')
  ok(after[4].find((p) => p.id === 3).motif === 'tersa', 'motif found')
  const d = { ...newRun({ seed: 'deed' }), deeds: [{ plot: 0, era: 1, paper: 0 }] }
  ok(
    breaksAt(d.deeds[0]) === 1912 &&
      townAt(sites, d, 2)[0].state === 'mine' &&
      townAt(sites, d, 3)[0].state === 'disputed',
    'no paper, lost in the 1912 book',
  )
  d.deeds[0].paper = 1
  ok(breaksAt(d.deeds[0]) === 1956, 'one paper, lost in 1956')
  d.deeds[0].paper = 2
  ok(townAt(sites, d, 5)[0].state === 'mine', 'two papers stand for ever')
  d.deeds[0].paper = 0
  d.deeds.push({ plot: 0, era: 3, paper: 0 })
  ok(townAt(sites, d, 4)[0].state === 'mine', 'a later good deed heals it')
  const r = { ...newRun({ seed: 'river' }), deeds: [{ plot: 28, era: 3, paper: 0 }] }
  ok(
    townAt(sites, r, 3)[28].state === 'mine' && townAt(sites, r, 4)[28].state === 'river',
    'the river takes the bank',
  )
  r.causes.push({ plot: 28, kind: 'bandh', era: 3 })
  ok(townAt(sites, r, 4)[28].state === 'mine', 'an embankment holds it')
}
// 3. Four ways to live. Each must turn out the way the story says
const D = (run) => ERAS[run.era].day
function live(style, seed, days) {
  const run = newRun({ seed }),
    rng = makeRng(style + seed),
    log = [],
    marks = [6, 12, 24, 48, 96, 192]
  let firstPlot = 0
  const landDay = () => {
    // a careful player: work, buy, paper, build
    const slow = style === 'clumsy'
    for (let i = 0; i < (slow ? 1 : 2) && !run.over; i++) playJob(run, rng, slow ? 0.3 : 0.06)
    if (run.over || (slow && rng.chance(0.4))) return
    let town = townAt(sites, run, run.era)
    const e = run.era
    if (e < HOME) {
      const near = Object.fromEntries(sites[run.loom].links)
      for (const p of town
        .filter((q) => askFor(run, e, q) && near[q.id] <= run.spoolM && !sites[q.id].bank)
        .sort((a, b) => askFor(run, e, a) - askFor(run, e, b))) {
        const need = BOOKS.filter((b) => b > ERAS[e].year).length * act.paperCost(run)
        if (run.purse[e] < askFor(run, e, p) + need) break
        if (act.buy(sites, run, p.id)) {
          const i = run.deeds.length - 1
          while (act.paper(sites, run, i));
        }
      }
      for (const d of run.deeds) {
        const k = rng.pick(Object.keys(CAUSES))
        if (run.purse[e] > act.buildCost(run, k) * 1.5) act.build(sites, run, d.plot, k)
      }
    }
    if (e === FUTURE) for (const k of ['spool', 'cart', 'wax']) act.improve(run, k)
  }
  for (let t = 0; t < days && !run.over; t++) {
    if (style === 'idle') act.jump(sites, run, HOME)
    if (style === 'wages') {
      for (let i = 0; i < 2; i++) {
        const j = offersFor(sites, run)[0]
        act.accept(run, j)
        act.complete(sites, run)
      }
      run.deeds = []
      act.jump(sites, run, HOME)
    }
    if (style === 'trade') {
      if (run.era === HOME) {
        while (run.cart.length && act.trade(run, 0));
        while (run.purse[HOME] > 2000 && act.take(run, 'specs'));
        act.jump(sites, run, 2)
      } else {
        while (run.cart.length && act.trade(run, 0));
        while (act.take(run, 'muslin'));
        act.jump(sites, run, HOME)
      }
    }
    if (style === 'land' || style === 'clumsy') {
      landDay()
      if (!run.over) {
        const past = run.open.filter((e) => e < HOME)
        act.jump(
          sites,
          run,
          run.dues.inThrows === 1 || run.throws % 3 === 2
            ? HOME
            : run.throws % 11 === 7
              ? FUTURE
              : rng.pick(past),
        )
      }
    }
    sane(run)
    if (!firstPlot && run.deeds.length) firstPlot = run.throws
    while (marks.length && run.throws >= marks[0])
      marks.shift() &&
        log.push(
          `${run.throws}: ${new Set(run.deeds.map((d) => d.plot)).size} plots ${short(worthAt(townAt(sites, run, HOME)))}, dues are ${Math.min(999, Math.round((100 * duesAt(run.dues.n)) / (1 + 6 * townAt(sites, run, HOME).reduce((a, p) => a + rentOf(p), 0))))}% of rent`,
        )
  }
  return { run, log, firstPlot }
}
const med = (l) => l.sort((a, b) => a - b)[l.length >> 1],
  out = {}
for (const [style, n, days] of [
  ['idle', 20, 200],
  ['wages', 20, 400],
  ['trade', 20, 400],
  ['clumsy', 30, 240],
  ['land', 30, 300],
]) {
  const l = Array.from({ length: n }, (_, i) => live(style, 's' + i, days))
  out[style] = l
  console.log(
    style.padEnd(6),
    'throws, middle run:',
    med(l.map((q) => q.run.throws)),
    'dues paid, middle run:',
    med(l.map((q) => q.run.dues.paid)),
    ' still going:',
    l.filter((q) => !q.run.over).length + '/' + n,
    ' plots:',
    med(l.map((q) => new Set(q.run.deeds.map((d) => d.plot)).size)),
    ' home worth:',
    l[1].log.join('  '),
  )
}
ok(
  out.idle.every((q) => q.run.over),
  'doing nothing loses the house',
)
ok(
  out.wages.every((q) => q.run.over),
  'wages alone lose the house',
)
ok(
  out.trade.every((q) => q.run.over),
  'trade alone loses the house',
)
{
  const c = med(out.clumsy.map((q) => q.run.dues.paid))
  ok(c >= 4 && c <= 30, 'a clumsy owner gets a real run', c)
}
{
  const c = med(out.land.map((q) => q.run.dues.paid))
  ok(c >= 18, 'a careful owner goes on and on', c)
}
ok(
  med(out.land.map((q) => q.firstPlot)) <= 5,
  'first plot comes early',
  med(out.land.map((q) => q.firstPlot)),
)
console.log('first plot, middle run: throw', med(out.land.map((q) => q.firstPlot)))
// 4. Long random play: every button, any order
for (let r = 0; r < 40; r++) {
  const rng = makeRng('rand' + r),
    run = newRun({ seed: 'r' + r })
  run.lives = 1e6
  for (let i = 0; i < 250; i++) {
    const k = rng.int(0, 9),
      p = rng.pick(plots).id
    if (k < 3) playJob(run, rng)
    else if (k === 3) act.buy(sites, run, p)
    else if (k === 4 && run.deeds.length) {
      const d = rng.pick(run.deeds)
      act.build(sites, run, d.plot, rng.pick(Object.keys(CAUSES)))
      act.paper(sites, run, run.deeds.indexOf(d))
    } else if (k === 5) act.take(run, rng.pick(Object.keys(GOODS)))
    else if (k === 6 && run.cart.length) act.trade(run, rng.int(0, run.cart.length - 1))
    else if (k === 7 && run.deeds.length) {
      const q = rng.pick(run.deeds).plot
      act.bury(sites, run, q) || act.dig(sites, run, q)
    } else if (k === 8) act.improve(run, rng.pick(['spool', 'cart', 'wax', 'bell']))
    else rng.chance(0.1) ? act.strand(sites, run) : act.jump(sites, run, rng.pick(run.open))
    sane(run)
  }
  const again = offersFor(sites, run)
  check(again, run)
}
ok(Object.keys(types).length === Object.keys(TYPES).length, 'every job type seen', types)
ok(
  Object.keys(areas).length === 6 && Object.values(areas).every((n) => n >= 20),
  'every area won back, none by luck alone',
  areas,
)
ok(nights > 50, 'some jobs take two days', nights)
// 5. Same seed, same run. Saving and loading changes nothing
const play = (cut) => {
  let run = newRun({ seed: 'same' })
  run.lives = 1e6
  const rng = makeRng('picks'),
    log = []
  for (let i = 0; i < 220; i++) {
    if (cut && i % 9 === 0) run = copy(run)
    playJob(run, rng, 0)
    if (i % 2) act.jump(sites, run, rng.pick(run.open))
    log.push(run.score, run.purse.join())
  }
  return log.join()
}
ok(play(false) === play(true), 'resume equals no break')
// 6. Saves: newest wins, a torn write falls back, full or blocked storage still plays
class Fake {
  constructor(max = 1e9) {
    this.m = new Map()
    this.max = max
  }
  getItem(k) {
    return this.m.get(k) ?? null
  }
  setItem(k, v) {
    let s = v.length
    for (const [q, w] of this.m) if (q !== k) s += w.length
    if (s > this.max) throw new Error('quota')
    this.m.set(k, v)
  }
  removeItem(k) {
    this.m.delete(k)
  }
}
{
  const st = new Fake(),
    s = makeSaves(st),
    run = newRun({ seed: 'a' })
  for (let i = 1; i <= 5; i++) {
    run.score = i
    s.saveRun(run)
  }
  ok(s.loadRun().score === 5, 'newest slot')
  const top = [...st.m]
    .filter(([k]) => /run\.[ab]/.test(k))
    .sort((x, y) => JSON.parse(y[1]).n - JSON.parse(x[1]).n)[0][0]
  st.m.set(top, st.m.get(top).slice(0, 80))
  ok(s.loadRun().score === 4, 'torn write falls back')
  for (let i = 0; i < 70; i++) s.addRun({ id: 'r' + i, score: (i * 37) % 1000, when: i })
  ok(s.runs().length === SAVE.keepRuns, 'keeps the best')
  const s2 = makeSaves(new Fake())
  ok(
    s2.importAll(s.exportAll(), true).added === SAVE.keepRuns && s2.loadRun().score === 4,
    'export and import',
  )
  ok(!s2.importAll('junk').ok, 'bad import refused')
  const none = makeSaves({
    getItem() {
      throw 1
    },
    setItem() {
      throw 1
    },
    removeItem() {},
  })
  ok(!none.persistent && none.saveRun(run) && none.loadRun(), 'plays on without storage')
  const full = makeSaves(new Fake(9000))
  for (let i = 0; i < 50; i++) full.addRun({ id: 'x' + i, score: i, when: i })
  ok(full.saveRun(run) && full.loadRun(), 'makes room when full')
  ok(summary(run).seed === 'a', 'summary')
  const big = live('land', 'size', 120).run
  console.log('save size after 120 throws', JSON.stringify(big).length, 'bytes')
}
console.log(
  `${checked} offers checked, ${jobs} jobs played, ${((performance.now() - t0) / jobs).toFixed(2)} ms a job`,
)
console.log(types, areas, lostIn)
console.log(
  'heat',
  [0, 5, 10, 30, 100].map((i) => heatAt(i).toFixed(2)).join(' '),
  ' dues',
  [0, 1, 3, 6, 10, 18, 30].map((i) => short(duesAt(i))).join(', '),
)
console.log(bad ? bad + ' problems' : 'all good')
process.exit(bad ? 1 : 0)
