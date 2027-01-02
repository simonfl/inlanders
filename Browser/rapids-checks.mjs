import assert from 'node:assert/strict'
import { rapidsRoute } from './rapids-routes.mjs'
import { departureReview, islandReview } from './rapids-review.mjs'
import {
  bridgeDeck, castOff, convoyWalk, dockArrival, followApproach, granaryTrip, landingSpot, rapidsApproach, rapidsShoreZ,
} from './client/src/year/coast.ts'
import {
  cancelStopsSaw,
  freshLots,
  hearthLot,
  isIslandReturn,
  islandReturnGain,
  lotAdvance,
  lotApply,
  lotBridgePreview,
  lotBuildingName,
  lotBuilt,
  lotBuiltCount,
  lotBusy,
  lotDay,
  lotDismantlePreview,
  lotFrozen,
  lotHasWaterPower,
  lotIssue,
  lotOptions,
  lotPrice,
  lotReplay,
  lotSalvage,
  lotSitesFor,
  lotWalk,
  lotWaterMillType,
  lotWinterForecast,
  lotYear,
  needsDriftwoodFallback,
  rapidsBluffLot,
  rapidsChuteLot,
  rapidsLandingLot,
  rapidsSites,
  rapidsSpanLot,
} from './client/src/year/longLots.ts'
import {
  chuteStatus,
  fallsCaption,
  millReceipt,
  convoyChoices,
  convoyForecast,
  convoyOffer,
  convoyRisk,
  convoyWork,
  islandReturnChoices,
  islandReturnForecast,
  islandReturnName,
  islandReturnOffer,
  islandVisitJob,
  launchOptions,
  rapidsOutcome,
  rapidsStages,
  rapidsStatus,
  rapidsStory,
  upriverVillage,
} from './client/src/year/rapids.ts'

// 1. Site layout, gorge detour math, Upper Plateau Granary, and Portage bridge preview
{
  const g = freshLots('rapids')
  assert.equal(g.map, 'rapids')
  assert.equal(lotSitesFor(g).length, 16)
  assert.equal(rapidsSites[rapidsChuteLot].terrain, 'chute')
  assert.equal(rapidsSites[rapidsSpanLot].terrain, 'span')
  assert.equal(rapidsSites[rapidsLandingLot].terrain, 'landing')
  assert.equal(rapidsSites[rapidsBluffLot].terrain, 'rock')
  // Minimum site spacing >= 3.9 world units so all 16 pins stay clear on phone viewports
  for (let i = 0; i < rapidsSites.length; i++) {
    for (let j = i + 1; j < rapidsSites.length; j++) {
      const d = Math.hypot(rapidsSites[i].x - rapidsSites[j].x, rapidsSites[i].z - rapidsSites[j].z)
      assert(d >= 3.9, `Sites ${i} and ${j} too close: ${d}`)
    }
  }
  const walkBefore = lotWalk(g, 9) // Plateau loam before bridge
  const bridgePrev = lotBridgePreview(g)
  assert.equal(bridgePrev.lotsShortened, 8, 'Bridge shortens all 8 Upper Plateau sites')
  assert.equal(bridgePrev.savedPerTrip, 14, 'Bridge saves 14s round-trip per upper haul')
  // Placing a Granary on Bridge head (10) cuts upper plateau walks locally even before bridge
  const walkWithUpperGranary = lotWalk(g, 9, 10)
  assert(walkWithUpperGranary <= walkBefore - 10, `Upper Granary should bypass gorge detour (${walkBefore} -> ${walkWithUpperGranary})`)
  // Building bridge cuts walk by 7s each way
  g.plots[rapidsSpanLot].building = 'bridge'
  assert.equal(lotWalk(g, 9), walkBefore - 7, 'Bridge removes exact 7s one-way detour')
}

// The people should follow the same crossing that the trip time is paying for.
for (const bridge of [false, true]) {
  const paths = [
    ...rapidsSites.slice(8).map(site => [rapidsSites[0], ...rapidsApproach(site, bridge)]),
    granaryTrip(rapidsSites[4], rapidsSites[9], bridge),
    granaryTrip(rapidsSites[9], rapidsSites[3], bridge),
  ]
  for (const [start, ...path] of paths) {
    let crossed = false
    for (let i = 0; i <= 100; i++) {
      const { x, z, yaw } = followApproach(start, path, i / 100)
      assert(Number.isFinite(x + z + yaw))
      if (z < 0.4 || z > 2.6) continue
      crossed = true
      if (bridge) assert.equal(x, rapidsSites[rapidsSpanLot].x)
      else assert(x > 8, 'Walk the portage before the bridge opens')
    }
    assert(crossed)
  }
  assert(bridgeDeck(1.5) > bridgeDeck(0.4))
}

// A full village fits beside the stores. The two files cross the gorge
// on the deck without cutting through one another at the turn.
{
  const people = Array.from({ length: 12 }, (_, i) => i)
  for (const i of people) {
    const p = landingSpot(i, 'rapids')
    assert(p.z > rapidsShoreZ(p.x) + 0.5)
  }
  for (let frame = 0; frame <= 180; frame++) {
    const group = people.map(i => convoyWalk(i, frame / 60))
    for (const [i, p] of group.entries()) {
      if (p.z > 0.4 && p.z < 2.6) assert(Math.abs(p.x - rapidsSites[rapidsSpanLot].x) < 0.6)
      for (const other of group.slice(0, i)) {
        assert(Math.hypot(p.x - other.x, p.z - other.z) > 0.45, 'Keep room between carriers')
      }
    }
  }
  assert.equal(convoyWalk(0, dockArrival).t, 1)
  assert(convoyWalk(0, castOff).x < rapidsSites[rapidsLandingLot].x - 1)
}

