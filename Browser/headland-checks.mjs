import assert from 'node:assert/strict'
import { aidStatus, cargoOffer, catchStatus, crewStatus, foodWorkStatus, homeReserve, islandOutcome, islandStamp, islandStory, jobLabel, landingHint, loadingForecast } from './client/src/year/headland.ts'
import { coastWalk, headlandShoreZ, landingSpot } from './client/src/year/coast.ts'
import {
  freshLots,
  headlandBluffLot,
  headlandSites,
  hearthLot,
  isStandingWood,
  lotAdvance,
  lotApply,
  lotAvailable,
  lotBeds,
  lotBuilt,
  lotBuiltCount,
  lotBusy,
  lotCatchQuota,
  lotClearImpact,
  lotDay,
  lotDismantlePreview,
  lotFishYield,
  lotFrozen,
  lotGranaryPreview,
  lotIssue,
  lotNearestHub,
  lotOptions,
  lotPrice,
  lotReplay,
  lotSeason,
  lotSitesFor,
  lotTick,
  lotWalk,
  needsDriftwoodFallback,
} from './client/src/year/longLots.ts'

function makeRunner(stockOverride = {}) {
  const g = freshLots(true)
  Object.assign(g.stock, stockOverride)
  const trace = { version: 1, base: structuredClone(g), orders: [] }
  const act = (at, action) => {
    const why = lotIssue(g, { at, action })
    assert.equal(why, null, `Expected ${action} at ${at} (${headlandSites[at]?.name}) to succeed, got: ${why}`)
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
    assert.deepEqual(replayed, g, 'Exact Level 5 headland lotReplay mismatch')
  }
  return { g, trace, act, tryAct, step, waitUntil, checkReplay }
}

// 1. Coastline isolation: Level 5 has exactly 2 sheltered coves, western crag, and never pollutes Level 4!
{
  const l4 = freshLots(false)
  const l5 = freshLots(true)
  assert.equal(l4.map, undefined, 'Level 4 save format must omit map field')
  assert.ok(!('boats' in l4))
  assert.ok(lotOptions(l4, 5).includes('hall'))
  assert.ok(!lotOptions(l4, 0).includes('sendRepairs'))
  assert.ok(!lotOptions(l5, 5).includes('hall'))
  assert.ok(lotOptions(l5, 0).includes('sendProvisions'))
  assert.match(aidStatus(l5).text, /0\/2 boats · 2\/6 housed/)
  assert.equal(crewStatus(l5), '2 more houses needed · 2 beds each')
  assert.equal(homeReserve(l5), 6)
  assert.equal(landingHint(l5), 'Need 6 beds')
  assert.equal(cargoOffer(l5, 'sendProvisions').detail, '8/22 food · 4/6 logs')
  assert.deepEqual(l4.stock, { food: 8, logs: 6, grain: 0, planks: 0, stone: 0 }, 'Long lots keeps original opening stock')
  assert.deepEqual(freshLots('rapids').stock, { food: 8, logs: 6, grain: 0, planks: 0, stone: 0 }, 'Sault keeps original opening stock')
  assert.deepEqual(l5.stock, { food: 8, logs: 4, grain: 0, planks: 4, stone: 3 }, 'Pointe opens with salvaged planks and half a stone load')
  assert.equal(lotIssue(l5, { at: 1, action: 'wharf' }), null, 'Pointe can open West cove wharf at t=0')
  assert.equal(lotIssue(l5, { at: 3, action: 'house' }), null, 'Pointe can open House #1 at t=0')
  assert.match(lotIssue(l5, { at: 2, action: 'wharf' }) ?? '', /planks|stone/, 'East cove wharf still requires quarry/mill work')
  // Legacy trace.base saves with the old 6-log, 0-plank, 0-stone start still replay identically.
  const legacyBase = freshLots(true)
  legacyBase.stock = { food: 8, logs: 6, grain: 0, planks: 0, stone: 0 }
  const legacyTrace = { version: 1, base: legacyBase, orders: [{ at: 1, action: 'pier', time: 0 }] }
  assert.equal(lotReplay(legacyTrace, 1).stock.logs, 1, 'Saved trace.base preserves old opening stock on replay')
  assert.equal(l5.map, 'headland')
  assert.equal(lotSitesFor(l5).length, 16)
  const coves = lotSitesFor(l5).filter(s => s.terrain === 'shore')
  assert.equal(coves.length, 2, 'Pointe-aux-Roches must have exactly two usable coves')
  assert.equal(lotSitesFor(l5)[headlandBluffLot].terrain, 'rock')
  assert.ok(lotSitesFor(l5)[headlandBluffLot].x < 0, 'Granite crag sits on the western bluff')
}

