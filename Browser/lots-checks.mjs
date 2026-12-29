import assert from 'node:assert/strict'
import {
  bluffLot,
  freshLots,
  hearthLot,
  isShelteredHouse,
  lotAdvance,
  lotApply,
  lotAvailable,
  lotBeds,
  lotBuilt,
  lotBuiltCount,
  lotBusy,
  lotCharterReady,
  lotDay,
  lotFishYield,
  lotFrozen,
  lotHallSite,
  lotIssue,
  lotNearWheat,
  lotNearestHub,
  lotNightFuel,
  lotOptions,
  lotPillars,
  lotPillarsDone,
  lotReplay,
  lotSawReserve,
  lotSeason,
  lotSites,
  lotTick,
  lotWalk,
  lotWinterForecast,
  lotYardYield,
  lotYearLength,
} from './client/src/year/longLots.ts'

function makeRunner(stockOverride = {}) {
  const g = freshLots()
  Object.assign(g.stock, stockOverride)
  const trace = { version: 1, base: structuredClone(g), orders: [] }
  const act = (at, action) => {
    const why = lotIssue(g, { at, action })
    assert.equal(why, null, `Expected ${action} at ${at} (${lotSites[at]?.name}) to succeed, got: ${why}`)
    assert.equal(lotApply(g, { at, action }), true)
    trace.orders.push({ at, action, time: g.time })
  }
  const tryAct = (at, action) => {
    if (lotIssue(g, { at, action })) return false
    assert.equal(lotApply(g, { at, action }), true)
    trace.orders.push({ at, action, time: g.time })
    return true
  }
  const step = n => lotAdvance(g, n)
  const waitUntil = (pred, max = 600) => {
    for (let i = 0; i < max; i++) {
      if (pred()) return true
      lotTick(g)
    }
    return pred()
  }
  const checkReplay = () => {
    const replayed = lotReplay(trace, g.time)
    assert.deepEqual(replayed, g, 'Exact lotReplay mismatch')
  }
  return { g, trace, act, tryAct, step, waitUntil, checkReplay }
}

// 1. Granary delivery-geography proof
{
  const { g, act, waitUntil, checkReplay } = makeRunner()
  const beforeMaple = lotWalk(g, 10) // Maple stand (-8.8, 3.9) -> Hearth
  const beforeCedar = lotWalk(g, 15) // Cedar ridge (-8.0, 8.1) -> Hearth
  assert.equal(lotNearestHub(g, 10), hearthLot)
  assert.ok(beforeMaple >= 7, `Expected long walk from Maple stand to Hearth, got ${beforeMaple}`)
  act(11, 'granary') // West terrace (-4.4, 3.9)
  assert.ok(waitUntil(() => g.plots[11].building === 'granary', 80))
  assert.equal(lotNearestHub(g, 10), 11)
  assert.equal(lotNearestHub(g, 15), 11)
  assert.ok(lotWalk(g, 10) < beforeMaple, `Expected Granary to cut Maple walk (${beforeMaple} -> ${lotWalk(g, 10)})`)
  assert.ok(lotWalk(g, 15) < beforeCedar, `Expected Granary to cut Cedar walk (${beforeCedar} -> ${lotWalk(g, 15)})`)
  act(10, 'cut')
  const job = lotBusy(g, 10)
  assert.equal(job.hub, 11, 'Worker should deliver to local Granary hub!')
  assert.equal(job.walk, lotWalk(g, 10))
  checkReplay()
}

// 2. Woodlot-fed Wood yard + Windbreak house + Clearing tradeoff
{
  const { g, act, waitUntil, checkReplay } = makeRunner({ planks: 8 })
  assert.equal(lotYardYield(g, 10), 3) // Maple stand adjacent to Cedar ridge (15)
  act(10, 'yard')
  assert.ok(waitUntil(() => g.plots[10].building === 'yard', 80))
  assert.equal(lotYardYield(g, 10), 3)

  // Windbreak test: House on Central terrace (12) is beside Birch rise (13), High woodlot (16), North ridge (17)!
  assert.equal(isShelteredHouse(g, 12), true)
  const fuelBefore = lotNightFuel(g)
  act(12, 'house') // Central terrace — sheltered beside woods! Brings beds 2 -> 4 (all 4 sheltered + windbreak!)
  assert.ok(waitUntil(() => lotBeds(g) === 4, 80))
  assert.equal(lotNightFuel(g), 1)
  assert.ok(lotNightFuel(g) < fuelBefore)

  // Clear Cedar ridge (15) -> Maple yard loses its adjacent standing wood!
  act(15, 'clear')
  assert.ok(waitUntil(() => g.plots[15].cleared, 120))
  assert.equal(lotYardYield(g, 10), 2, 'Clearing adjacent woodlot should drop Wood yard yield 3 -> 2')
  checkReplay()
}