// Both opening choices spend all the starting logs. Explain what the
// operator is waiting for, then verify the actual next batch.
for (const action of ['waterMill', 'gristMill']) {
  const g = freshLots('rapids')
  assert(lotApply(g, { at: rapidsChuteLot, action }))
  lotAdvance(g, 35)
  assert.equal(lotBusy(g, rapidsChuteLot), undefined)
  if (action === 'waterMill') {
    assert.match(chuteStatus(g), /2 logs above the 4-log reserve/)
    assert.equal(fallsCaption(g), 'Needs logs')
    g.stock.logs = 5
    lotAdvance(g, 1)
    assert.equal(g.stock.logs, 5)
    g.stock.logs++
    lotAdvance(g, 1)
    assert.equal(g.stock.logs, 4)
    assert.match(chuteStatus(g), /To the mill/)
    lotAdvance(g, lotWalk(g, rapidsChuteLot))
    assert.match(chuteStatus(g), /Water sawing/)
    assert.equal(fallsCaption(g), 'Sawmill')
  } else {
    assert.match(chuteStatus(g), /Plant a wheat field/)
    assert.equal(fallsCaption(g), 'Needs grain')
    g.stock.grain = 4
    assert(lotApply(g, { at: rapidsChuteLot, action: 'hold' }))
    lotAdvance(g, 1)
    assert.match(chuteStatus(g), /release to grind/)
    assert.equal(fallsCaption(g), 'Grain held')
    assert(lotApply(g, { at: rapidsChuteLot, action: 'release' }))
    lotAdvance(g, 1)
    assert.match(chuteStatus(g), /To the mill/)
    lotAdvance(g, lotWalk(g, rapidsChuteLot))
    assert.match(chuteStatus(g), /Grinding/)
    assert.equal(fallsCaption(g), 'Gristmill')
  }
}

// 2. Water sawmill vs Gristmill mechanics, winter freeze pause, 0-log inviteBread, and reversible retooling
{
  const g = freshLots('rapids')
  assert.deepEqual(lotOptions(g, rapidsChuteLot), ['waterMill', 'gristMill'])
  assert.deepEqual(lotOptions(g, rapidsSpanLot), ['bridge'])
  assert.deepEqual(lotOptions(g, rapidsLandingLot), ['sendTimberRaft', 'sendFlourCanoes'])
  assert.deepEqual(lotPrice('waterMill', g, rapidsChuteLot), { logs: 6 })
  assert.deepEqual(lotPrice('gristMill', g, rapidsChuteLot), { logs: 6 })
  assert.deepEqual(lotPrice('bridge', g, rapidsSpanLot), { planks: 6, stone: 4 })
  assert.deepEqual(lotPrice('wharf', g, 2), { logs: 5 })
  assert.equal(lotBuildingName(g, 2, 'wharf'), 'Log wharf')
  assert.deepEqual(lotSalvage('wharf', g, 2), { logs: 2 })
  assert.deepEqual(lotPrice('wharf', g, 1), { stone: 6, planks: 6 }, 'Only East quay gets the log wharf')
  const original = structuredClone(g)
  delete original.logQuay
  assert.deepEqual(lotPrice('wharf', original, 2), { planks: 4 }, 'Existing logbooks keep the original terms')

  // Build Water sawmill -> produces 6 planks per 2 logs in 10s work, pauses when frozen
  assert(lotApply(g, { at: rapidsChuteLot, action: 'waterMill' }))
  lotAdvance(g, 40)
  assert.equal(lotWaterMillType(g), 'waterMill')
  assert(lotHasWaterPower(g))
  g.stock.logs = 12
  g.stock.planks = 0
  g.plots[rapidsChuteLot].autoSaw = false
  assert(lotApply(g, { at: rapidsChuteLot, action: 'saw' }))
  lotAdvance(g, 25)
  assert.equal(g.stock.planks, 6, 'Water sawmill saws 2 logs -> 6 planks')
  assert.equal(g.stock.logs, 10)

  // Dismantle preview flags waterPowerLost & half salvage
  const dm = lotDismantlePreview(g, rapidsChuteLot)
  assert.equal(dm.waterPowerLost, true)
  assert.deepEqual(dm.salvage, { logs: 3 })
  assert(lotApply(g, { at: rapidsChuteLot, action: 'remove' }))
  assert.equal(lotWaterMillType(g), null)
  assert.equal(g.stock.logs, 13)

  // Switch to Gristmill -> grinds 2 grain -> 8 food with 0 logs, unlocks 0-log inviteBread
  assert(lotApply(g, { at: rapidsChuteLot, action: 'gristMill' }))
  lotAdvance(g, 40)
  assert.equal(lotWaterMillType(g), 'gristMill')
  assert.deepEqual(lotPrice('inviteBread', g, hearthLot), { grain: 2 }, 'Gristmill inviteBread costs 0 logs')
  // Start a full batch after the meal at t=120 so we can check the recipe exactly.
  lotAdvance(g, 121 - g.time)
  g.stock.grain = 6
  g.stock.logs = 5
  g.stock.food = 10
  lotAdvance(g, 25)
  assert.equal(g.stock.logs, 5, 'Gristmill burns zero firewood')
  assert.equal(g.stock.food, 18)
  assert.equal(g.stock.grain, 4)
  assert.equal(g.totalBread, 8)

  // Freeze blocks waterMill/gristMill automation
  lotAdvance(g, 280 - lotDay(g))
  assert(lotFrozen(g))
  g.stock.grain = 8
  const beforeGrain = g.stock.grain
  g.stock.food = 8
  lotAdvance(g, 20)
  assert.equal(g.stock.grain, beforeGrain, 'Gristmill pauses when rapids freeze')
}

