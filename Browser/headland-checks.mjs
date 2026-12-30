import assert from 'node:assert/strict'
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
  lotCharterReady,
  lotDay,
  lotDismantlePreview,
  lotFishYield,
  lotFrozen,
  lotGranaryPreview,
  lotHallSite,
  lotIssue,
  lotNearestHub,
  lotOptions,
  lotPillars,
  lotPillarsDone,
  lotReplay,
  lotSalvage,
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
  assert.equal(l5.map, 'headland')
  assert.equal(lotSitesFor(l5).length, 16)
  const coves = lotSitesFor(l5).filter(s => s.terrain === 'shore')
  assert.equal(coves.length, 2, 'Pointe-aux-Roches must have exactly two usable coves')
  assert.equal(lotSitesFor(l5)[headlandBluffLot].terrain, 'rock')
  assert.ok(lotSitesFor(l5)[headlandBluffLot].x < 0, 'Granite crag sits on the western bluff')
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

// 3. Two-cove competition & reversible Pier -> Stone Wharf conversion (with exact dismantle preview & +1 twin-cove fish boost!)
{
  const { g, act, step, waitUntil, checkReplay } = makeRunner({ logs: 16, planks: 12, stone: 10 })
  act(1, 'pier') // West cove
  act(2, 'pier') // East cove (takes the second & final cove!)
  assert.ok(waitUntil(() => g.plots[1].building === 'pier' && g.plots[2].building === 'pier', 80))
  assert.equal(lotFishYield(g, 1), 6)
  assert.equal(lotFishYield(g, 2), 6)
  // Both coves are occupied -> pause East cove pier, verify dismantle preview shows +6 food/run & 2 logs refund, then dismantle in Winter!
  act(2, 'pause')
  assert.ok(waitUntil(() => !lotBusy(g, 2), 60))
  const preview = lotDismantlePreview(g, 2)
  assert.equal(preview.pierYield, 6)
  assert.deepEqual(preview.salvage, lotSalvage('pier'))
  step(281 - lotDay(g)) // Winter!
  assert.equal(lotFrozen(g), true)
  assert.ok(lotOptions(g, 2).includes('remove'), 'Must allow dismantling 2nd pier in winter to prepare Stone wharf berth')
  act(2, 'remove')
  assert.equal(g.plots[2].building, undefined)
  // Thaw and build Stone wharf in East cove -> West cove pier gets +1 twin-cove boost (6 -> 7)!
  step(400 - lotDay(g) + 2)
  act(2, 'wharf')
  assert.ok(waitUntil(() => g.plots[2].building === 'wharf', 80))
  assert.equal(lotFishYield(g, 1), 7, 'Stone wharf on East cove must boost West cove pier +1 (6 -> 7)')
  checkReplay()
}

// Helper for 3 genuinely distinct Level 5 headland playthroughs
function playHeadland(mode) {
  const { g, act, tryAct, checkReplay } = makeRunner()
  let converted = false
  let ticks = 0
  const maxTicks = 2400

  while (!g.celebrated && ticks < maxTicks) {
    const doneKeys = lotPillars(g).filter(p => p.done).map(p => p.key)
    const routeMet =
      mode === 'reserve_cove'
        ? doneKeys.includes('harvest') && doneKeys.includes('wharf')
        : mode === 'convert_cove'
          ? doneKeys.includes('wharf') && doneKeys.includes('parish') && converted
          : doneKeys.includes('harvest') && doneKeys.includes('parish')
    if (lotCharterReady(g) && routeMet) {
      act(lotHallSite(g), 'charter')
      break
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
    if (!g.plots[1].building && !lotBusy(g, 1)) tryAct(1, 'pier')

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
      // Reserve East cove from Day 1 for Stone wharf!
      if (!lotBuilt(g, 'quarry') && !lotBusy(g, headlandBluffLot)) tryAct(headlandBluffLot, 'quarry')
      if (!g.plots[2].building && !lotBusy(g, 2) && !lotFrozen(g)) tryAct(2, 'wharf')
    }

    if (lotBuilt(g, 'wharf') && g.tradesDone < 2 && !lotBusy(g, 2) && !lotFrozen(g)) {
      if (!tryAct(2, 'tradeStone')) {
        if (!tryAct(2, 'tradePlanks')) tryAct(2, 'tradeFood')
      }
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

    // Parish hall
    const hallSlots = mode === 'convert_cove' ? [13, 9, 8, 3] : [14, 11, 15, 6, 3]
    if (!lotBuilt(g, 'hall') && !g.jobs.some(j => j.plan === 'hall') && g.population >= 8) {
      for (const h of hallSlots) {
        if ((headlandSites[h].terrain === 'land' || g.plots[h].cleared) && !g.plots[h].building && !lotBusy(g, h)) {
          if (tryAct(h, 'hall')) break
        }
      }
    }

    lotTick(g)
    ticks++
  }

  assert.ok(
    g.celebrated > 0,
    `Headland route ${mode} failed to charter within ${maxTicks}s (pop=${g.population}, beds=${lotBeds(g)}, converted=${converted}, pillars=${JSON.stringify(lotPillars(g))}, stock=${JSON.stringify(g.stock)})`
  )
  checkReplay()
  return { g, converted }
}

// 4. Three distinct headland strategies win cleanly!
{
  const conv = playHeadland('convert_cove')
  assert.equal(conv.converted, true, 'convert_cove must actually build 2nd pier then dismantle & convert East cove to Stone wharf!')
  assert.equal(lotBuilt(conv.g, 'field'), false, 'convert_cove wins with 0 Wheat fields')
  assert.ok(conv.g.arrival.pillars.includes('wharf'))
  assert.ok(conv.g.arrival.pillars.includes('parish'))
  assert.equal(conv.g.arrival.woodsKept, 5, 'convert_cove fits on open headland lots keeping 5 standing woods!')

  const farm = playHeadland('overland_farm')
  assert.equal(lotBuiltCount(farm.g, 'pier'), 2, 'overland_farm keeps BOTH coves fishing!')
  assert.equal(lotBuilt(farm.g, 'wharf'), false, 'overland_farm wins with ZERO Stone wharf!')
  assert.equal(lotBuilt(farm.g, 'quarry'), false, 'overland_farm wins with ZERO Quarry!')
  assert.ok(farm.g.arrival.pillars.includes('harvest'))
  assert.ok(farm.g.arrival.pillars.includes('parish'))

  const res = playHeadland('reserve_cove')
  assert.ok(res.g.arrival.pillars.includes('harvest'))
  assert.ok(res.g.arrival.pillars.includes('wharf'))
  assert.equal(res.g.parishWarmWinters, 0, 'reserve_cove wins via Bakery + Wharf without waiting for a 10-person winter!')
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

console.log('Level 5 (Pointe-aux-Roches) checks passed: 2-cove headland isolation, Granary hub geometry, 2-pier->wharf conversion, overland 2-pier farm, reserved-cove Bakery+Wharf, driftwood recovery, and 25 deterministic replay runs.')
