import assert from 'node:assert/strict'
import { foodWorkStatus } from './client/src/year/headland.ts'
import { approach, followApproach, landingSpot, terraceShoreZ } from './client/src/year/coast.ts'
import {
  bluffLot,
  charterStamp,
  freshLots,
  housingProgress,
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
  lotClearImpact,
  lotDay,
  lotDismantlePreview,
  lotFishYield,
  lotFrozen,
  lotGranaryPreview,
  lotHallSite,
  lotHouseHeatPreview,
  lotIssue,
  lotNearWheat,
  lotNearestHub,
  lotNeeds,
  lotNightFuel,
  lotOptions,
  lotPierPreview,
  lotPillars,
  lotPillarsDone,
  lotReplay,
  lotSalvage,
  lotSawReserve,
  lotSeason,
  lotSites,
  lotTick,
  lotWalk,
  lotWinterForecast,
  lotYardYield,
  lotYearLength,
  needsDriftwoodFallback,
} from './client/src/year/longLots.ts'

// Every worker, including the last row at full population, should start
// on dry ground. Check the way to each site before the final pier step.
for (let id = 0; id < 12; id++) {
  const start = landingSpot(id, false)
  for (const site of lotSites) {
    const path = approach(site, false)
    for (let step = 0; step <= 40; step++) {
      const p = followApproach(start, path, step / 40)
      assert.ok(p.z > terraceShoreZ(p.x) + 0.3, site.name)
      if (step === 40) {
        assert.ok(Math.abs(p.x - site.x) < 0.001)
        if (site.z >= -1) assert.ok(p.z < site.z - 1)
      }
    }
  }
}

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

  // Clear impact preview reports affected yard AND windbreak house loss before committing!
  const cedarImp = lotClearImpact(g, 15)
  assert.equal(cedarImp.yards.length, 1)
  assert.equal(cedarImp.yards[0].site, 10)
  assert.equal(cedarImp.yards[0].before, 3)
  assert.equal(cedarImp.yards[0].after, 2)

  // Clear Cedar ridge (15) -> Maple yard loses its adjacent standing wood!
  act(15, 'clear')
  assert.ok(waitUntil(() => g.plots[15].cleared, 120))
  assert.equal(lotYardYield(g, 10), 2, 'Clearing adjacent woodlot should drop Wood yard yield 3 -> 2')

  // Verify windbreak loss detection when a house has only ONE adjacent woodlot left
  const wb = makeRunner({ planks: 4 })
  wb.act(5, 'house') // West loam (-8.8, -0.3) -> adjacent ONLY to Maple stand (10, dist 4.2)!
  assert.ok(wb.waitUntil(() => wb.g.plots[5].building === 'house', 80))
  const mapleImp = lotClearImpact(wb.g, 10)
  assert.deepEqual(mapleImp.windbreakHouses, [5], 'Clearing Maple stand must warn that West loam house loses windbreak')
  checkReplay()
}