// Manual and automatic batches need open water for the walk out and
// work. Check the exact cutoff, including a shorter walk via a granary.
for (const mill of ['waterMill', 'gristMill']) {
  const at = rapidsChuteLot
  const saw = mill === 'waterMill'
  for (const manual of saw ? [true, false] : [false]) {
    for (const nearby of [false, true]) {
      const g = freshLots('rapids')
      if (nearby) g.plots[3].building = 'granary'
      const walk = lotWalk(g, at)
      if (nearby) assert(walk < lotWalk(freshLots('rapids'), at))
      g.plots[at].building = mill
      g.plots[at].autoSaw = saw && !manual
      g.stock = { logs: 30, food: 12, grain: 4, stone: 0, planks: 0 }
      g.time = 280 - walk - (saw ? 10 : 8) - (manual ? 0 : 1)
      const late = structuredClone(g)
      late.time++
      if (manual) {
        assert(lotApply(g, { at, action: 'saw' }))
        assert.match(lotIssue(late, { at, action: 'saw' }), /Too late/)
        assert(!lotApply(late, { at, action: 'saw' }))
      } else {
        lotAdvance(g, 1)
        lotAdvance(late, 1)
      }
      assert(lotBusy(g, at))
      assert(!lotBusy(late, at))
      assert.match(chuteStatus(late), /Too late/)
      lotAdvance(g, 280 - g.time)
      assert.match(chuteStatus(g), saw ? /Hauling 6 planks/ : /Hauling 8 food/)
      const load = lotBusy(g, at)
      assert.equal(millReceipt(load), undefined)
      lotAdvance(g, walk)
      assert.deepEqual(millReceipt(load), saw ? { label: '+6 planks', cue: 'boards' } : { label: '+8 food', cue: 'sack' })
      lotAdvance(late, g.time - late.time)
      assert.equal(g.stock[saw ? 'planks' : 'food'], saw ? 6 : 20)
      assert.deepEqual(late.stock, { logs: 30, food: 12, grain: 4, stone: 0, planks: 0 })
    }
  }
}

// Reproduce the reviewer's legal last-second resume. Older logbooks must
// replay as written, new villages can't manufacture flour on frozen falls.
{
  const at = rapidsChuteLot
  const trace = { version: 1, base: freshLots('rapids'), orders: [
    { time: 0, at, action: 'gristMill' }, { time: 0, at: 5, action: 'cut' },
    { time: 32, at, action: 'pause' }, { time: 32, at: 3, action: 'field' },
    { time: 32, at: 5, action: 'cut' }, { time: 278, at, action: 'pause' },
  ] }
  const modern = lotReplay(trace, 278)
  assert.equal(lotWinterForecast(modern).hardNights, 4)
  assert.equal(lotReplay(trace, 400).lastHard, 4)
  delete trace.base.rapidsRules
  assert.equal(lotReplay(trace, 400).lastHard, 3)
}

// Changing a reserve while stopped should not spend the cargo being saved.
for (const [at, building, action] of [[6, 'gristMill', 'hold'], [3, 'oven', 'hold'], [12, 'quarry', 'brace']]) {
  const g = freshLots('rapids')
  g.plots[at].building = building
  g.stock.grain = 12
  assert(lotApply(g, { at, action: 'pause' }))
  assert(lotApply(g, { at, action }))
  lotAdvance(g, 3)
  assert.equal(g.plots[at].rest, true)
  assert(!lotBusy(g, at))
  assert(lotApply(g, { at, action: 'pause' }))
  lotAdvance(g, 1)
  assert(lotBusy(g, at))
}

// A canceled automatic batch should not be silently re-ordered next tick.
{
  const g = freshLots('rapids')
  g.plots[rapidsChuteLot].building = 'waterMill'
  g.plots[rapidsChuteLot].autoSaw = true
  const logs = g.stock.logs
  lotAdvance(g, 1)
  assert.equal(lotBusy(g, rapidsChuteLot)?.kind, 'auto')
  assert(cancelStopsSaw(g, rapidsChuteLot))
  assert(lotApply(g, { at: rapidsChuteLot, action: 'cancel' }))
  lotAdvance(g, 1)
  assert(!lotBusy(g, rapidsChuteLot))
  assert.equal(g.stock.logs, logs)
  assert(lotApply(g, { at: rapidsChuteLot, action: 'autoSaw' }))
  lotAdvance(g, 1)
  assert(lotApply(g, { at: rapidsChuteLot, action: 'stopSaw' }))
  lotAdvance(g, 45)
  assert.equal(g.stock.planks, 6)
  assert(!lotBusy(g, rapidsChuteLot))
}