// 3. Clay oven speed bonus beside wheat & Hold 4 grain
{
  const { g, act, waitUntil, checkReplay } = makeRunner({ logs: 12 })
  act(5, 'field') // West loam (-8.8, -0.3) (fertile: 14 grain)
  act(6, 'oven') // Lower meadow (-4.4, -0.3) (distance 4.4 <= 6.0 from West loam!)
  assert.ok(waitUntil(() => g.plots[5].building === 'field' && g.plots[6].building === 'oven', 80))
  assert.equal(lotNearWheat(g, 6), true)
  // Wait for harvest and first bake
  assert.ok(waitUntil(() => g.jobs.some(j => j.what === 'Baking'), 140))
  const bake = g.jobs.find(j => j.what === 'Baking')
  assert.equal(bake.work, 8, 'Oven beside wheat should bake in 8s instead of 18s')
  act(6, 'hold')
  assert.ok(waitUntil(() => !g.jobs.some(j => j.what === 'Baking') && g.stock.grain <= 5, 160))
  assert.ok(g.stock.grain >= 4, `Expected oven hold to preserve >=4 grain, got ${g.stock.grain}`)
  checkReplay()
}

// 4. Shoal cove & Stone wharf fishing boost + River Trade Barge freeze refund
{
  const { g, act, waitUntil, step, checkReplay } = makeRunner({ stone: 10, planks: 20 })
  assert.equal(lotFishYield(g, 1), 6) // West cove (shoal)
  assert.equal(lotFishYield(g, 2), 4) // River bend (non-shoal)
  act(2, 'wharf') // River bend (distance 4.4 <= 4.5 from West cove!)
  assert.ok(waitUntil(() => g.plots[2].building === 'wharf', 60))
  assert.equal(lotFishYield(g, 1), 7, 'Adjacent Stone wharf should boost West cove pier +1 fish (6 -> 7)')

  // Advance close to freeze (d = 276) and start loading a trade barge so freeze interrupts it before work finishes
  step(276 - lotDay(g))
  const planksBefore = g.stock.planks
  act(2, 'tradePlanks')
  assert.equal(g.stock.planks, planksBefore - 12)
  step(6) // crosses d = 280!
  assert.equal(lotFrozen(g), true)
  assert.equal(g.stock.planks, planksBefore, 'Interrupted river barge at freeze must refund exported planks!')
  assert.equal(g.tradesDone, 0)
  checkReplay()
}

// 5. Auto-saw ON by default + winter reserve protection + Quarry shoring
{
  const { g, act, waitUntil, step, checkReplay } = makeRunner({ logs: 14 })
  act(6, 'mill')
  assert.ok(waitUntil(() => g.plots[6].building === 'mill', 80))
  assert.equal(g.plots[6].autoSaw, true, 'Sawmill should enable Auto-saw by default')
  assert.ok(waitUntil(() => g.stock.planks >= 4, 80))
  checkReplay()

  // Separate check: in Autumn (d = 205), Auto-saw protects winter fuel reserve!
  const autumn = makeRunner({ logs: 20 })
  autumn.act(6, 'mill')
  assert.ok(autumn.waitUntil(() => autumn.g.plots[6].building === 'mill', 80))
  autumn.step(205 - lotDay(autumn.g))
  assert.equal(lotSeason(autumn.g), 2)
  autumn.g.stock.planks = 0
  autumn.g.stock.logs = lotSawReserve(autumn.g) // exactly at reserve, NOT reserve + 2
  autumn.step(30)
  assert.equal(autumn.g.stock.planks, 0, 'Auto-saw must not burn logs below winter reserve')

  // Quarry shoring test
  const quarry = makeRunner({ planks: 14 })
  quarry.act(bluffLot, 'quarry')
  assert.ok(quarry.waitUntil(() => quarry.g.plots[bluffLot].building === 'quarry', 100))
  quarry.act(bluffLot, 'brace')
  assert.ok(quarry.waitUntil(() => quarry.g.jobs.some(j => j.what === 'Shored quarrying'), 60))
  const qj = quarry.g.jobs.find(j => j.what === 'Shored quarrying')
  assert.equal(qj.gain.stone, 6)
  assert.equal(qj.cost.planks, 4)
  quarry.checkReplay()
}