// Maple is the last windbreak for two possible house sites, even at the start.
{
  const { g, act, step, checkReplay } = makeRunner({ logs: 6, planks: 8 })
  const maple = () => lotClearImpact(g, 7)
  assert.deepEqual(maple().exposedLots, [3, 8])
  assert.deepEqual(maple().windbreakHouses, [])
  assert.equal(maple().fuelDelta, 0)
  act(3, 'house')
  assert.deepEqual(maple().windbreakHouses, [3])
  assert.deepEqual(maple().exposedLots, [8])
  act(8, 'mill')
  assert.deepEqual(maple().exposedLots, [])
  step(60)
  assert.deepEqual(maple().windbreakHouses, [3])
  assert.deepEqual(maple().exposedLots, [])
  checkReplay()
}

// The welcome hint and barge caption must track legal orders and the actual cargo.
{
  const { g, act, step, checkReplay } = makeRunner({ logs: 10, planks: 12, food: 0 })
  act(3, 'house')
  act(5, 'house')
  act(1, 'wharf')
  step(30)
  assert.equal(landingHint(g), 'Need 6 food')
  const bakery = structuredClone(g)
  bakery.plots[8].building = 'oven'
  Object.assign(bakery.stock, { grain: 2, logs: 1 })
  assert.equal(landingHint(bakery), 'Welcome 2')
  bakery.hunger = 1
  assert.equal(landingHint(bakery), 'Relief first')
  act(1, 'tradeLogs')
  const j = lotBusy(g, 1)
  assert.equal(jobLabel(j), 'Loading barge')
  step(j.walk)
  assert.equal(jobLabel(j), 'Exporting 10 logs')
  step(j.work / 2)
  assert.equal(jobLabel(j), 'Returning with 12 food + 3 stone')
  step(j.work / 2)
  assert.equal(jobLabel(j), 'Unloading 12 food + 3 stone')
  step(j.walk)
  assert.equal(landingHint(g), 'Welcome 2')
  checkReplay()
}

// The real shoreline must fit the mesh, project beyond both coves, and keep crews on land.
{
  for (let x = -28; x <= 28; x += 0.25) assert.ok(headlandShoreZ(x) + 1.6 < 24)
  for (const cove of headlandSites.filter(s => s.terrain === 'shore')) {
    assert.ok(headlandShoreZ(cove.x) > headlandShoreZ(0) + 3.5)
    assert.ok(cove.z - 1.6 < headlandShoreZ(cove.x), 'Pier should reach the water')
    for (let i = 0; i < 12; i++) {
      for (let step = 0; step <= 40; step++) {
        const p = coastWalk(landingSpot(i), cove, step / 40)
        assert.ok(p.z >= headlandShoreZ(p.x) + 0.5, 'Keep the route out of the shallows')
      }
    }
  }
}

// 2. Headland Granary hub placement: West Granary (Upper loam 8) cuts Granite crag & Maple hollow; Center Granary (Ridge cross 9) cuts Pine ridge & Cedar copse!
{
  const { g, act, waitUntil, checkReplay } = makeRunner({ logs: 12 })
  const cragBefore = lotWalk(g, headlandBluffLot)
  const highBefore = lotWalk(g, 13)
  assert.equal(lotNearestHub(g, headlandBluffLot), hearthLot)
  assert.ok(lotGranaryPreview(g, 8).helped >= 4)
  act(8, 'granary') // Upper loam (-4.1, 4.0)
  assert.ok(waitUntil(() => g.plots[8].building === 'granary', 80))
  assert.equal(lotNearestHub(g, headlandBluffLot), 8, 'Upper loam Granary must serve Granite crag!')
  assert.ok(lotWalk(g, headlandBluffLot) < cragBefore, `Expected crag walk ${cragBefore} -> ${lotWalk(g, headlandBluffLot)}`)
  assert.ok(lotWalk(g, 13) < highBefore)
  act(7, 'cut') // Maple hollow (-8.2, 4.0)
  assert.equal(lotBusy(g, 7).hub, 8, 'Maple hollow worker must deliver to Upper loam Granary')
  checkReplay()
}