// 3. Convoy launch guards (requires water mill, bridge, 10 housed, open water, home food reserve)
{
  const g = freshLots('rapids')
  g.stock = { food: 80, logs: 40, grain: 40, planks: 40, stone: 40 }
  assert.match(lotIssue(g, { at: rapidsLandingLot, action: 'sendTimberRaft' }) ?? '', /water mill/i)
  g.plots[rapidsChuteLot].building = 'waterMill'
  assert.match(lotIssue(g, { at: rapidsLandingLot, action: 'sendTimberRaft' }) ?? '', /Portage bridge/i)
  g.plots[rapidsSpanLot].building = 'bridge'
  assert.match(lotIssue(g, { at: rapidsLandingLot, action: 'sendTimberRaft' }) ?? '', /House 10/)
  for (const at of [3, 4, 9, 10]) g.plots[at].building = 'house'
  g.population = 10
  g.stock.food = 42 // 36 cargo + 6 left < 10 population reserve
  assert.match(lotIssue(g, { at: rapidsLandingLot, action: 'sendFlourCanoes' }) ?? '', /Keep 10 food/)
  g.stock.food = 46 // exact 36 + 10
  assert.equal(lotIssue(g, { at: rapidsLandingLot, action: 'sendFlourCanoes' }), null)
  assert(convoyForecast(g, 'sendFlourCanoes') !== null)
  g.stock.food = 44
  g.plots[rapidsChuteLot].building = 'gristMill'
  lotAdvance(g, 25)
  assert.equal(g.stock.food, 52, 'Grind through the 44-food gap at ten residents')
  assert.equal(lotIssue(g, { at: rapidsLandingLot, action: 'sendFlourCanoes' }), null)
}

// 4. Timber dead-end recovery when all 4 woodlots are cleared
{
  const g = freshLots('rapids')
  for (const w of [5, 11, 14, 15]) {
    g.plots[w].cleared = true
    g.plots[w].stock = 0
  }
  g.stock.logs = 0
  assert(needsDriftwoodFallback(g))
  assert(lotOptions(g, hearthLot).includes('driftwood'))
  assert(lotApply(g, { at: hearthLot, action: 'driftwood' }))
  lotAdvance(g, 30)
  assert.equal(g.stock.logs, 2, 'Driftwood recovers logs at Basin landing')
}

// 5. Six winning routes from fresh t=0 with exact order replay.
function runStrategy(mode, options) {
  const trace = rapidsRoute(mode, options)
  return lotReplay(trace, trace.orders.at(-1).time)
}

const raftWin = runStrategy('watermill_raft')
assert.equal(raftWin.convoy?.action, 'sendTimberRaft')
assert.equal(raftWin.convoy?.mill, 'waterMill')
assert.equal(lotBuiltCount(raftWin, 'field'), 0, 'Timber raft route won with 0 wheat fields')
assert.equal(lotBuiltCount(raftWin, 'oven'), 0, 'Timber raft route won with 0 ovens')
assert.equal(lotBuiltCount(raftWin, 'wharf'), 0, 'Timber raft route won with 0 wharves')
assert(rapidsStory(raftWin).includes(upriverVillage))
assert(rapidsOutcome(raftWin).includes(upriverVillage))

const canoeWin = runStrategy('gristmill_canoes')
assert.equal(canoeWin.convoy?.action, 'sendFlourCanoes')
assert.equal(canoeWin.convoy?.mill, 'gristMill')
assert.equal(lotBuiltCount(canoeWin, 'quarry'), 0, 'Flour canoe route won with 0 quarries')
assert(canoeWin.tradesDone >= 1, 'Flour canoe route traded via natural East quay for bridge stone')
assert(rapidsStory(canoeWin).includes('Gristmill'))

// Fork the very same 22-second village and check that this choice affects
// the actual landscape, rather than only the final cargo button.
const sawVillage = runStrategy('watermill_raft', { sharedOpening: true })
const flourVillage = runStrategy('gristmill_canoes', { sharedOpening: true })
assert(sawVillage.arrival.woodsKept > flourVillage.arrival.woodsKept)
assert.equal(lotBuiltCount(sawVillage, 'field'), 0)
assert(lotBuiltCount(flourVillage, 'field') >= 2)
assert.equal(lotBuiltCount(flourVillage, 'quarry'), 0)

// A second pier replaces late fishing trips. The same sawmill opening
// can still leave three woods and two warm winters without a single trade.
{
  const t = rapidsRoute('watermill_raft', { sharedOpening: true })
  t.orders = t.orders.filter(o => o.time <= 400).concat([
    { time: 280, at: 1, action: 'ice' }, { time: 280, at: 2, action: 'ice' },
    { time: 401, at: 0, action: 'invite' }, { time: 420, at: 2, action: 'pier' },
    { time: 423, at: 9, action: 'house' }, { time: 453, at: 0, action: 'invite' },
    { time: 491, at: rapidsLandingLot, action: 'sendTimberRaft' },
  ]).sort((a, b) => a.time - b.time)
  const village = lotReplay(t, 491)
  assert.equal(village.tradesDone, 0)
  assert.equal(village.arrival.woodsKept, 3)
  assert.equal(lotWinterForecast(village).hardNights, 0)
  assert.equal(lotReplay(t, 800).warmWinters, 2)
}
const traded = runStrategy('gristmill_canoes', { sharedOpening: true, tradeSurplus: true })
assert(traded.tradesDone > flourVillage.tradesDone)
assert(traded.time < flourVillage.time, 'The late barge can bring launch forward')

// The gristmill can supply either expedition without ever needing a saw.
for (const [mode, shipment, trips] of [
  ['flour_trade', 'sendFlourCanoes', 3], ['import_raft', 'sendTimberRaft', 5],
]) {
  const imported = runStrategy(mode, { sharedOpening: true })
  assert.equal(imported.tradesDone, trips)
  assert.equal(imported.convoy.action, shipment)
  assert.equal(imported.convoy.mill, 'gristMill')
  for (const b of ['mill', 'quarry', 'waterMill']) assert(!lotBuilt(imported, b))
  assert.equal(imported.lastHard, 0)
  assert.equal(imported.arrival.woodsKept, 1)
  assert.equal(lotYear(imported), 2)
}