// 2b. Phase 1 Round 40: Pending-aware previews, house windbreak cap, & exact dismantle consequences!
{
  const prevTest = makeRunner({ logs: 20, planks: 20, food: 20 })
  prevTest.act(5, 'field') // West loam (pending)
  assert.equal(lotNearWheat(prevTest.g, 6, true), true, 'Oven preview must recognize pending nearby wheat field')
  const beforeGran = lotGranaryPreview(prevTest.g, 12).helped
  prevTest.act(11, 'granary') // West terrace (pending)
  const afterGran = lotGranaryPreview(prevTest.g, 12).helped
  assert.ok(afterGran < beforeGran, `Pending granary should lower 2nd granary impact (${beforeGran} -> ${afterGran})`)
  const h1 = lotHouseHeatPreview(prevTest.g, 12) // Central terrace beside woods -> saves 2 (beds) + 1 (windbreak) = 3!
  assert.equal(h1.fuelSaved, 3)
  assert.equal(h1.windbreakActive, true)
  prevTest.act(12, 'house') // pending sheltered house #1
  prevTest.act(8, 'house') // pending sheltered house #2 (East meadow beside Birch rise!)
  const h3 = lotHouseHeatPreview(prevTest.g, 9) // East loam beside Pine stand -> 2-house windbreak cap reached & min fuel!
  assert.equal(h3.windbreakCapped, true, '3rd sheltered house preview must respect 2-house windbreak cap including pending houses')
  assert.equal(h3.fuelSaved, 0)
  prevTest.checkReplay()

  const dis = makeRunner({ logs: 30, planks: 12, food: 4 })
  dis.act(1, 'pier')
  dis.act(5, 'field')
  dis.act(9, 'field')
  dis.act(6, 'oven')
  assert.ok(dis.waitUntil(() => dis.g.plots[1].building === 'pier' && dis.g.plots[6].building === 'oven', 80))
  dis.act(1, 'pause')
  dis.act(11, 'granary')
  assert.ok(dis.waitUntil(() => dis.g.plots[11].building === 'granary' && dis.g.totalBread >= 24, 300))
  const pierD = lotDismantlePreview(dis.g, 1)
  assert.equal(pierD.pierYield, 6)
  assert.deepEqual(pierD.salvage, lotSalvage('pier', dis.g, 1))
  const fieldD = lotDismantlePreview(dis.g, 5)
  assert.equal(fieldD.losesHarvestPillar, true, 'Dismantling 2nd field after earning Granary & Bakery must warn of losing pillar')
  assert.equal(fieldD.fieldsAfter, 1)
  assert.equal(fieldD.ovenLosesSpeed, true, 'Dismantling West loam field must warn Lower meadow oven loses 2x speed')
  const granD = lotDismantlePreview(dis.g, 11)
  assert.ok(granD.lotsLengthened > 0)
  assert.equal(granD.losesHarvestPillar, true)
  // Pier can be dismantled even in Winter!
  dis.step(281 - lotDay(dis.g))
  assert.equal(lotFrozen(dis.g), true)
  assert.ok(lotOptions(dis.g, 1).includes('remove'), 'Pier should be dismantlable in winter to prep cove for Wharf')
  dis.checkReplay()
}

// A pier frees up orders, but won't always beat a hand catch before the ice.
{
  const east = freshLots('headland')
  east.time = 242
  east.stock.logs = 10
  east.stock.food = 14
  for (const delay of [0, 1]) {
    const g = structuredClone(east)
    g.time += delay
    assert.deepEqual(lotPierPreview(g, 2), { interval: 32, afterThaw: !!delay })
    assert.equal(lotIssue(g, { at: 2, action: 'fish' }), null)
    assert.ok(lotApply(g, { at: 2, action: 'pier' }))
    lotAdvance(g, 285 - g.time)
    assert.equal(g.stock.food, delay ? 14 : 18)
  }
  east.catchLeft = 0
  assert.equal(lotPierPreview(east, 2).afterThaw, true)
  east.time = 199
  assert.equal(lotPierPreview(east, 2).afterThaw, false)

  const west = freshLots()
  west.time = 237
  west.stock.planks = 20
  west.stock.stone = 20
  west.stock.logs = 20
  assert.equal(lotPierPreview(west, 1).afterThaw, true)
  assert.ok(lotApply(west, { at: 6, action: 'granary' }))
  assert.deepEqual(lotPierPreview(west, 1), { interval: 32, afterThaw: false })

  const eddy = freshLots('rapids')
  const { interval } = lotPierPreview(eddy, 1)
  assert.ok(lotApply(eddy, { at: 1, action: 'pier' }))
  lotAdvance(eddy, 24)
  assert.equal(lotBusy(eddy, 1)?.what, 'Fishing')
  lotAdvance(eddy, interval - 1)
  assert.ok(!lotBusy(eddy, 1))
  lotTick(eddy)
  assert.equal(lotBusy(eddy, 1)?.what, 'Fishing')
}

