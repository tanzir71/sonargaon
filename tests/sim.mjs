import test from 'node:test'
import assert from 'node:assert/strict'
import { loadMap } from './world.mjs'
import { Street, places, dist } from '../src/world/map.ts'
import { newRun, act, offersFor } from '../src/jobs/run.ts'
import { townAt, askFor, rentOf } from '../src/jobs/timeline.ts'
import { start, walk, doorway } from '../src/sim/walk.ts'
import { Life } from '../src/sim/street.ts'
import { work } from '../src/sim/work.ts'
import { handleAuction, oath } from '../src/sim/auction.ts'
import { makeSaves } from '../src/jobs/save.ts'
import { DAY, THREAD, ERAS } from '../src/tuning.ts'
await loadMap()
const sites = places(),
  dt = 1 / 60
const input = { x: 0, z: 0, do: false, run: false, wind: false }
function scene(era = 2) {
  const r = newRun({ seed: 'maku-1412' })
  r.era = era
  const p = start(),
    world = new Street(r)
  const life = new Life(r, p, world, () => {})
  return { r, p, world, life }
}
test('On foot, the spool limits the outward trip and winds back up along the lane', () => {
  const { p, world } = scene()
  const forward = { ...input, x: 1, z: 0 }
  for (let i = 0; i < 200; i++) walk(p, forward, world, 10, dt)
  assert.ok(p.length > 9 && p.length <= 10)
  for (let i = 0; i < 94; i++) walk(p, { ...forward, x: -1 }, world, 10, dt)
  assert.ok(p.length < 2, JSON.stringify([p.x, p.z, p.length]))
  assert.equal(world.pass(sites[42].x, sites[42].z), false)
})
test('Daylight, hunger and movement use fixed ticks', () => {
  const { r, p, life } = scene()
  for (let i = 0; i < 600; i++) life.update({ ...input, x: 1, run: true }, dt)
  assert.ok(Math.abs(r.dayS - 10) < 0.001)
  assert.ok(Math.abs(r.food - (1 - DAY.foodPerS * 30)) < 0.001)
  assert.ok(r.stats.metres > 5)
})
test('Twenty approaches to a cut in progress drive the mender away', () => {
  const { r, p, life, world } = scene()
  r.stir = 2
  life.actors = []
  for (let i = 0; i < 95; i++) walk(p, { ...input, x: 1 }, world, r.spoolM, dt)
  for (let i = 0; i < 20; i++) {
    const m = { ...doorway, state: 'cut', time: 1, ry: 0, target: 0, freeze: 0 }
    life.menders = [m]
    for (let j = 0; j < 59 && m.state !== 'away'; j++) {
      walk(p, { ...input, x: -1 }, world, r.spoolM, dt)
      life.mend(input, dt, true)
    }
    assert.equal(m.state, 'away')
    assert.equal(p.cut, -1)
    for (let j = 0; j < 55; j++) walk(p, { ...input, x: 1 }, world, r.spoolM, dt)
  }
})
test('An unattended mender warns, cuts, and a two-second knot repairs the gap', () => {
  const { r, p, life, world } = scene()
  r.stir = 2
  life.actors = []
  for (let i = 0; i < 135; i++) walk(p, { ...input, x: 1 }, world, r.spoolM, dt)
  life.menders = [{ ...doorway, state: 'follow', time: 0, ry: 0, target: 0, freeze: 0 }]
  for (let i = 0; i < 180; i++) life.mend(input, dt, true)
  assert.equal(p.cut, -1)
  assert.equal(life.menders[0].state, 'warn')
  for (let i = 0; i < 250; i++) life.mend(input, dt, true)
  assert.equal(p.cut, 0)
  Object.assign(p, doorway)
  for (let i = 0; i <= THREAD.knotS * 60; i++) life.mend({ ...input, do: true }, dt, true)
  assert.equal(p.cut, -1)
})
test('A job from the loom loads, delivers, pays in its year and opens a ledger page', () => {
  const { r, p, life } = scene()
  const j = offersFor(sites, r)[0]
  act.accept(r, j)
  p.cart = true
  for (const stage of j.stages) {
    if (stage.site !== 42) Object.assign(p, { x: stage.x + 9, z: stage.z })
    for (let i = 0; i < 125; i++) work(life, dt, false, () => {})
  }
  assert.equal(r.job, null)
  assert.equal(r.stats.jobs, 1)
  assert.equal(r.purse[2], 60 + j.pay)
  assert.equal(r.purse[4], 24000)
  assert.equal(offersFor(sites, r)[2].type, 'reclaim')
})
test('Swearing stops nearby menders. Ignoring a rival loses the auction', () => {
  const { life, r, p } = scene()
  r.jobIndex = 1
  const j = offersFor(sites, r)[2]
  act.accept(r, j)
  j.twists = ['rival']
  r.stage = j.stages.findIndex((s) => s.kind === 'hold')
  const s = j.stages[r.stage]
  p.x = s.x + 10
  p.z = s.z
  r.aboard.witnesses = 2
  r.stageProgress = 22
  life.menders = [{ x: p.x + 12, z: p.z, freeze: 0 }]
  oath(life)
  assert.equal(life.menders[0].freeze, 6)
  let failed = false
  for (let i = 0; i < 155; i++) handleAuction(life, dt, () => (failed = true))
  assert.ok(failed)
})
test('Filing papers and selling later preserve ownership in the earlier year', () => {
  const { r } = scene()
  r.purse[2] = 100000
  const id = townAt(sites, r, 2).find((p) => askFor(r, 2, p)).id
  assert.ok(act.buy(sites, r, id))
  assert.ok(act.build(sites, r, id, 'school'))
  assert.equal(townAt(sites, r, 4)[id].state, 'disputed')
  assert.ok(act.paper(sites, r, 0))
  assert.ok(act.paper(sites, r, 0))
  const earlier = townAt(sites, r, 2)[id]
  const rent = rentOf(townAt(sites, r, 4)[id])
  const before = r.purse[4]
  act.jump(sites, r, 4)
  assert.equal(r.purse[4], before + rent)
  assert.ok(act.sell(sites, r, id))
  assert.equal(townAt(sites, r, 4)[id].state, 'wild')
  assert.equal(townAt(sites, r, 2)[id].state, 'mine')
  assert.equal(townAt(sites, r, 2)[id].price, earlier.price)
})
test('Chests only travel forward and coins stay local', () => {
  const { r } = scene()
  r.deeds.push({ plot: 0, era: 2, paper: 2, paid: 2000 })
  r.cart.push({ good: 'porcelain', old: false })
  assert.ok(act.bury(sites, r, 0))
  r.era = 1
  assert.equal(act.dig(sites, r, 0), 0)
  r.era = 4
  assert.equal(act.dig(sites, r, 0), 1)
  assert.ok(r.cart[0].old)
  const paid = act.trade(r, 0)
  assert.equal(paid, 240000)
  assert.equal(r.purse[2], 60)
})
test('Storage refused and a mid-job reload both retain the thread', () => {
  const { r, p } = scene()
  const s = makeSaves({
    setItem() {
      throw Error('blocked')
    },
  })
  act.accept(r, offersFor(sites, r)[0])
  r.thread = p
  r.score = 42
  s.saveRun(r)
  assert.equal(s.persistent, false)
  assert.deepEqual(s.loadRun(), JSON.parse(JSON.stringify(r)))
})