const retoolWin = runStrategy('retool_switch')
assert.equal(retoolWin.convoy?.action, 'sendFlourCanoes')
assert.equal(retoolWin.convoy?.mill, 'gristMill')

// The same ten neighbors can still change course after the thaw. Two
// additional flour barges cost food and bring the raft forward.
{
  const canoes = rapidsRoute('flour_trade')
  const pivot = rapidsRoute('spring_raft')
  const fork = canoes.orders.at(-2).time
  const atFork = lotReplay(canoes, fork)
  assert.deepEqual(lotReplay(pivot, fork), atFork)
  assert.equal(atFork.population, 10)
  assert.equal(convoyWork(atFork)?.at, 2)
  assert.deepEqual(launchOptions(atFork), [])
  const send = pivot.orders.at(-1)
  assert.equal(send.action, 'sendTimberRaft')
  const ready = lotReplay({ ...pivot, orders: pivot.orders.slice(0, -1) }, send.time)
  assert.deepEqual(launchOptions(ready), ['sendTimberRaft'])
  assert.equal(convoyWork(ready), undefined)
  assert.deepEqual(pivot.orders.filter(o => o.time > fork).map(o => o.action), ['tradeFood', 'tradeFood', send.action])
  const raft = lotReplay(pivot, send.time)
  const flour = lotReplay(canoes, canoes.orders.at(-1).time)
  assert.equal(flour.convoy.action, 'sendFlourCanoes')
  assert(raft.time < flour.time)
  assert(raft.stock.food < flour.stock.food)
}

// One legal village, two loads and one last chance to trade. All three
// branches can launch on the same tick. Check the prediction against play
// through thaw, including the barge that hasn't returned at departure.
{
  const trace = rapidsRoute('spring_raft')
  trace.orders.pop()
  const g = lotReplay(trace, 593)
  const send = 'sendFlourCanoes'
  assert.deepEqual(launchOptions(g), ['sendTimberRaft', send])
  const check = (action, hardNights) => {
    const village = structuredClone(g)
    const forecast = convoyForecast(g, action)
    assert.deepEqual(g, village, 'Previewing a cargo spends nothing')
    assert.equal(forecast.after.hardNights, hardNights)
    assert(lotApply(village, { at: rapidsLandingLot, action }))
    assert.match(rapidsOutcome(village), hardNights ? /still need food/ : /enough for winter/)
    lotAdvance(village, 800 - village.time)
    assert.equal(village.lastHard, hardNights)
    assert.deepEqual(village.stock, forecast.after.stock)
    assert.doesNotMatch(rapidsOutcome(village), /still need|enough for winter/)
    return forecast
  }
  check('sendTimberRaft', 0)
  const risk = check(send, 1)
  assert.deepEqual(risk.after.firstDeficit, { food: 2, logs: 0 })
  assert.match(convoyRisk(risk.before, risk.after, 87).text, /2 food on night 4/)
  assert(lotApply(g, { at: 2, action: 'tradeStone' }))
  assert.deepEqual(launchOptions(g), [send])
  assert.equal(check(send, 0).after.firstDeficit, undefined)
}

// The recording may include orders on either side of launch in the same
// second. Assess precisely the choice that was available at the dock.
{
  const trace = rapidsRoute('spring_raft')
  trace.orders.pop()
  const time = 593
  const run = { trace, time, events: [{ view: 'convoy ready', time: 485 }] }
  assert.equal(departureReview(run), null)
  const send = { time, at: rapidsLandingLot, action: 'sendFlourCanoes' }
  const trade = { time, at: 2, action: 'tradeStone' }
  trace.orders.push(send, trade)
  const risky = departureReview(run)
  assert.equal(risky.readyNoticeAt, 485)
  assert.equal(risky.secondsSinceLastOrder, 593 - 457)
  assert.deepEqual(risky.alternatives.map(a => a.forecast.hardNights), [0, 1])
  assert.equal(lotReplay(trace, time).stock.stone, 6)
  assert.equal(risky.stock.stone, 16, 'Exclude even same-second orders after dispatch')
  // A player can also send first, keep tending and avert the shortage
  // with a single trip on the ice. Preserve the risk they originally saw.
  trace.orders.splice(-1, 1, { time: 680, at: 1, action: 'ice' })
  const spring = lotReplay(trace, 800)
  assert.equal(spring.stock.food, 1)
  assert.equal(spring.lastHard, 0)
  assert.deepEqual(departureReview({ ...run, time: 800 }), risky)
  trace.orders.splice(-2, 2, trade, send)
  const safe = departureReview(run)
  assert.equal(safe.secondsSinceLastOrder, 0)
  assert.equal(safe.lastOrder.action, 'tradeStone')
  assert.match(safe.alternatives[0].issue, /stone/)
  assert.equal(safe.alternatives[1].forecast.hardNights, 0)
  const base = lotReplay(trace, time)
  assert.deepEqual(safe.alternatives[1].remaining, base.stock)
  assert.match(departureReview({ trace: { ...trace, base, orders: [] }, time }).detail, /predates/)
}