// 3. Reversible conversion costs one pier's yield and the extra seasonal catch.
{
  const { g, act, step, waitUntil, checkReplay } = makeRunner({ logs: 16, planks: 12, stone: 10 })
  act(1, 'pier') // West cove
  act(2, 'pier') // East cove (takes the second & final cove!)
  assert.ok(waitUntil(() => g.plots[1].building === 'pier' && g.plots[2].building === 'pier', 80))
  assert.equal(lotFishYield(g, 1), 7)
  assert.equal(lotFishYield(g, 2), 4)
  assert.equal(lotCatchQuota(g), 28)
  assert.match(catchStatus(g), /fish shared · 28/)
  act(2, 'pause')
  assert.ok(waitUntil(() => !lotBusy(g, 2), 60))
  assert.equal(foodWorkStatus(g, 2), 'Paused')
  const preview = lotDismantlePreview(g, 2)
  assert.equal(preview.pierYield, 4)
  assert.deepEqual(preview.salvage, { logs: 2 })
  step(281 - lotDay(g)) // Winter!
  assert.equal(lotFrozen(g), true)
  assert.ok(lotOptions(g, 2).includes('remove'), 'Must allow dismantling 2nd pier in winter to prepare Stone wharf berth')
  act(2, 'remove')
  assert.equal(g.plots[2].building, undefined)
  // East needs a stone foundation. Keeping West preserves the faster pier.
  step(400 - lotDay(g) + 2)
  act(2, 'wharf')
  assert.ok(waitUntil(() => g.plots[2].building === 'wharf', 80))
  assert.equal(lotFishYield(g, 1), 7)
  assert.equal(lotCatchQuota(g), 24)
  assert.match(catchStatus(g), /fish shared · 24/)
  assert.deepEqual(lotDismantlePreview(g, 2).salvage, { planks: 3, stone: 3 })
  checkReplay()
}

{
  const { g, act, waitUntil, checkReplay } = makeRunner({ planks: 4, stone: 0 })
  assert.match(lotIssue(g, { at: 2, action: 'wharf' }), /stone/)
  act(1, 'wharf')
  assert.equal(g.stock.planks, 0)
  act(1, 'cancel')
  assert.equal(g.stock.planks, 4)
  assert.equal(g.stock.stone, 0)
  act(1, 'wharf')
  assert.ok(waitUntil(() => lotBuilt(g, 'wharf')))
  assert.ok(lotOptions(g, 1).includes('tradeLogs'))
  assert.ok(!lotOptions(g, 1).includes('tradePlanks'))
  assert.deepEqual(lotDismantlePreview(g, 1).salvage, { planks: 2 })
  act(1, 'remove')
  assert.equal(g.stock.planks, 2)
  assert.equal(g.stock.stone, 0, 'Cannot salvage the natural stone shelf')
  checkReplay()
}