// The winter target in the HUD isn't the point where producers restart.
// Check both sides of that boundary, including the extra Sault convoy buffer.
for (const [map, people, target] of [[false, 4, 28], [false, 10, 44], ['headland', 10, 44], ['rapids', 10, 46]]) {
  for (const [at, building] of [[7, 'oven'], [1, 'pier']]) {
    const g = freshLots(map)
    g.population = people
    g.plots[at].building = building
    Object.assign(g.stock, { food: target, logs: 4, grain: 2 })
    lotTick(g)
    assert.equal(lotBusy(g, at), undefined)
    assert.match(foodWorkStatus(g, at), new RegExp('below ' + target + ' food'))
    g.stock.food--
    lotTick(g)
    assert.ok(lotBusy(g, at))
    g.stock.food += 14 // a shipment shouldn't disguise the active trip
    assert.match(foodWorkStatus(g, at), /s left/)
  }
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
  const held = structuredClone(g)
  held.stock.food = 10 // isolate the hold policy from the food target
  assert.match(foodWorkStatus(held, 6), /Holding 4 grain/)
  checkReplay()

  // Oven winter heating-log protection: in Winter with food >= population and logs <= winterLogs, oven must NOT burn heating logs!
  const winterOven = makeRunner({ food: 12, logs: 20, grain: 14, planks: 4 })
  winterOven.act(6, 'oven')
  winterOven.act(12, 'house') // sheltered: 1 log/night = 4 winter logs
  assert.ok(winterOven.waitUntil(() => lotBuilt(winterOven.g, 'oven') && lotBeds(winterOven.g) === 4, 80))
  winterOven.step(281 - lotDay(winterOven.g)) // Winter!
  winterOven.g.stock.food = 12 // >= population (4), < targetFood (28)
  winterOven.g.stock.logs = lotNeeds(winterOven.g).winterLogs // exactly 4 heating logs
  winterOven.g.stock.grain = 14
  winterOven.step(20)
  assert.equal(winterOven.g.stock.logs, 4, 'Oven must not burn winter heating logs when food already covers a night')
  assert.match(foodWorkStatus(winterOven.g, 6), /heating/)
  // Conversely, when food drops below population (< 4), oven STILL bakes to avert hunger!
  winterOven.g.stock.food = 2
  assert.ok(winterOven.waitUntil(() => winterOven.g.jobs.some(j => j.what === 'Baking'), 20), 'Oven must still bake when food is critically low')
}

// 4. Shoal cove, Stone wharf fishing boost and the last possible run before freeze.
{
  const { g, act, waitUntil, step, checkReplay } = makeRunner({ stone: 10, planks: 20, food: 20 })
  assert.equal(lotFishYield(g, 1), 6) // West cove (shoal)
  assert.equal(lotFishYield(g, 2), 4) // River bend (non-shoal)
  act(2, 'wharf') // River bend (distance 4.4 <= 4.5 from West cove!)
  assert.equal(lotFishYield(g, 1), 6, 'Pending wharf has no effect yet')
  assert.equal(lotFishYield(g, 1, true), 7, 'Pier preview includes ordered wharf')
  assert.ok(waitUntil(() => g.plots[2].building === 'wharf', 60))
  assert.equal(lotFishYield(g, 1), 7, 'Adjacent Stone wharf should boost West cove pier +1 fish (6 -> 7)')

  step(280 - lotWalk(g, 2) - 14 - lotDay(g))
  const late = structuredClone(g)
  lotTick(late)
  const planksBefore = late.stock.planks
  assert.match(lotIssue(late, { at: 2, action: 'tradePlanks' }), /before freeze/)
  assert.equal(lotApply(late, { at: 2, action: 'tradePlanks' }), false)
  assert.equal(late.stock.planks, planksBefore)
  act(2, 'tradePlanks')
  step(290 - lotDay(g))
  assert.equal(lotFrozen(g), true)
  assert.equal(g.tradesDone, 1)
  checkReplay()
}