// Helper for scripted settlement expansion toward distinct Charter routes
function playToCharter(mode) {
  const { g, act, tryAct, waitUntil, checkReplay } = makeRunner()
  let ticks = 0
  const maxTicks = 2200

  while (!g.celebrated && ticks < maxTicks) {
    // Wait for all 3 pillars & 12 neighbors before hosting charter in 'all3' mode!
    if (lotCharterReady(g) && (mode !== 'all3' || (g.population === 12 && lotPillarsDone(g) === 3))) {
      act(lotHallSite(g), 'charter')
      break
    }

    // Welcome neighbors whenever beds & food allow!
    if (!lotFrozen(g) && g.population < (mode === 'all3' ? 12 : 10) && lotBeds(g) >= g.population + 2) {
      if (!tryAct(hearthLot, 'inviteBread')) tryAct(hearthLot, 'invite')
    }

    // Basic gathering early on if needed
    if (!lotBuilt(g, 'mill') && !lotBusy(g, 7)) {
      if (!tryAct(7, 'mill')) {
        if (g.stock.logs < 5) tryAct(13, 'cut')
      }
    }
    if (!lotBuilt(g, 'yard') && !lotBusy(g, 10)) {
      if (!tryAct(10, 'yard') && g.stock.logs < 5) tryAct(13, 'cut')
    }
    if (!lotBuilt(g, 'pier') && !lotBusy(g, 1)) {
      tryAct(1, 'pier')
    }
    if (!lotBuilt(g, 'granary') && !lotBusy(g, 12) && (mode === 'farmstead' || mode === 'all3')) {
      tryAct(12, 'granary')
    }

    // Route-specific buildings
    if (mode === 'farmstead' || mode === 'all3') {
      if (lotBuiltCount(g, 'field') < 2 && lotSeason(g) <= 1) {
        if (!g.plots[5].building && !lotBusy(g, 5)) tryAct(5, 'field')
        else if (!g.plots[9].building && !lotBusy(g, 9)) tryAct(9, 'field')
      }
      if (!lotBuilt(g, 'oven') && lotBuilt(g, 'field') && !lotBusy(g, 6)) {
        tryAct(6, 'oven')
      }
    }

    if (mode === 'wharf' || mode === 'all3') {
      // Second pier on East cove (4) for abundant food!
      if (lotBuiltCount(g, 'pier') < 2 && !g.plots[4].building && !lotBusy(g, 4)) {
        tryAct(4, 'pier')
      }
      if (!lotBuilt(g, 'quarry') && !lotBusy(g, bluffLot)) {
        tryAct(bluffLot, 'quarry')
      }
      if (!lotBuilt(g, 'wharf') && !lotBusy(g, 2)) {
        tryAct(2, 'wharf')
      }
      if (lotBuilt(g, 'wharf') && g.tradesDone < 2 && !lotBusy(g, 2) && !lotFrozen(g)) {
        if (!tryAct(2, 'tradeStone')) {
          if (!tryAct(2, 'tradePlanks')) tryAct(2, 'tradeFood')
        }
      }
    }

    // Build houses up to needed beds (10 for farmstead/wharf -> 4 houses, 12 for all3 -> 5 houses!)
    const targetBeds = mode === 'all3' ? 12 : 10
    if (lotBeds(g) + 2 * g.jobs.filter(j => j.plan === 'house').length < targetBeds) {
      const houseSlots = [11, 8, 13, 14, 16, 17, 6, 9, 5, 12]
      for (const s of houseSlots) {
        if (g.plots[s].building || lotBusy(g, s)) continue
        if (lotSites[s].terrain === 'woods' && !g.plots[s].cleared) continue
        if ((mode === 'farmstead' || mode === 'all3') && [5, 6, 9, 12].includes(s)) continue
        if (tryAct(s, 'house')) break
      }
    }

    // Clear extra upland plots when needed for houses / Parish hall (keeping Maple/Cedar woods intact!)
    if (!lotFrozen(g)) {
      const openCount = lotSites.filter((s, idx) => (s.terrain === 'land' || g.plots[idx].cleared) && !g.plots[idx].building && !lotBusy(g, idx)).length
      if (openCount < 2) {
        for (const w of [13, 14, 17, 16]) {
          if (lotSites[w].terrain === 'woods' && !g.plots[w].cleared && !g.plots[w].building && !lotBusy(g, w)) {
            if (tryAct(w, 'clear')) break
          }
        }
      }
    }

    // Manual wood/fish help early if stocks dip
    if (!lotFrozen(g) && g.stock.logs < 8 && lotAvailable(g) > 0) {
      for (const w of [13, 14, 15, 16, 17]) {
        if (tryAct(w, 'cut')) break
      }
    }
    if (!lotFrozen(g) && g.stock.food < 12 && lotAvailable(g) > 0) {
      tryAct(4, 'fish')
    }

    // Raise the Parish hall on a different open lot per route!
    const hallTargets = mode === 'farmstead' ? [13, 14, 17, 16] : mode === 'wharf' ? [5, 6, 12, 11] : [16, 17, 14, 13]
    if (!lotBuilt(g, 'hall') && !g.jobs.some(j => j.plan === 'hall') && g.population >= 8) {
      for (const h of hallTargets) {
        if ((lotSites[h].terrain === 'land' || g.plots[h].cleared) && !g.plots[h].building && !lotBusy(g, h)) {
          if (tryAct(h, 'hall')) break
        }
      }
    }

    lotTick(g)
    ticks++
  }

  assert.ok(g.celebrated > 0, `Route ${mode} failed to charter within ${maxTicks}s (pop=${g.population}, beds=${lotBeds(g)}, pillars=${JSON.stringify(lotPillars(g))}, stock=${JSON.stringify(g.stock)})`)
  checkReplay()
  return { g, act, waitUntil, checkReplay }
}

