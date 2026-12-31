import assert from 'node:assert/strict'
import { bridgeDeck, followApproach, granaryTrip, rapidsApproach } from './client/src/year/coast.ts'
import {
  freshLots,
  hearthLot,
  isStandingWood,
  lotAdvance,
  lotApply,
  lotBeds,
  lotBridgeBuilt,
  lotBridgePreview,
  lotBuilt,
  lotBuiltCount,
  lotBusy,
  lotDay,
  lotDismantlePreview,
  lotFrozen,
  lotHasWaterPower,
  lotHoused,
  lotIssue,
  lotNeeds,
  lotOptions,
  lotPrice,
  lotReplay,
  lotSeason,
  lotSitesFor,
  lotWalk,
  lotWaterMillType,
  lotYear,
  needsDriftwoodFallback,
  rapidsBluffLot,
  rapidsChuteLot,
  rapidsLandingLot,
  rapidsSites,
  rapidsSpanLot,
} from './client/src/year/longLots.ts'
import {
  convoyChoices,
  convoyForecast,
  convoyOffer,
  convoyRisk,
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

// 2. Water sawmill vs Gristmill mechanics, winter freeze pause, 0-log inviteBread, and reversible retooling
{
  const g = freshLots('rapids')
  assert.deepEqual(lotOptions(g, rapidsChuteLot), ['waterMill', 'gristMill'])
  assert.deepEqual(lotOptions(g, rapidsSpanLot), ['bridge'])
  assert.deepEqual(lotOptions(g, rapidsLandingLot), ['sendTimberRaft', 'sendFlourCanoes'])
  assert.deepEqual(lotPrice('waterMill', g, rapidsChuteLot), { logs: 6 })
  assert.deepEqual(lotPrice('gristMill', g, rapidsChuteLot), { logs: 6 })
  assert.deepEqual(lotPrice('bridge', g, rapidsSpanLot), { planks: 6, stone: 4 })
  assert.deepEqual(lotPrice('wharf', g, 2), { planks: 4 }, 'East quay is natural quay')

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

// A canceled automatic batch should not be silently re-ordered next tick.
{
  const g = freshLots('rapids')
  g.plots[rapidsChuteLot].building = 'waterMill'
  g.plots[rapidsChuteLot].autoSaw = true
  const logs = g.stock.logs
  lotAdvance(g, 1)
  assert.equal(lotBusy(g, rapidsChuteLot)?.kind, 'auto')
  assert(lotApply(g, { at: rapidsChuteLot, action: 'cancel' }))
  lotAdvance(g, 1)
  assert(!lotBusy(g, rapidsChuteLot))
  assert.equal(g.stock.logs, logs)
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

// 5. Three distinct full winning routes from fresh t=0 (verified with exact lotReplay!)
function runStrategy(mode, { sharedOpening = false, tradeSurplus = false } = {}) {
  const g = freshLots('rapids')
  const trace = { version: 1, base: structuredClone(g), orders: [] }
  const act = (at, action) => {
    if (lotIssue(g, { at, action })) return false
    assert(lotApply(g, { at, action }))
    trace.orders.push({ at, action, time: g.time })
    return true
  }

  if (sharedOpening) {
    assert(act(1, 'pier') && act(5, 'cut'))
    lotAdvance(g, 1)
    assert(act(11, 'cut'))
    lotAdvance(g, 1)
    assert(act(14, 'cut'))
    lotAdvance(g, 20)
  }

  let switched = false
  for (let t = 0; t < 1600 && !g.celebrated; t++) {
    // Welcome neighbors as soon as beds & food/flour allow
    if (g.population < 10 && lotBeds(g) >= g.population + 2) {
      act(hearthLot, 'inviteBread') || act(hearthLot, 'invite')
    }
    // Try launching target convoy once ready
    if (mode === 'watermill_raft') {
      if (act(rapidsLandingLot, 'sendTimberRaft')) break
    } else {
      if (act(rapidsLandingLot, 'sendFlourCanoes')) break
    }

    if (mode === 'watermill_raft') {
      // Water sawmill + shored Quarry + West eddy pier + Wood yard -> Timber & stone raft (0 fields, 0 ovens, 0 wharves!)
      if (!lotBuilt(g, 'pier') && !lotBusy(g, 1)) act(1, 'pier')
      if (!lotBuilt(g, 'waterMill') && !lotBusy(g, rapidsChuteLot)) act(rapidsChuteLot, 'waterMill')
      if (!lotBuilt(g, 'yard') && !lotBusy(g, 14) && lotBuilt(g, 'waterMill')) act(14, 'yard')
      if (!lotBuilt(g, 'quarry') && !lotBusy(g, rapidsBluffLot) && lotBuilt(g, 'waterMill')) act(rapidsBluffLot, 'quarry')
      if (lotBuilt(g, 'quarry') && !g.plots[rapidsBluffLot].brace && g.stock.planks >= 10) act(rapidsBluffLot, 'brace')
      if (!lotBridgeBuilt(g) && !lotBusy(g, rapidsSpanLot) && lotBuilt(g, 'quarry')) act(rapidsSpanLot, 'bridge')
      if (lotBeds(g) < 10) {
        for (const at of [4, 3, 10, 9]) {
          if (!g.plots[at].building && !lotBusy(g, at) && g.stock.planks >= 4 && (lotBridgeBuilt(g) || at < 8)) {
            if (act(at, 'house')) break
          }
        }
      }
      if (!lotFrozen(g) && g.stock.logs < 16) {
        for (const w of [5, 11, 15]) if (act(w, 'cut')) break
      }
      if (lotFrozen(g) && g.stock.food < lotNeeds(g).winterFood) act(1, 'ice') || act(2, 'ice')
      if (!lotFrozen(g) && g.stock.food < 14 && g.catchLeft > 0) act(2, 'fish')
    } else if (mode === 'gristmill_canoes') {
      // Gristmill + 3 fertile wheat fields + East quay natural wharf (tradeFood for 4 stone!) -> Flour & provision canoes (0 quarries!)
      if (!lotBuilt(g, 'pier') && !lotBusy(g, 1)) act(1, 'pier')
      if (!lotBuilt(g, 'field') && !lotBusy(g, 3)) act(3, 'field')
      if (!lotBuilt(g, 'gristMill') && !lotBusy(g, rapidsChuteLot)) act(rapidsChuteLot, 'gristMill')
      if (!lotBuilt(g, 'mill') && !lotBusy(g, 4) && lotBuilt(g, 'gristMill')) act(4, 'mill')
      if (!lotBuilt(g, 'wharf') && !lotBusy(g, 2) && lotBuilt(g, 'mill')) act(2, 'wharf')
      // Export food at East quay natural wharf for the 4 stone needed for Portage bridge (ZERO quarry!)
      if (lotBuilt(g, 'wharf') && !lotBridgeBuilt(g) && g.stock.stone < 4 && g.stock.food >= 20) act(2, 'tradeFood')
      // Selling spare planks helps only if the mill leaves logs for the canoes.
      if (tradeSurplus && lotHoused(g) >= 10 && g.tradesDone === 1 && !lotBusy(g, 2)) {
        if (g.plots[4].autoSaw) act(4, 'stopSaw')
        act(2, 'tradePlanks')
      }
      if (!lotBridgeBuilt(g) && !lotBusy(g, rapidsSpanLot) && g.stock.stone >= 4) act(rapidsSpanLot, 'bridge')
      // Plant rich upland wheat fields once bridge is open
      if (lotBridgeBuilt(g)) {
        if (!g.plots[9].building && !lotBusy(g, 9)) act(9, 'field')
        if (!g.plots[13].building && !lotBusy(g, 13)) act(13, 'field')
        if (!lotBuilt(g, 'yard') && !lotBusy(g, 14)) act(14, 'yard')
      }
      if (lotBeds(g) < 10 && lotBridgeBuilt(g)) {
        // Clear East pine or build on Bridge head & cleared woodlots so all 3 fertile fields stay wheat!
        for (const at of [10, 5, 11, 15]) {
          const s = rapidsSites[at]
          if (s.terrain === 'woods' && !g.plots[at].cleared && !g.plots[at].building && !lotBusy(g, at) && lotBeds(g) < 10) {
            if (act(at, 'clear')) break
          } else if ((s.terrain === 'land' || g.plots[at].cleared) && !g.plots[at].building && !lotBusy(g, at)) {
            if (act(at, 'house')) break
          }
        }
      }
      // Pause gristMill once food is plentiful so 16 grain accumulates cleanly for Flour & provision canoes!
      if (lotBuilt(g, 'gristMill') && !g.plots[rapidsChuteLot].rest && g.stock.food >= 52 && g.stock.grain < 18) {
        act(rapidsChuteLot, 'pause')
      } else if (lotBuilt(g, 'gristMill') && g.plots[rapidsChuteLot].rest && g.stock.food < 46) {
        act(rapidsChuteLot, 'pause')
      }
      if (!lotFrozen(g) && g.stock.logs < 14) {
        for (const w of [5, 11, 14, 15]) if (act(w, 'cut')) break
      }
      if (lotFrozen(g) && g.stock.food < lotNeeds(g).winterFood) act(1, 'ice')
    } else if (mode === 'retool_switch') {
      // Open with Water sawmill to boom planks & build Portage bridge + 4 houses, then RETOOL Mill chute -> Gristmill -> Flour canoes!
      if (!lotBuilt(g, 'pier') && !lotBusy(g, 1)) act(1, 'pier')
      if (!switched && !lotHasWaterPower(g) && !lotBusy(g, rapidsChuteLot)) act(rapidsChuteLot, 'waterMill')
      if (!lotBuilt(g, 'wharf') && !lotBusy(g, 2) && lotBuilt(g, 'waterMill')) act(2, 'wharf')
      if (lotBuilt(g, 'wharf') && !lotBridgeBuilt(g) && g.stock.stone < 4 && g.stock.food >= 20) act(2, 'tradeFood')
      if (!lotBridgeBuilt(g) && !lotBusy(g, rapidsSpanLot) && g.stock.stone >= 4) act(rapidsSpanLot, 'bridge')
      if (lotBeds(g) < 10 && lotBridgeBuilt(g)) {
        for (const at of [4, 10, 5, 11]) {
          const s = rapidsSites[at]
          if (s.terrain === 'woods' && !g.plots[at].cleared && !g.plots[at].building && !lotBusy(g, at)) {
            if (act(at, 'clear')) break
          } else if ((s.terrain === 'land' || g.plots[at].cleared) && !g.plots[at].building && !lotBusy(g, at)) {
            if (act(at, 'house')) break
          }
        }
      }
      if (!g.plots[3].building && !lotBusy(g, 3) && lotBuilt(g, 'waterMill')) act(3, 'field')
      if (lotBridgeBuilt(g) && !g.plots[9].building && !lotBusy(g, 9)) act(9, 'field')
      if (lotBridgeBuilt(g) && !g.plots[13].building && !lotBusy(g, 13)) act(13, 'field')
      // Retool Water sawmill -> Gristmill once bridge & 10 beds are built!
      if (!switched && lotBridgeBuilt(g) && lotBeds(g) >= 10 && lotWaterMillType(g) === 'waterMill' && !lotBusy(g, rapidsChuteLot)) {
        if (act(rapidsChuteLot, 'remove')) switched = true
      }
      if (switched && !lotHasWaterPower(g) && !lotBusy(g, rapidsChuteLot)) act(rapidsChuteLot, 'gristMill')
      if (switched && lotBuilt(g, 'gristMill') && !g.plots[rapidsChuteLot].rest && g.stock.food >= 52 && g.stock.grain < 18) {
        act(rapidsChuteLot, 'pause')
      }
      if (!lotFrozen(g) && g.stock.logs < 14) {
        for (const w of [5, 11, 14, 15]) if (act(w, 'cut')) break
      }
      if (lotFrozen(g) && g.stock.food < lotNeeds(g).winterFood) act(1, 'ice')
    }
    lotAdvance(g, 1)
  }

  assert(g.celebrated > 0, `Route ${mode} did not win within 1600s (pop=${g.population}/${lotBeds(g)}, bridge=${lotBridgeBuilt(g)}, mill=${lotWaterMillType(g)}, stock=${JSON.stringify(g.stock)})`)
  assert.deepEqual(lotReplay(trace, g.time), g, `Exact replay failed for ${mode}`)
  return g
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
const traded = runStrategy('gristmill_canoes', { sharedOpening: true, tradeSurplus: true })
assert(traded.tradesDone > flourVillage.tradesDone)
assert(traded.time < flourVillage.time, 'The late barge can bring launch forward')

const retoolWin = runStrategy('retool_switch')
assert.equal(retoolWin.convoy?.action, 'sendFlourCanoes')
assert.equal(retoolWin.convoy?.mill, 'gristMill')

// Check presentation helpers
{
  const cold = { hardNights: 2, firstShortage: 200 }
  const warm = { hardNights: 0, firstShortage: undefined }
  assert.equal(convoyRisk(cold, cold, 100).tone, 'unchanged')
  assert.equal(convoyRisk(warm, cold, 100).tone, 'caution')
  assert.equal(convoyRisk(warm, { ...warm, firstShortage: 10 }, 100).tone, 'caution')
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