{
  const { g, act, step, checkReplay } = makeRunner()
  step(99)
  for (const at of [1, 2, 3, 4]) act(at, 'fish')
  step(1)
  for (const at of [1, 2, 3, 4]) act(at, 'cancel')
  assert.equal(g.catchLeft, 20, 'Last season’s catch cannot inflate this season’s quota')
  act(1, 'fish')
  step(1)
  act(1, 'cancel')
  assert.equal(g.catchLeft, 20, 'A same-season cancellation does restore fish')
  step(280 - lotWalk(g, 1) - 10 - lotDay(g))
  assert.equal(lotIssue(g, { at: 1, action: 'fish' }), null)
  step(1)
  assert.match(lotIssue(g, { at: 1, action: 'fish' }), /before freeze/)
  checkReplay()
}

{
  const { g, act, step, checkReplay } = makeRunner()
  act(1, 'pier')
  step(50)
  act(1, 'pause')
  step(208)
  act(1, 'pause')
  step(22)
  assert.equal(lotBusy(g, 1)?.what, 'Fishing')
  assert.deepEqual(lotOptions(g, 1), [], 'Wait for returning crew before ice fishing or removal')
  step(4)
  assert.deepEqual(lotOptions(g, 1), ['ice', 'remove'])
  checkReplay()
}