// No aid from an empty village, on credit, in winter or by selling the new homes.
{
  const { g, act, step, checkReplay } = makeRunner({ logs: 6, planks: 32, stone: 30, food: 80 })
  assert.match(lotIssue(g, { at: 0, action: 'sendRepairs' }), /House 6/)
  for (const i of [3, 4, 5, 8]) act(i, 'house')
  step(40)
  act(0, 'invite')
  const short = structuredClone(g)
  short.stock.food = 16 + 5
  assert.match(lotIssue(short, { at: 0, action: 'sendProvisions' }), /Keep 6 food/)
  assert.match(cargoOffer(short, 'sendProvisions').detail, /21\/22 food/)
  assert.equal(loadingForecast(short, 'sendProvisions'), null)
  assert.equal(lotApply(short, { at: 0, action: 'sendProvisions' }), false)
  assert.equal(short.boats.length, 0)
  const offer = loadingForecast(g, 'sendProvisions')
  assert.equal(offer.nextLoad, 'Last cargo at 10 housed · 32 food + 12 logs or 12 planks + 15 stone')
  assert.equal(aidStatus(g).ready, true)
  assert.equal(landingHint(g), 'Crew ready')
  act(0, 'sendProvisions')
  assert.deepEqual(offer.stock, g.stock)
  assert.equal(landingHint(g), 'Welcome 2')
  assert.equal(aidStatus(g).ready, false)
  assert.match(aidStatus(g).text, /1\/2 boats · 6\/10 housed/)
  assert.deepEqual(g.boats[0], { action: 'sendProvisions', time: 40, cargo: { food: 16, logs: 6 } })
  assert.equal(g.celebrated, 0)
  assert.match(lotIssue(g, { at: 0, action: 'sendRepairs' }), /House 10/)
  act(0, 'invite')
  act(0, 'invite')
  assert.equal(landingHint(g), 'Crew ready')
  const homeless = structuredClone(g)
  lotApply(homeless, { at: 4, action: 'remove' })
  assert.equal(landingHint(homeless), 'Need 10 beds')
  assert.match(lotIssue(homeless, { at: 0, action: 'sendRepairs' }), /House 10/)
  const ice = structuredClone(g)
  lotAdvance(ice, 240)
  assert.match(lotIssue(ice, { at: 0, action: 'sendRepairs' }), /thaw/)
  // Model the evaluator's fork. Spending the cargo can turn a safe winter
  // into two hard nights. A pier ordered before loading changes the outlook.
  const village = structuredClone(g)
  village.time = 162
  Object.assign(village.stock, { food: 62, logs: 24 })
  const untouched = structuredClone(village)
  const risk = loadingForecast(village, 'sendProvisions')
  assert.equal(risk.before.hardNights, 0)
  assert.equal(risk.after.hardNights, 2)
  assert.deepEqual(village, untouched, 'Preview neither books a boat nor consumes stores')
  const supplied = structuredClone(village)
  assert.ok(lotApply(supplied, { at: 1, action: 'pier' }))
  const safer = loadingForecast(supplied, 'sendProvisions')
  assert.equal(safer.after.hardNights, 0)
  for (const [trial, prediction] of [[village, risk], [supplied, safer]]) {
    assert.ok(lotApply(trial, { at: 0, action: 'sendProvisions' }))
    lotAdvance(trial, 400 - trial.time)
    assert.equal(trial.lastHard, prediction.after.hardNights)
    assert.deepEqual(trial.stock, prediction.after.stock)
  }
  assert.deepEqual(lotPrice('sendRepairs', g, 0), { planks: 12, stone: 15 })
  const repairs = loadingForecast(g, 'sendRepairs')
  assert.equal(repairs.nextLoad, undefined, 'No third boat after the final load')
  act(0, 'sendRepairs')
  assert.deepEqual(repairs.stock, g.stock)
  assert.equal(g.celebrated, 40)
  assert.equal(g.boats.length, 2)
  assert.equal(landingHint(g), '10 neighbors', 'After aid, extra beds are optional')
  assert.equal(g.arrival.stores.planks, 4)
  assert.equal(g.arrival.stores.stone, 15)
  assert.match(islandStory(g), /16 food \+ 6 logs<br>12 planks \+ 15 stone/)
  assert.match(aidStatus(g).text, /Revisit/)
  assert.equal(lotApply(g, { at: 0, action: 'sendRepairs' }), false)
  checkReplay()
}

// At ten housed either first cargo can be ready, yet only one can leave
// the larger second load intact. The totals include the food kept at home.
{
  const { g, act, step } = makeRunner({ food: 80, planks: 40 })
  for (const i of [3, 4, 5, 8]) act(i, 'house')
  step(40)
  for (let i = 0; i < 3; i++) act(0, 'invite')
  Object.assign(g.stock, { food: 26, logs: 24, planks: 14, stone: 15 })
  const before = structuredClone(g)
  assert.equal(loadingForecast(g, 'sendRepairs').nextLoad, 'Last boat · Short 16 food or 6 planks + 6 stone')
  assert.equal(loadingForecast(g, 'sendProvisions').nextLoad, 'Last boat · Building supplies ready')
  assert.deepEqual(g, before)
  const relief = structuredClone(g)
  for (const action of ['sendProvisions', 'sendRepairs']) assert(lotApply(relief, { action, at: 0 }))
  assert.equal(relief.stock.food, 10)
  assert.equal(relief.celebrated, relief.time)

  Object.assign(g.stock, { food: 80, planks: 20, stone: 21 })
  assert.equal(loadingForecast(g, 'sendRepairs').nextLoad, 'Last boat · Either cargo ready')
  act(9, 'house')
  step(40)
  act(0, 'invite')
  Object.assign(g.stock, { food: 43, planks: 19, stone: 21 })
  assert.equal(loadingForecast(g, 'sendRepairs').nextLoad, 'Last boat · Short 1 food or 1 plank')
  g.stock.food++
  assert.equal(loadingForecast(g, 'sendRepairs').nextLoad, 'Last boat · Provisions ready')
}