// 6. Three genuinely distinct winning Parish Charter builds!
{
  const farm = playToCharter('farmstead')
  assert.equal(lotBuilt(farm.g, 'quarry'), false, 'Farmstead route must win with ZERO Quarry!')
  assert.equal(lotBuilt(farm.g, 'wharf'), false, 'Farmstead route must win with ZERO Stone wharf!')
  assert.equal(farm.g.tradesDone, 0, 'Farmstead route must win with ZERO barges!')
  assert.ok(farm.g.arrival.pillars.includes('harvest'))
  assert.ok(farm.g.arrival.pillars.includes('parish'))

  const wharf = playToCharter('wharf')
  assert.equal(lotBuilt(wharf.g, 'field'), false, 'Wharf route must win with ZERO Wheat fields!')
  assert.equal(lotBuilt(wharf.g, 'oven'), false, 'Wharf route must win with ZERO Clay oven!')
  assert.ok(wharf.g.arrival.pillars.includes('wharf'))
  assert.ok(wharf.g.arrival.pillars.includes('parish'))

  const grand = playToCharter('all3')
  assert.equal(grand.g.population, 12, 'Grand route should settle all 12 neighbors!')
  assert.equal(lotPillarsDone(grand.g), 3, 'Grand route should complete all 3 Charter pillars!')

  // Arrival snapshot immutability through Keep tending + winter + dismantle!
  const snap = structuredClone(grand.g.arrival)
  const houseIdx = grand.g.plots.findIndex(p => p.building === 'house')
  if (houseIdx >= 0) grand.act(houseIdx, 'remove')
  lotAdvance(grand.g, 420)
  assert.deepEqual(grand.g.arrival, snap, 'Arrival snapshot must never mutate during Keep tending!')
}

// 7. Winter forecast truthfulness & safe sleep
{
  const { g, act, step, waitUntil } = makeRunner({ food: 40, logs: 30, planks: 8 })
  act(6, 'house')
  assert.ok(waitUntil(() => lotBeds(g) === 4, 80))
  step(282 - lotDay(g))
  assert.equal(lotFrozen(g), true)
  const forecast = lotWinterForecast(g)
  assert.equal(forecast.hardNights, 0)
  assert.equal(forecast.canSleep, true)
  const rem = lotYearLength - lotDay(g)
  lotAdvance(g, rem)
  assert.deepEqual(g.stock, forecast.stock, 'lotWinterForecast stock must match exact thaw result!')
  assert.equal(g.lastHard, 0)
}

// 8. 30 randomized exploratory runs + exact lotReplay determinism
{
  let seed = 42026
  const nextRand = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 0x100000000
  }
  for (let run = 0; run < 30; run++) {
    const { g, tryAct, checkReplay } = makeRunner()
    for (let t = 0; t < 450; t++) {
      if (t % 7 === 0) {
        const at = Math.floor(nextRand() * lotSites.length)
        const opts = lotOptions(g, at)
        if (opts.length) {
          const action = opts[Math.floor(nextRand() * opts.length)]
          tryAct(at, action)
        }
      }
      lotTick(g)
      for (const [k, v] of Object.entries(g.stock)) {
        assert.ok(Number.isInteger(v) && v >= 0, `Negative or non-integer stock ${k}=${v} in run ${run} at t=${t}`)
      }
      assert.ok(g.jobs.length <= g.population, `More jobs than population in run ${run}`)
    }
    checkReplay()
  }
}

console.log('Level 4 (The long lots) checks passed: spatial Granary hubs, woodlot-fed yards, windbreaks, 3 distinct Charter routes, winter forecast, and 30 deterministic replay runs.')
