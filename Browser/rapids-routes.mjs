// Legal orders for deterministic comparisons and isolated browser playtests.
// Run with node --experimental-strip-types. No changes to player checkpoints.
import assert from 'node:assert/strict'
import {
  freshLots,
  hearthLot,
  lotAdvance,
  lotApply,
  lotBeds,
  lotBridgeBuilt,
  lotBuilt,
  lotBusy,
  lotFrozen,
  lotHasWaterPower,
  lotHoused,
  lotIssue,
  lotNeeds,
  lotReplay,
  lotWaterMillType,
  rapidsBluffLot,
  rapidsChuteLot,
  rapidsLandingLot,
  rapidsSites,
  rapidsSpanLot,
} from './client/src/year/longLots.ts'

export function rapidsRoute(mode, { sharedOpening = false, tradeSurplus = false, islandDeal = null, dualPier = false } = {}) {
  const pivot = mode === 'spring_raft'
  const allByBarge = mode === 'flour_trade' || mode === 'import_raft' || pivot
  const sendRaft = mode === 'watermill_raft' || mode === 'import_raft' || pivot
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
    if (islandDeal && !g.islandVisit && !lotBusy(g, hearthLot)) {
      act(hearthLot, islandDeal)
    }
    if (dualPier && !lotBuilt(g, 'wharf') && !g.plots[2].building && !lotBusy(g, 2) && lotBuilt(g, 'pier')) {
      act(2, 'pier')
    }
    // Welcome neighbors as soon as beds & food/flour allow
    if (g.population < 10 && lotBeds(g) >= g.population + 2) {
      act(hearthLot, 'inviteBread') || act(hearthLot, 'invite')
    }
    // Try launching target convoy once ready
    if (act(rapidsLandingLot, sendRaft ? 'sendTimberRaft' : 'sendFlourCanoes')) break

    if (mode === 'watermill_raft') {
      // Water sawmill + shored Quarry + West eddy pier + Wood yard -> Timber & stone raft (0 fields, 0 ovens, 0 wharves!)
      if (!lotBuilt(g, 'pier') && !lotBusy(g, 1)) act(1, 'pier')
      if (!lotBuilt(g, 'waterMill') && !lotBusy(g, rapidsChuteLot)) act(rapidsChuteLot, 'waterMill')
      if (!lotBuilt(g, 'yard') && !lotBusy(g, 14) && lotBuilt(g, 'waterMill')) act(14, 'yard')
      if ((!islandDeal || lotBridgeBuilt(g)) && !lotBuilt(g, 'quarry') && !lotBusy(g, rapidsBluffLot) && lotBuilt(g, 'waterMill')) {
        act(rapidsBluffLot, 'quarry')
      }
      if (lotBuilt(g, 'quarry') && !g.plots[rapidsBluffLot].brace && g.stock.planks >= 10) act(rapidsBluffLot, 'brace')
      if (!lotBridgeBuilt(g) && !lotBusy(g, rapidsSpanLot) && (islandDeal || lotBuilt(g, 'quarry'))) act(rapidsSpanLot, 'bridge')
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
    } else if (mode === 'gristmill_canoes' || allByBarge) {
      // Eat or export the flour. Three barges buy the houses and bridge.
      // Five buy those and the entire plank/stone cargo of a raft.
      if (!lotBuilt(g, 'pier') && !lotBusy(g, 1)) act(1, 'pier')
      if (!lotBuilt(g, 'field') && !lotBusy(g, 3)) act(3, 'field')
      if (!lotBuilt(g, 'gristMill') && !lotBusy(g, rapidsChuteLot)) act(rapidsChuteLot, 'gristMill')
      if (!allByBarge && !lotBuilt(g, 'mill') && !lotBusy(g, 4) && lotBuilt(g, 'gristMill')) act(4, 'mill')
      if (!dualPier && !lotBuilt(g, 'wharf') && !lotBusy(g, 2) && (allByBarge || lotBuilt(g, 'mill'))) act(2, 'wharf')
      const buyRaft = sendRaft && (!pivot || lotHoused(g) >= 10)
      const imports = Math.max(0, (allByBarge ? (buyRaft ? 5 : 3) : 1) - (islandDeal === 'islandFood' ? 1 : 0))
      if (lotBuilt(g, 'wharf') && g.tradesDone < imports && g.stock.food >= 20) act(2, 'tradeFood')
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
        for (const at of allByBarge ? [10, 4, 5, 11] : [10, 5, 11, 15]) {
          const s = rapidsSites[at]
          if (s.terrain === 'woods' && !g.plots[at].cleared && !g.plots[at].building && !lotBusy(g, at) && lotBeds(g) < 10) {
            if (act(at, 'clear')) break
          } else if ((s.terrain === 'land' || g.plots[at].cleared) && !g.plots[at].building && !lotBusy(g, at)) {
            if (act(at, 'house')) break
          }
        }
      }
      // Leave grain for the canoes if an exceptional harvest fills the stores.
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
  return trace
}