// Three different village economies. A trade route must complete a real shipment.
function playHeadland(mode) {
  const { g, act, tryAct, checkReplay } = makeRunner()
  let converted = false
  let ticks = 0
  const maxTicks = 2400

  while (!g.celebrated && ticks < maxTicks) {
    if (g.boats.length === 0 || mode === 'overland_farm' || g.tradesDone > 0) {
      const repairs = mode === 'convert_cove' || (mode === 'reserve_cove' && !g.boats.length)
      if (tryAct(0, repairs ? 'sendRepairs' : 'sendProvisions') && g.celebrated) break
    }

    const maxPop = mode === 'reserve_cove' && g.winters === 0 ? 8 : 10
    if (!lotFrozen(g) && g.population < maxPop && lotBeds(g) >= g.population + 2) {
      if (!tryAct(hearthLot, 'inviteBread')) tryAct(hearthLot, 'invite')
    }

    // Core early work
    if (!lotBuilt(g, 'mill') && !lotBusy(g, 4)) {
      if (!tryAct(4, 'mill') && g.stock.logs < 5) tryAct(6, 'cut')
    }
    if (!lotBuilt(g, 'yard') && !lotBusy(g, 10)) {
      if (!tryAct(10, 'yard') && g.stock.logs < 5) tryAct(6, 'cut')
    }
    const fishery = mode === 'reserve_cove' ? 2 : 1
    if (!g.plots[fishery].building && !lotBusy(g, fishery)) tryAct(fishery, 'pier')

    // Cove strategy diverges cleanly across the 3 routes!
    if (mode === 'overland_farm') {
      // Keep BOTH coves as fishing piers — ZERO wharf, ZERO quarry!
      if (!g.plots[2].building && !lotBusy(g, 2)) tryAct(2, 'pier')
    } else if (mode === 'convert_cove') {
      // Start with a 2nd pier on East cove for early fish surplus, then dismantle it once Quarry has 6+ stone to build Stone wharf!
      if (!converted && !g.plots[2].building && !lotBusy(g, 2) && g.time < 220) {
        tryAct(2, 'pier')
      }
      if (!lotBuilt(g, 'quarry') && !lotBusy(g, headlandBluffLot)) tryAct(headlandBluffLot, 'quarry')
      if (!converted && g.plots[2].building === 'pier' && g.stock.stone >= 6 && g.stock.planks >= 6) {
        if (lotBusy(g, 2) && !g.plots[2].rest) tryAct(2, 'pause')
        else if (!lotBusy(g, 2)) {
          act(2, 'remove')
          converted = true
        }
      }
      if (converted && !g.plots[2].building && !lotBusy(g, 2) && !lotFrozen(g)) tryAct(2, 'wharf')
    } else if (mode === 'reserve_cove') {
      // Trade directly off the natural quay. Import all the stone for the island.
      if (!g.plots[1].building && !lotBusy(g, 1) && !lotFrozen(g)) tryAct(1, 'wharf')
    }

    if (mode === 'reserve_cove' && g.tradesDone < 2) {
      tryAct(1, 'tradeLogs')
    } else if (mode === 'convert_cove' && g.tradesDone < 1) {
      tryAct(2, 'tradeStone')
    }

    // Farming & Granary for overland_farm and reserve_cove
    if (mode === 'overland_farm' || mode === 'reserve_cove') {
      if (!lotBuilt(g, 'granary') && !lotBusy(g, 9)) tryAct(9, 'granary')
      if (lotBuiltCount(g, 'field') < 2 && lotSeason(g) <= 1) {
        if (!g.plots[8].building && !lotBusy(g, 8)) tryAct(8, 'field')
        else if (!g.plots[13].building && !lotBusy(g, 13)) tryAct(13, 'field')
      }
      if (!lotBuilt(g, 'oven') && lotBuilt(g, 'field') && !lotBusy(g, 5)) tryAct(5, 'oven')
    }

    // Houses (4 houses -> 10 beds)
    if (lotBeds(g) + 2 * g.jobs.filter(j => j.plan === 'house').length < 10) {
      const houseSlots = mode === 'convert_cove' ? [5, 3, 8, 9, 13, 6, 11] : [3, 6, 11, 14, 15, 7]
      for (const s of houseSlots) {
        if (g.plots[s].building || lotBusy(g, s)) continue
        if (headlandSites[s].terrain === 'woods' && !g.plots[s].cleared) continue
        if (tryAct(s, 'house')) break
      }
    }

    // Clear upland woods only when needed
    if (!lotFrozen(g) && mode !== 'convert_cove') {
      const openCount = headlandSites.filter((s, idx) => (s.terrain === 'land' || g.plots[idx].cleared) && !g.plots[idx].building && !lotBusy(g, idx)).length
      if (openCount < 2) {
        for (const w of [6, 11, 14, 15]) {
          if (isStandingWood(g, w) && !lotBusy(g, w)) {
            if (tryAct(w, 'clear')) break
          }
        }
      }
    }

    // Manual assistance early
    if (!lotFrozen(g) && g.stock.logs < 8 && lotAvailable(g) > 0) {
      for (const w of [6, 7, 11, 14, 15]) {
        if (tryAct(w, 'cut')) break
      }
    }
    if (!lotFrozen(g) && g.stock.food < 12 && lotAvailable(g) > 0) {
      if (!tryAct(1, 'fish')) tryAct(2, 'fish')
    }

    lotTick(g)
    ticks++
  }

  assert.ok(
    g.celebrated > 0,
    `Headland route ${mode} failed to launch within ${maxTicks}s (pop=${g.population}, beds=${lotBeds(g)}, converted=${converted}, boats=${JSON.stringify(g.boats)}, stock=${JSON.stringify(g.stock)})`
  )
  checkReplay()
  return { g, converted }
}