// A placed order changes the advice immediately but earns its check only at completion.
for (const mill of ['gristMill', 'waterMill']) {
  const g = freshLots('rapids')
  const order = { at: rapidsChuteLot, action: mill }
  assert(lotApply(g, order))
  assert.match(rapidsStatus(g).text, /0\/3 steps · Building mill/)
  assert.equal(rapidsStages(g)[0].detail, 'Building')
  assert(lotApply(g, { at: rapidsChuteLot, action: 'cancel' }))
  assert.equal(rapidsStages(g)[0].detail, 'Choose mill')
  assert(lotApply(g, order))
  lotAdvance(g, 40)
  assert.equal(rapidsStages(g)[0].detail, mill === 'gristMill' ? 'Gristmill' : 'Sawmill')
  g.stock.planks = 6
  g.stock.stone = 4
  assert(lotApply(g, { at: rapidsSpanLot, action: 'bridge' }))
  assert.match(rapidsStatus(g).text, /1\/3 steps · Building bridge/)
  assert.equal(rapidsStages(g)[1].detail, 'Building')
  assert.equal(convoyWork(g), undefined, 'Do not suggest importing stone for a paid bridge')
  lotAdvance(g, 60)
  assert.equal(rapidsStages(g)[1].detail, 'Open')
  assert.match(rapidsStatus(g).text, /2\/3 steps/)
}

// Check presentation helpers
{
  const cold = { hardNights: 2, firstShortage: 190, firstDeficit: { food: 0, logs: 1 } }
  const warm = { hardNights: 0, firstShortage: undefined, firstDeficit: undefined }
  assert.equal(convoyRisk(cold, cold, 100).tone, 'unchanged')
  assert.equal(convoyRisk(cold, { ...cold, firstDeficit: { food: 0, logs: 3 } }, 100).tone, 'caution')
  assert.equal(convoyRisk(warm, cold, 100).tone, 'caution')
  assert.match(convoyRisk(warm, cold, 100).text, /1 log on night 3/)
  const early = { ...warm, firstShortage: 10, firstDeficit: { food: 1, logs: 0 } }
  assert.equal(convoyRisk(warm, early, 100).tone, 'caution')
  assert.match(convoyRisk(warm, early, 100).text, /before freeze/)
  assert.equal(convoyRisk(warm, warm, 100).tone, 'outlook')
  const g = freshLots('rapids')
  assert.equal(rapidsStages(g).length, 3)
  assert.equal(rapidsStatus(g).ready, false)
  for (const choice of convoyChoices) {
    const offer = convoyOffer(g, choice)
    assert(offer.issue !== null)
    assert(offer.detail.length > 0)
  }
}

// The gristmill can leave the last batch to a regular sawmill. Waiting
// won't load the raft. One deliberate order does, without changing policy.
for (const planks of [12, 14]) {
  const g = freshLots('rapids')
  g.population = 10
  for (const at of [3, 9, 10, 13]) g.plots[at].building = 'house'
  g.plots[rapidsSpanLot].building = 'bridge'
  g.plots[rapidsChuteLot].building = 'gristMill'
  Object.assign(g.plots[4], { building: 'mill', autoSaw: true })
  Object.assign(g.plots[12], { building: 'quarry', brace: true })
  Object.assign(g.stock, { planks, stone: 18, logs: 12, food: 30 })
  lotAdvance(g, 30)
  assert.equal(g.stock.planks, planks)
  assert.deepEqual(launchOptions(g), [])
  const job = convoyWork(g)
  assert.equal(job.at, 4)
  assert.match(job.detail, /below 12 planks/)
  for (const stock of [{ food: 9 }, { logs: 11 }, { stone: 11 }, { planks: 10 }]) {
    const short = structuredClone(g)
    Object.assign(short.stock, stock)
    assert.notEqual(convoyWork(short)?.at, 4)
  }
  const shoring = structuredClone(g)
  shoring.stock.stone = 12
  assert.equal(convoyWork(shoring)?.at, 12)
  // Planks paid on departure can't be recovered. Six more stone will
  // bring the quarry to its target. There is no further load to stop.
  lotAdvance(shoring, 1)
  assert.equal(lotBusy(shoring, 12).gain.stone, 6)
  assert.notEqual(convoyWork(shoring)?.at, 12)
  shoring.stock.stone = 17
  assert.notEqual(convoyWork(shoring)?.at, 12)
  shoring.stock.stone = 11
  assert.equal(convoyWork(shoring)?.at, 12)
  assert.match(convoyWork(shoring)?.detail, /6 stone coming/)
  shoring.stock.stone = 5
  assert.notEqual(convoyWork(shoring)?.at, 12)
  assert.ok(lotApply(g, { at: job.at, action: 'saw' }))
  assert.equal(convoyWork(g), undefined)
  lotAdvance(g, 22)
  assert.deepEqual(launchOptions(g), ['sendTimberRaft'])
  assert.equal(convoyWork(g), undefined)
  assert.equal(g.plots[4].autoSaw, true)
}