{
  const { g, act, step, checkReplay } = makeRunner({ logs: 12 })
  act(15, 'yard')
  const forecast = lotYardYield(g, 10, true)
  act(10, 'yard')
  step(42)
  assert.equal(forecast, 2)
  assert.equal(lotYardYield(g, 10), forecast)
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

// 5b. Blocker 1 regression: Timber dead-end recovery via slow driftwood (all cleared / last grove busy / yard removed)
{
  // Exact Dev Lead repro: clear all 6 woodlots, advance to 800, recover to normal production via driftwood!
  const { g, act, tryAct, step, waitUntil, checkReplay } = makeRunner()
  for (const w of [10, 13, 14, 15]) act(w, 'clear')
  step(40)
  for (const w of [16, 17]) act(w, 'clear')
  step(760) // now t = 800!
  assert.equal(needsDriftwoodFallback(g), true, 'All woodlots cleared must enable driftwood fallback')
  assert.ok(lotOptions(g, hearthLot).includes('driftwood'), 'Hearth landing must expose driftwood when stranded')
  // Wait for any active rescue jobs to settle, then gather driftwood until we can build a Sawmill (5 logs) & Wheat field (2 logs)!
  for (let i = 0; i < 600 && !lotBuilt(g, 'mill'); i++) {
    if (g.stock.logs >= 5 && !lotBusy(g, 7)) tryAct(7, 'mill')
    else if (!lotBusy(g, hearthLot)) tryAct(hearthLot, 'driftwood')
    lotTick(g)
  }
  assert.equal(lotBuilt(g, 'mill'), true, 'Stranded village must recover via driftwood to build Sawmill!')
  for (let i = 0; i < 300 && !lotBuilt(g, 'field'); i++) {
    if (lotSeason(g) <= 1 && g.stock.logs >= 2 && !lotBusy(g, 5)) tryAct(5, 'field')
    else if (!lotBusy(g, hearthLot)) tryAct(hearthLot, 'driftwood')
    lotTick(g)
  }
  assert.equal(lotBuilt(g, 'field'), true, 'Stranded village must recover via driftwood into normal farm production!')
  checkReplay()

  // Edge case A: last standing woodlot under construction (yard building) -> driftwood available immediately
  const busyLast = makeRunner({ logs: 10 })
  for (const w of [10, 13, 14, 15]) busyLast.act(w, 'clear')
  busyLast.step(40)
  busyLast.act(16, 'clear')
  busyLast.step(40)
  busyLast.act(17, 'yard') // last woodlot busy under construction!
  assert.equal(needsDriftwoodFallback(busyLast.g), true)
  assert.ok(lotOptions(busyLast.g, hearthLot).includes('driftwood'))
  // Once yard finishes, driftwood hides; when yard is dismantled, driftwood reappears immediately!
  assert.ok(busyLast.waitUntil(() => lotBuilt(busyLast.g, 'yard'), 80))
  assert.equal(needsDriftwoodFallback(busyLast.g), false)
  busyLast.act(17, 'remove')
  assert.equal(needsDriftwoodFallback(busyLast.g), true, 'Removing last wood yard with other woods cleared must restore driftwood fallback')
  busyLast.checkReplay()
}

// 5c. Blocker 3 regression: Warm Parish cannot certify empty land (Game Designer 536s shortcut fails!)
{
  // Survive Year 1 Winter with 4 founders and ZERO houses -> warmWinters = 1, parishWarmWinters = 0!
  const r = makeRunner({ food: 40, logs: 50, planks: 30, stone: 26 })
  r.act(2, 'wharf')
  assert.ok(r.waitUntil(() => lotBuilt(r.g, 'wharf'), 60))
  r.act(2, 'tradeStone')
  assert.ok(r.waitUntil(() => r.g.tradesDone === 1, 60))
  r.act(2, 'tradeStone')
  assert.ok(r.waitUntil(() => r.g.tradesDone === 2, 60))
  // Pass Year 1 Winter with 0 houses and 4 founders!
  r.step(lotYearLength - lotDay(r.g) + 2)
  assert.equal(r.g.winters, 1)
  assert.equal(r.g.warmWinters, 1, 'Year 1 had 4 warm nights with 4 founders')
  assert.equal(r.g.parishWarmWinters, 0, 'Empty-land winter with 4 founders must NOT earn Warm Parish!')
  // Rush 4 houses + Parish hall + 3 invites in Year 2 Spring!
  r.act(6, 'house')
  r.act(8, 'house')
  r.act(5, 'house')
  r.act(9, 'house')
  assert.ok(r.waitUntil(() => lotBeds(r.g) === 10, 80))
  r.act(12, 'hall')
  assert.ok(r.waitUntil(() => lotBuilt(r.g, 'hall'), 80))
  r.act(hearthLot, 'invite')
  r.act(hearthLot, 'invite')
  r.act(hearthLot, 'invite')
  assert.equal(r.g.population, 10)
  // Wharf pillar is done (1/2), Warm Parish MUST be false, Charter MUST be rejected!
  const warmPillar = lotPillars(r.g).find(p => p.key === 'parish')
  assert.equal(warmPillar.done, false, 'Warm Parish must require sheltering 10+ through 4 warm winter nights!')
  assert.equal(lotPillarsDone(r.g), 1)
  assert.match(lotIssue(r.g, { at: 12, action: 'charter' }), /Complete 2 of 3 Charter pillars/)
  r.act(6, 'remove')
  assert.match(lotIssue(r.g, { at: 12, action: 'charter' }), /8\/10 beds/)
  r.checkReplay()
}
// Helper for scripted settlement expansion toward distinct Charter routes
function playToCharter(mode) {
  const { g, act, tryAct, waitUntil, checkReplay } = makeRunner()
  let ticks = 0
  const maxTicks = 2400

  while (!g.celebrated && ticks < maxTicks) {
    // Wait for route-intended pillars before hosting charter!
    const doneKeys = lotPillars(g).filter(p => p.done).map(p => p.key)
    const routeMet =
      mode === 'all3'
        ? g.population === 12 && doneKeys.length === 3
        : mode === 'bakery_wharf'
          ? doneKeys.includes('harvest') && doneKeys.includes('wharf')
          : true
    if (lotCharterReady(g) && routeMet) {
      act(lotHallSite(g), 'charter')
      break
    }

    // Keep the bakery + wharf proof independent of Warm Parish, even if the first winter is perfect.
    const welcomeLimit = mode === 'all3' ? 12 : mode === 'bakery_wharf' && !g.winters ? 8 : 10
    if (!lotFrozen(g) && g.population < welcomeLimit && lotBeds(g) >= g.population + 2) {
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
    if (!lotBuilt(g, 'granary') && !lotBusy(g, 12) && (mode === 'farmstead' || mode === 'bakery_wharf' || mode === 'all3')) {
      tryAct(12, 'granary')
    }

    // Route-specific buildings
    if (mode === 'farmstead' || mode === 'bakery_wharf' || mode === 'all3') {
      if (lotBuiltCount(g, 'field') < 2 && lotSeason(g) <= 1) {
        if (!g.plots[5].building && !lotBusy(g, 5)) tryAct(5, 'field')
        else if (!g.plots[9].building && !lotBusy(g, 9)) tryAct(9, 'field')
      }
      if (!lotBuilt(g, 'oven') && lotBuilt(g, 'field') && !lotBusy(g, 6)) {
        tryAct(6, 'oven')
      }
    }

    if (mode === 'wharf' || mode === 'bakery_wharf' || mode === 'all3') {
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

    // Build houses up to needed beds (10 for 10-neighbor routes -> 4 houses, 12 for all3 -> 5 houses!)
    const targetBeds = mode === 'all3' ? 12 : 10
    if (lotBeds(g) + 2 * g.jobs.filter(j => j.plan === 'house').length < targetBeds) {
      const houseSlots = [11, 8, 13, 14, 16, 17, 6, 9, 5, 12]
      for (const s of houseSlots) {
        if (g.plots[s].building || lotBusy(g, s)) continue
        if (lotSites[s].terrain === 'woods' && !g.plots[s].cleared) continue
        if ((mode === 'farmstead' || mode === 'bakery_wharf' || mode === 'all3') && [5, 6, 9, 12].includes(s)) continue
        if (tryAct(s, 'house')) break
      }
    }

    // Clear extra upland plots ONLY when needed (wharf route fits in the 8 starting open lots with 0 clearing!)
    if (!lotFrozen(g) && mode !== 'wharf') {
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

// 6. Four genuinely distinct winning Parish Charter builds!
{
  const bw = playToCharter('bakery_wharf')
  assert.ok(bw.g.arrival.pillars.includes('harvest'))
  assert.ok(bw.g.arrival.pillars.includes('wharf'))
  assert.equal(bw.g.parishWarmWinters, 0, 'Bakery + Wharf route must win without waiting for a 10-person winter!')

  const farm = playToCharter('farmstead')
  assert.equal(lotBuilt(farm.g, 'quarry'), false, 'Farmstead route must win with ZERO Quarry!')
  assert.equal(lotBuilt(farm.g, 'wharf'), false, 'Farmstead route must win with ZERO Stone wharf!')
  assert.equal(farm.g.tradesDone, 0, 'Farmstead route must win with ZERO barges!')
  assert.equal(farm.g.parishWarmWinters >= 1, true, 'Farmstead + Warm Parish must shelter 10+ through 4 warm nights!')
  assert.ok(farm.g.arrival.pillars.includes('harvest'))
  assert.ok(farm.g.arrival.pillars.includes('parish'))

  const wharf = playToCharter('wharf')
  assert.equal(lotBuilt(wharf.g, 'field'), false, 'Wharf route must win with ZERO Wheat fields!')
  assert.equal(lotBuilt(wharf.g, 'oven'), false, 'Wharf route must win with ZERO Clay oven!')
  assert.equal(wharf.g.parishWarmWinters >= 1, true, 'Wharf + Warm Parish must shelter 10+ through 4 warm nights!')
  assert.equal(wharf.g.arrival.woodsKept, 5, 'Wharf + Warm Parish route must win with 0 woodlots cleared (5 standing woodlots kept)!')
  assert.ok(wharf.g.arrival.pillars.includes('wharf'))
  assert.ok(wharf.g.arrival.pillars.includes('parish'))

  const grand = playToCharter('all3')
  assert.equal(housingProgress(freshLots()), '2/10 housed')
  assert.equal(housingProgress(grand.g), '12 housed')
  assert.equal(charterStamp(grand.g), 'Granary & Bakery · River Trade Wharf · Warm Parish')
  assert.equal(grand.g.population, 12, 'Grand route should settle all 12 neighbors!')
  assert.equal(lotPillarsDone(grand.g), 3, 'Grand route should complete all 3 Charter pillars!')
  const extraTrades = structuredClone(grand.g)
  extraTrades.tradesDone = 3
  assert.match(lotPillars(extraTrades).find(p => p.key === 'wharf').detail, /2\/2 barge shipments/, 'Charter goal caps displayed barge shipments at 2/2')
  assert.equal(extraTrades.tradesDone, 3, 'Underlying wharf shipment count stays uncapped')

  // Arrival snapshot immutability through Keep tending + winter + dismantle!
  const snap = structuredClone(grand.g.arrival)
  const houseIdx = grand.g.plots.findIndex(p => p.building === 'house')
  if (houseIdx >= 0) grand.act(houseIdx, 'remove')
  lotAdvance(grand.g, 420)
  assert.deepEqual(grand.g.arrival, snap, 'Arrival snapshot must never mutate during Keep tending!')
  assert.equal(charterStamp(grand.g), 'Granary & Bakery · River Trade Wharf · Warm Parish')
}

// 7. Blocker 4 regression: Winter countdown anchored at 280s & future-only winter forecast after recovery!
{
  const { g, act, step, waitUntil } = makeRunner({ food: 40, logs: 30, planks: 8 })
  act(6, 'house')
  assert.ok(waitUntil(() => lotBeds(g) === 4, 80))

  // Check exact countdowns at every winter boundary!
  step(279 - lotDay(g))
  assert.equal(lotNeeds(g).until, 1, 'At d=279, freeze is 1s away')
  step(1) // d = 280!
  assert.equal(lotFrozen(g), true)
  assert.equal(lotNeeds(g).until, 30, 'At d=280, first winter night (310) must be 30s away!')
  assert.equal(lotNeeds(g).nights, 4)

  const forecast = lotWinterForecast(g)
  assert.equal(forecast.hardNights, 0)
  assert.equal(forecast.pastHardNights, 0)
  assert.equal(forecast.canSleep, true)

  step(29) // d = 309
  assert.equal(lotNeeds(g).until, 1)
  step(1) // d = 310
  assert.equal(lotNeeds(g).until, 30)
  assert.equal(lotNeeds(g).nights, 3)
  step(30) // d = 340
  assert.equal(lotNeeds(g).until, 30)
  assert.equal(lotNeeds(g).nights, 2)
  step(30) // d = 370
  assert.equal(lotNeeds(g).until, 30)
  assert.equal(lotNeeds(g).nights, 1)
  step(10) // d = 380
  assert.equal(lotNeeds(g).until, 20)
  step(20) // d = 400 (thaw!)
  assert.deepEqual(g.stock, forecast.stock, 'lotWinterForecast stock must match exact thaw result!')
  assert.equal(g.lastHard, 0)

  // Dev Lead repro: at d=380 after 2 past hard nights, fully stocked & recovered village has 0 future hard nights & canSleep=true!
  const recovered = makeRunner({ food: 0, logs: 0 })
  recovered.step(350) // suffers hard nights at 310 & 340 (hard >= 2)
  assert.ok(recovered.g.hard >= 2, `Expected >=2 past hard nights by 350, got ${recovered.g.hard}`)
  // Simulate recovery by 380 with ample stores and no jobs/debt
  recovered.step(30) // now d = 380, 1 remaining night at 400!
  recovered.g.hunger = 0
  recovered.g.cold = 0
  recovered.g.jobs = []
  recovered.g.stock.food = 20
  recovered.g.stock.logs = 20
  const past = recovered.g.hard
  const rf = lotWinterForecast(recovered.g)
  assert.equal(rf.nights, 1)
  assert.equal(rf.pastHardNights, past)
  assert.equal(rf.hardNights, 0, 'Forecast at 380 with 1 safe night left must report 0 future hard nights!')
  assert.equal(rf.canSleep, true, 'Recovered village at 380 with 1 safe night left must be able to Sleep until thaw!')
  lotAdvance(recovered.g, 20)
  assert.deepEqual(recovered.g.stock, rf.stock)
  assert.equal(recovered.g.lastHard, past, 'Total winter hard nights stays equal to past nights with 0 new failures')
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

console.log('Level 4 (The long lots) checks passed: spatial Granary hubs, woodlot-fed yards, windbreaks, driftwood recovery, Warm Parish 10+ winter check, anchored future-only winter forecast, 4 distinct Charter routes, and 30 deterministic replay runs.')