// 4. Three distinct headland strategies win cleanly!
{
  const conv = playHeadland('convert_cove')
  assert.equal(conv.converted, true, 'convert_cove must actually build 2nd pier then dismantle & convert East cove to Stone wharf!')
  assert.equal(lotBuilt(conv.g, 'field'), false, 'convert_cove wins with 0 Wheat fields')
  assert.deepEqual(conv.g.boats.map(b => b.action), ['sendRepairs', 'sendRepairs'])
  assert.equal(conv.g.tradesDone, 1)
  assert.equal(conv.g.arrival.woodsKept, 5, 'convert_cove fits on open headland lots keeping 5 standing woods!')

  const farm = playHeadland('overland_farm')
  assert.equal(lotBuiltCount(farm.g, 'pier'), 2, 'overland_farm keeps BOTH coves fishing!')
  assert.equal(lotBuilt(farm.g, 'wharf'), false, 'overland_farm wins with ZERO Stone wharf!')
  assert.equal(lotBuilt(farm.g, 'quarry'), false, 'overland_farm wins with ZERO Quarry!')
  assert.deepEqual(farm.g.boats.map(b => b.action), ['sendProvisions', 'sendProvisions'])
  assert.ok(farm.g.totalBread > 0)

  const res = playHeadland('reserve_cove')
  assert.deepEqual(res.g.boats.map(b => b.action), ['sendRepairs', 'sendProvisions'])
  assert.ok(res.g.boats[0].time < 280, `West wharf + log trade should launch Repairs Boat 1 in Year 1 (got ${res.g.boats[0].time}s)`)
  assert.equal(new Set([conv.g, farm.g, res.g].map(islandOutcome)).size, 3)
  assert.match(islandStamp(conv.g), /quay/)
  assert.match(islandStamp(farm.g), /firewood/)
  assert.match(islandStamp(res.g), /supper/)
  assert.equal(res.g.tradesDone, 2)
  assert.equal(lotBuilt(res.g, 'quarry'), false)

  // Opening 3 stone must NOT allow a zero-quarry, zero-wharf Repairs Boat 1 bypass in Year 1,
  // while a quarry-first opening reaches Repairs Boat 1 cleanly before freeze.
  {
    const bypass = makeRunner()
    let bypassed = false
    for (let t = 0; t < 280; t++) {
      if (bypass.tryAct(0, 'sendRepairs')) { bypassed = true; break }
      if (bypass.g.population < 6 && lotBeds(bypass.g) >= 6) bypass.tryAct(0, 'invite')
      if (!lotBuilt(bypass.g, 'pier') && !lotBusy(bypass.g, 1)) bypass.tryAct(1, 'pier')
      if (!lotBuilt(bypass.g, 'mill') && !lotBusy(bypass.g, 4)) bypass.tryAct(4, 'mill')
      if (lotBeds(bypass.g) + 2 * bypass.g.jobs.filter(j => j.plan === 'house').length < 6) {
        for (const s of [3, 5]) if (!bypass.g.plots[s].building && !lotBusy(bypass.g, s) && bypass.tryAct(s, 'house')) break
      }
      if (bypass.g.stock.logs < 10) for (const w of [6, 7, 10, 11]) if (bypass.tryAct(w, 'cut')) break
      lotTick(bypass.g)
    }
    assert.equal(bypassed, false, '3 starting stone must block zero-quarry/zero-wharf Repairs Boat 1')
    bypass.checkReplay()

    const qFirst = makeRunner()
    let quarryAt = -1
    let boat1At = -1
    for (let t = 0; t < 280; t++) {
      if (qFirst.tryAct(0, 'sendRepairs')) { boat1At = t; break }
      if (qFirst.g.population < 6 && lotBeds(qFirst.g) >= 6) qFirst.tryAct(0, 'invite')
      if (!lotBuilt(qFirst.g, 'pier') && !lotBusy(qFirst.g, 1)) qFirst.tryAct(1, 'pier')
      if (!lotBuilt(qFirst.g, 'mill') && !lotBusy(qFirst.g, 4)) qFirst.tryAct(4, 'mill')
      if (!lotBuilt(qFirst.g, 'quarry') && !lotBusy(qFirst.g, headlandBluffLot) && qFirst.tryAct(headlandBluffLot, 'quarry')) quarryAt = t
      if (lotBuilt(qFirst.g, 'quarry') && lotBeds(qFirst.g) + 2 * qFirst.g.jobs.filter(j => j.plan === 'house').length < 6) {
        for (const s of [3, 5]) if (!qFirst.g.plots[s].building && !lotBusy(qFirst.g, s) && qFirst.tryAct(s, 'house')) break
      }
      if (qFirst.g.stock.logs < 12) for (const w of [6, 7, 10, 11]) if (qFirst.tryAct(w, 'cut')) break
      lotTick(qFirst.g)
    }
    assert.ok(quarryAt >= 0 && quarryAt < 100, `Expected early quarry on held 4 planks (got ${quarryAt}s)`)
    assert.ok(boat1At > 0 && boat1At < 260, `Expected Year 1 Autumn Repairs Boat 1 after 1 quarry load (got ${boat1At}s)`)
    qFirst.checkReplay()
  }
}