// 5b. Paid Île aux Pommiers return visit (Pointe -> Sault): prices, home reserve,
// exact 2s+14s freeze cutoff, loaded-at-freeze delivery, abort refund, cancel/switch,
// simultaneous convoy safety, no tradesDone inflation, and counterfactual routes.
{
  const g = freshLots('rapids')
  assert.equal(g.islandVisit, undefined, 'Fresh rapids omits islandVisit for legacy checksum parity')
  assert.deepEqual(islandReturnChoices, ['islandPlanks', 'islandFood'])
  assert.equal(islandReturnName('islandPlanks'), 'Send 6 planks')
  assert.equal(islandReturnName('islandFood'), 'Send 22 food')
  assert(isIslandReturn('islandPlanks') && isIslandReturn('islandFood') && !isIslandReturn('tradeFood'))
  assert.deepEqual(lotPrice('islandPlanks', g, hearthLot), { planks: 6 })
  assert.deepEqual(lotPrice('islandFood', g, hearthLot), { food: 22 })
  assert.deepEqual(islandReturnGain('islandPlanks'), { stone: 4, food: 12 })
  assert.deepEqual(islandReturnGain('islandFood'), { stone: 4, planks: 6 })
  assert(lotOptions(g, hearthLot).includes('islandPlanks'))
  assert(lotOptions(g, hearthLot).includes('islandFood'))
  assert(!lotOptions(freshLots(false), hearthLot).includes('islandPlanks'), 'Only Sault offers the return boat')
  assert(!lotOptions(freshLots('headland'), hearthLot).includes('islandFood'), 'Pointe does not offer the Sault return boat')

  // Food reserve guard: keep >= population food at home
  g.stock.food = 25 // pop 4 -> needs 26
  assert.match(lotIssue(g, { at: hearthLot, action: 'islandFood' }) ?? '', /Keep 4 food/)
  assert.equal(islandReturnOffer(g, 'islandFood').detail, '25/26 food')
  g.stock.food = 26
  assert.equal(lotIssue(g, { at: hearthLot, action: 'islandFood' }), null)
  const fc = islandReturnForecast(g, 'islandFood')
  assert(fc !== null && fc.stock.food === 4)
  assert.equal(g.stock.food, 26, 'Forecast does not mutate live stores')

  // Cancel mid-voyage refunds 100% and lets player switch to the other offer; busy hearth blocks duplicate orders
  g.stock.planks = 6
  assert(lotApply(g, { at: hearthLot, action: 'islandPlanks' }))
  const job = islandVisitJob(g)
  assert(job && job.walk === 2 && job.work === 14 && job.kind === 'trade')
  assert.equal(g.stock.planks, 0)
  assert(!lotOptions(g, hearthLot).includes('islandPlanks'), 'Busy hearth rejects second visit')
  assert(!lotOptions(g, hearthLot).includes('islandFood'), 'Busy hearth rejects second visit')
  assert(!lotOptions(g, hearthLot).includes('driftwood'), 'Busy hearth blocks driftwood')
  assert(lotApply(g, { at: hearthLot, action: 'cancel' }))
  assert.equal(g.stock.planks, 6, 'Cancel refunds planks')
  assert.equal(g.islandVisit, undefined, 'Cancel keeps visit available')
  assert.equal(islandVisitJob(g), undefined)

  // Switch to islandFood, complete 18s round-trip -> sets islandVisit, does NOT inflate tradesDone
  assert(lotApply(g, { at: hearthLot, action: 'islandFood' }))
  lotAdvance(g, 18)
  assert.equal(g.islandVisit, 'islandFood')
  assert.equal(g.tradesDone, 0, 'Return visit stays separate from regular wharf barge count')
  assert.equal(g.stock.stone, 4)
  assert.equal(g.stock.planks, 12)
  assert(!lotOptions(g, hearthLot).includes('islandPlanks'), 'One visit per Sault settlement')
  assert(!lotOptions(g, hearthLot).includes('islandFood'), 'One visit per Sault settlement')

  // Exact freeze cutoff uses real walk (2s) + work (14s) = 16s before d=280:
  // d=264 loads by d=280 (already returning on freeze tick) and unloads at d=282!
  // d=265 is blocked as too late.
  const onTime = freshLots('rapids')
  onTime.stock = { food: 40, logs: 20, grain: 0, planks: 6, stone: 0 }
  onTime.time = 264
  const tooLate = structuredClone(onTime)
  tooLate.time = 265
  assert.equal(lotIssue(onTime, { at: hearthLot, action: 'islandPlanks' }), null)
  assert.match(lotIssue(tooLate, { at: hearthLot, action: 'islandPlanks' }) ?? '', /Too late/)
  assert(lotApply(onTime, { at: hearthLot, action: 'islandPlanks' }))
  lotAdvance(onTime, 16) // lands on freeze tick d=280 with age===16 (walk+work): loaded cargo stays in transit!
  assert.equal(lotDay(onTime), 280)
  assert(islandVisitJob(onTime), 'Loaded cargo already in transit survives freeze tick')
  lotAdvance(onTime, 2) // finishes 2s return walk at d=282
  assert.equal(onTime.islandVisit, 'islandPlanks')
  assert.equal(onTime.stock.stone, 4)
  assert.equal(onTime.tradesDone, 0)

  // Unloaded island boat caught on freeze tick aborts, refunds full cost, and leaves visit unused
  const aborted = freshLots('rapids')
  aborted.stock = { food: 40, logs: 20, grain: 0, planks: 6, stone: 0 }
  aborted.time = 264
  assert(lotApply(aborted, { at: hearthLot, action: 'islandPlanks' }))
  aborted.time = 279
  aborted.jobs[0].age = 10 // still loading (< 16) on freeze tick
  lotAdvance(aborted, 1)
  assert.equal(lotDay(aborted), 280)
  assert.equal(islandVisitJob(aborted), undefined)
  assert.equal(aborted.stock.planks, 6, 'Freeze abort refunds planks')
  assert.equal(aborted.islandVisit, undefined, 'Freeze abort does not spend the one-time visit')

  // Simultaneous convoy launch while island boat is in flight cannot double-spend or duplicate cargo
  const sim = freshLots('rapids')
  sim.plots[rapidsChuteLot].building = 'waterMill'
  sim.plots[rapidsSpanLot].building = 'bridge'
  for (const at of [3, 4, 9, 10]) sim.plots[at].building = 'house'
  sim.population = 10
  sim.stock = { food: 40, logs: 20, grain: 0, planks: 22, stone: 12 } // exact 6 boat + 16 raft planks
  assert(lotApply(sim, { at: hearthLot, action: 'islandPlanks' }))
  assert.equal(sim.stock.planks, 16)
  assert(lotApply(sim, { at: rapidsLandingLot, action: 'sendTimberRaft' }))
  assert.equal(sim.stock.planks, 0, 'Cannot double-spend planks across boat and raft')
  assert(lotOptions(sim, hearthLot).includes('cancel'), 'In-flight boat remains cancelable after celebration')
  assert(lotApply(sim, { at: hearthLot, action: 'cancel' }))
  assert.equal(sim.stock.planks, 6, 'Canceling in-flight boat refunds once without reopening visit after celebration')
  assert(!lotOptions(sim, hearthLot).includes('islandPlanks'))

  // convoyWork points Gristmill without stone to Basin landing only when eligible
  const gw = freshLots('rapids')
  gw.plots[rapidsChuteLot].building = 'gristMill'
  assert.equal(convoyWork(gw, false)?.at, 2)
  assert.equal(convoyWork(gw, true)?.at, hearthLot)

  // Counterfactual routes:
  // 1) Water sawmill + plank exchange bridges 136s earlier (before Quarry) without becoming a speed cheat
  const plankTrace = rapidsRoute('watermill_raft', { islandDeal: 'islandPlanks' })
  const plankWin = lotReplay(plankTrace, plankTrace.orders.at(-1).time)
  const plankBridgeAt = plankTrace.orders.find(o => o.action === 'bridge').time
  const plankQuarryAt = plankTrace.orders.find(o => o.action === 'quarry').time
  assert(plankBridgeAt < plankQuarryAt, `Plank return boat opens bridge (${plankBridgeAt}s) before Quarry (${plankQuarryAt}s)`)
  assert.equal(plankWin.islandVisit, 'islandPlanks')
  assert.equal(plankWin.tradesDone, 0)
  assert(rapidsStory(plankWin).includes('Île aux Pommiers'))

  // 2) Dual-pier Gristmill + ordinary Sawmill (0 wharf, 0 quarry) becomes a viable zero-shortage route!
  const dualTrace = rapidsRoute('gristmill_canoes', { islandDeal: 'islandFood', dualPier: true })
  const dualWin = lotReplay(dualTrace, dualTrace.orders.at(-1).time)
  assert.equal(lotBuiltCount(dualWin, 'pier'), 2, 'Both coves stay fishing piers')
  assert.equal(lotBuiltCount(dualWin, 'wharf'), 0, 'Zero wharves needed')
  assert.equal(lotBuiltCount(dualWin, 'quarry'), 0, 'Zero quarries needed')
  assert.equal(dualWin.islandVisit, 'islandFood')
  assert.equal(dualWin.tradesDone, 0)
  assert.equal(dualWin.lastHard, 0)
  assert(dualWin.time < canoeWin.time, `Dual-pier Gristmill (${dualWin.time}s) improves over 1-wharf route (${canoeWin.time}s)`)

  // Replay the recorded plan without the trade. Either opening would need
  // a different source of stone to build the bridge at the same moment.
  for (const [trace, win] of [[plankTrace, plankWin], [dualTrace, dualWin]]) {
    const result = islandReview(trace, win)
    assert.equal(result.sent, win.islandVisit)
    assert.equal(result.firstBlockedWithoutTrade.action, 'bridge')
    assert.equal(result.firstBlockedWithoutTrade.time, trace.orders.find(o => o.action === 'bridge').time)
    assert.match(result.firstBlockedWithoutTrade.issue, /stone/)
    assert.deepEqual(lotReplay(trace, win.time), win)
  }
}

