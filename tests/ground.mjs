import { loadMap } from './world.mjs'
import { newRun } from '../src/jobs/run.ts'
import { places, Street, dist } from '../src/world/map.ts'
import { wet, road } from '../src/world/world.js'
import { walk, start } from '../src/sim/walk.ts'
import { readFile } from 'node:fs/promises'
await loadMap()
const areas = JSON.parse(await readFile('public/world/areas.json', 'utf8'))
const results = []
for (const era of [1, 2, 4])
  for (const a of areas) {
    const r = newRun({ seed: 'maku-1412' })
    r.era = era
    const world = new Street(r),
      p = start()
    const targets = places().filter((s) => s.area === a.id)
    world.around(a.x, a.z)
    let initial
    for (let d = 0; !initial && d < 140; d++)
      for (let i = 0; i < 16; i++) {
        const x = a.x + Math.sin(i * 0.393) * d,
          z = a.z + Math.cos(i * 0.393) * d
        if (road(x, z) > 0 && world.pass(x, z)) {
          initial = { x, z }
          break
        }
      }
    Object.assign(p, initial)
    p.pins = [{ ...initial, m: 0 }]
    let pass = 0,
      total = 0,
      index = 0,
      last = initial
    for (let t = 0; t < 300; t++) {
      const to = targets[index % targets.length]
      if (dist(to, p) < 12 || t % 25 === 0) index++
      const stuck = t > 0 && dist(last, p) < 1
      const angle = stuck ? t * 2 : Math.atan2(to.x - p.x, to.z - p.z)
      last = { x: p.x, z: p.z }
      const input = { x: Math.sin(angle), z: Math.cos(angle), run: false, wind: true, do: false }
      for (let i = 0; i < 60; i++) walk(p, input, world, 2900, 1 / 60)
      const objects = world.things.filter((v) => dist(v, p) < 61)
      for (let j = 0; j < 40; j++)
        for (let i = 0; i < 40; i++) {
          const u = ((i - 19.5) * 16) / 9,
            v = (j - 19.5) * Math.sqrt(3)
          const x = p.x + (u + v) * Math.SQRT1_2,
            z = p.z + (v - u) * Math.SQRT1_2
          total++
          if (
            (wet(x, z) < -0.5 || road(x, z) > 0) &&
            !objects.some((o) => (o.x - x) ** 2 + (o.z - z) ** 2 < (o.r * 0.85) ** 2)
          )
            pass++
        }
    }
    results.push({
      year: [1412, 1586, 1905, 1978, 2026][era],
      quarter: a.id,
      walkable: Math.round((1000 * pass) / total) / 10,
    })
  }
console.table(results)
console.log('Average', results.reduce((n, r) => n + r.walkable, 0) / results.length)

if (results.some((r) => r.walkable < 70)) throw new Error('Ground coverage below 70%')