// 5. Timber driftwood recovery on Level 5 + 25 randomized deterministic headland runs
{
  const { g, act, step, checkReplay } = makeRunner()
  for (const w of [6, 7, 10, 11]) act(w, 'clear')
  step(40)
  for (const w of [14, 15]) act(w, 'clear')
  step(60)
  assert.equal(needsDriftwoodFallback(g), true, 'Clearing all 6 headland woodlots must enable driftwood at Point landing')
  assert.ok(lotOptions(g, hearthLot).includes('driftwood'))
  act(hearthLot, 'driftwood')
  checkReplay()

  let seed = 55026
  const nextRand = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 0x100000000
  }
  for (let run = 0; run < 25; run++) {
    const r = makeRunner()
    for (let t = 0; t < 420; t++) {
      if (t % 7 === 0) {
        const at = Math.floor(nextRand() * headlandSites.length)
        const opts = lotOptions(r.g, at)
        if (opts.length) r.tryAct(at, opts[Math.floor(nextRand() * opts.length)])
      }
      lotTick(r.g)
      for (const [k, v] of Object.entries(r.g.stock)) {
        assert.ok(Number.isInteger(v) && v >= 0, `Invalid stock ${k}=${v} in headland run ${run}`)
      }
    }
    r.checkReplay()
  }
}

console.log('Level 5 checks passed: sheltered coves, site-specific costs and refunds, relief launch limits, two repair boats via East, two provision boats via farming, mixed aid via West, recovery and 25 replay runs.')