{
  const base = freshLots('rapids')
  base.stock.planks = 6
  const trace = { version: 1, base, orders: [] }
  const read = time => islandReview(trace, lotReplay(trace, time))
  assert.equal(read(0), null)
  trace.orders.push({ at: hearthLot, action: 'islandPlanks', time: 0 })
  assert.equal(read(2).status, 'in transit')
  trace.orders.push({ at: hearthLot, action: 'cancel', time: 3 })
  assert.equal(read(3).status, 'returned without delivery')
  trace.orders.push({ at: hearthLot, action: 'islandPlanks', time: 3 })
  const result = read(21)
  assert.equal(result.time, 3, 'Keep the earlier cancellation even on a same-second retry')
  assert.equal(result.firstBlockedWithoutTrade, null, 'The player made no later orders')
  const delivered = lotReplay(trace, 21)
  assert.match(islandReview({ base: delivered, orders: [] }, delivered).detail, /predates/)
}

// 6. 25 deterministic exploratory runs verifying exact lotReplay stability
let seed = 606
const nextRand = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296)
for (let run = 0; run < 25; run++) {
  const g = freshLots('rapids')
  const trace = { version: 1, base: structuredClone(g), orders: [] }
  for (let step = 0; step < 30; step++) {
    lotAdvance(g, 15)
    const candidates = []
    for (let at = 0; at < rapidsSites.length; at++) {
      for (const action of lotOptions(g, at)) {
        if (!lotIssue(g, { at, action })) candidates.push({ at, action })
      }
    }
    if (candidates.length) {
      const pick = candidates[Math.floor(nextRand() * candidates.length)]
      assert(lotApply(g, pick))
      trace.orders.push({ ...pick, time: g.time })
    }
  }
  assert.deepEqual(lotReplay(trace, g.time), g, `Replay mismatch on exploratory run ${run}`)
}

console.log(
  `Level 6 (Sault-au-Moulin) checks passed: gorge detour & bridge (-14s), Water sawmill vs Gristmill & retooling, ` +
  `Timber raft (${raftWin.time}s, Y${lotYear(raftWin)}), Flour canoes (${canoeWin.time}s, 0 quarry), ` +
  `Retool switch (${retoolWin.time}s), driftwood recovery, and 25 replay runs.`
)