test('An oncoming vehicle cannot knock off a load in the first three seconds', () => {
  const { p, life } = scene(4)
  p.cart = true
  life.cargo = 1
  life.nextBus = Infinity
  const bus = { name: 'bus', x: p.x, z: p.z, ry: 0, large: true, age: 0, speed: 17, cart: true, near: 99 }
  life.actors = [bus]
  for (let i = 0; i < 180; i++) {
    bus.x = p.x
    bus.z = p.z
    life.traffic(dt)
  }
  assert.equal(life.drops.length, 0)
  for (let i = 0; i < 20; i++) {
    bus.x = p.x
    bus.z = p.z
    life.traffic(dt)
  }
  assert.equal(life.drops.length, 1)
})
test('A malformed backup cannot replace an existing run or add scores', () => {
  const ram = () =>
    makeSaves({
      setItem() {
        throw Error('blocked')
      },
    })
  const remote = ram(),
    local = ram()
  const r = newRun({ seed: 'home' })
  local.saveRun(r)
  remote.saveRun({ ...r, era: 99 })
  remote.addRun({ id: 'other', when: 2, score: 13 })
  assert.equal(local.importAll(remote.exportAll(), true).ok, false)
  assert.equal(local.loadRun().seed, 'home')
  assert.equal(local.runs().length, 0)
})

test('Menders leave after the final ledger entry and do not return at high stir', () => {
  const { r, p, life } = scene()
  r.stir = 5
  life.mend(input, dt, true)
  r.told.push(7)
  life.farewell = 2
  for (let i = 0; i < 240; i++) life.mend(input, dt, true)
  assert.equal(life.menders.length, 0)
  assert.equal(p.cut, -1)
})
