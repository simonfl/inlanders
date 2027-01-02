// Can a player repeat one build order in all three coastal villages?
// Run with Node 24. All starts, payments, jobs and victories use the game rules.
import assert from 'node:assert/strict'
import { cargoes, cargoOffer, loadingForecast } from './client/src/year/headland.ts'
import {
  freshLots, hearthLot, lotApply, lotFrozen, lotIssue, lotReplay, lotTick, lotWinterForecast,
  lotYearLength, bluffLot, headlandBluffLot, rapidsBluffLot, rapidsChuteLot,
  rapidsSpanLot, rapidsLandingLot,
} from './client/src/year/longLots.ts'

// Same roles, different locations. Preserve the best cove for the first pier.
const sites = {
  parish: { map: false, cut: [10, 14, 16], yard: 13, mill: 7, east: 4, houses: [6, 8, 5, 9], rock: bluffLot },
  pointe: { map: 'headland', cut: [6, 7, 11], yard: 10, mill: 4, east: 2, houses: [3, 5, 8, 9], rock: headlandBluffLot },
  sault: { map: 'rapids', cut: [5, 11, 15], yard: 14, mill: 4, east: 2, houses: [3, 10, 9, 13], rock: rapidsBluffLot },
}

function plans(village) {
  const p = sites[village]
  const start = [...p.cut.map(i => [i, 'cut']), [1, 'pier'], [p.yard, 'yard']]
  const saw = [p.mill, 'mill']
  const [one, two, three, four] = p.houses.map(i => [i, 'house'])
  const invite = [0, 'invite']
  const six = [one, [p.east, 'pier'], two, invite]
  const ten = [three, four, invite, invite]
  const quarry = [p.rock, 'quarry']
  const shared = [...start, saw, ...six, ...ten, quarry]
  if (village === 'parish') {
    const wharf = [2, 'wharf']
    const close = [[2, 'tradeStone'], [2, 'tradeStone'], [12, 'hall'], [12, 'charter']]
    return {
      shared: [...shared, wharf, ...close],
      earlyWharf: [...start, saw, ...six, quarry, wharf, ...ten, ...close],
    }
  }
  if (village === 'pointe') {
    const aid = [0, 'sendRepairs']
    return {
      shared: [...shared, aid, aid],
      earlyAid: [...start, saw, ...six, quarry, aid, ...ten, aid],
    }
  }
  const wheel = [rapidsChuteLot, 'waterMill']
  const bridge = [rapidsSpanLot, 'bridge']
  const raft = [rapidsLandingLot, 'sendTimberRaft']
  // The two return trips assume a completed Pointe in the same browser.
  const extraCuts = p.cut.slice(0, 2).map(i => [i, 'cut'])
  const exchange = (action, extra = []) => [...start, ...extra, wheel, [0, action], bridge, ...six, quarry, ...ten, raft]
  return {
    shared: [...shared, wheel, bridge, raft],
    earlyWheel: [...start, wheel, ...six, quarry, bridge, ...ten, raft],
    earlyBridge: [...start, wheel, quarry, bridge, ...six, ...ten, raft],
    payFood: exchange('islandFood'),
    payPlanks: exchange('islandPlanks'),
    cutThenFood: exchange('islandFood', extraCuts),
    cutThenPlanks: exchange('islandPlanks', extraCuts),
  }
}

// One order per interval. Blocked orders wait in place. Ice fishing can
// take priority when the forecast predicts a food debt.
export function attempt(village, plan, interval, allowIce, shoreAfter) {
  assert.ok(Number.isInteger(interval) && interval > 0)
  const p = sites[village]
  const queue = plans(village)[plan]
  if (shoreAfter) {
    const i = queue.findIndex(([, action]) => action === shoreAfter)
    assert.ok(i >= 0, 'Missing stone purchase ' + shoreAfter)
    queue.splice(i + 1, 0, [p.rock, 'brace'])
  }
  const game = freshLots(p.map)
  const trace = { version: 1, base: structuredClone(game), orders: [] }
  let debt = false, ice = 0, gap = 0
  while (game.time < 4 * lotYearLength && !game.celebrated) {
    if (game.time % interval === 0 && queue.length) {
      let [at, action] = queue[0]
      if (allowIce && lotFrozen(game) && lotWinterForecast(game).firstDeficit?.food) {
        const shore = [1, p.east].find(i => !lotIssue(game, { at: i, action: 'ice' }))
        if (shore !== undefined) [at, action] = [shore, 'ice']
      }
      if (!lotIssue(game, { at, action })) {
        assert.ok(lotApply(game, { at, action }))
        gap = Math.max(gap, game.time - (trace.orders.at(-1)?.time ?? 0))
        trace.orders.push({ time: game.time, at, action })
        if (action === 'ice') ice++
        else queue.shift()
      }
    }
    if (!game.celebrated) lotTick(game)
    debt ||= !!(game.hunger || game.cold)
  }
  assert.deepEqual(lotReplay(trace, game.time), game)
  assert.ok(game.celebrated || queue.length, 'Completed order list without reaching the goal')
  const when = action => trace.orders.find(o => o.action === action)?.time
  return { trace, finish: game.celebrated || null, debt, ice, gap, bridge: when('bridge'), firstBoat: when('sendRepairs') }
}

const intervals = Array.from({ length: 17 }, (_, i) => i + 4)

function span(values) {
  const numbers = values.filter(Number.isFinite)
  return numbers.length ? Math.min(...numbers) + '–' + Math.max(...numbers) : ''
}
function compare(village) {
  const runs = []
  for (const plan of Object.keys(plans(village))) {
    for (const fishing of plan === 'shared' ? [false, true] : [true]) {
      const attempts = intervals.map(i => attempt(village, plan, i, fishing))
      const wins = attempts.filter(x => x.finish)
      runs.push({
        plan, fishing, orders: plans(village)[plan].length, wins: wins.length,
        debtFreeWins: wins.filter(x => !x.debt).length,
        iceOrders: span(wins.map(x => x.ice)), finish: span(wins.map(x => x.finish)),
        longestGap: span(wins.map(x => x.gap)), bridge: span(wins.map(x => x.bridge)),
        firstBoat: span(wins.map(x => x.firstBoat)),
      })
    }
  }
  console.log(village, '· one decision every 4–20 sim seconds ·', intervals.length, 'runs per plan · four-year limit')
  console.table(runs)
}

// Does the same standing order pay off when the next project changes?
// Spend planks on larger loads after the first use of stone, even if the
// village still needs planks for new homes. Both routes keep ice fishing.
function compareShoring() {
  const rows = []
  for (const [village, purchase, alternate] of [
    ['parish', 'wharf', 'earlyWharf'],
    ['pointe', 'sendRepairs', 'earlyAid'],
    ['sault', 'bridge', 'earlyBridge'],
  ]) {
    for (const plan of ['shared', alternate]) {
      const saved = intervals.map(i => {
        const plain = attempt(village, plan, i, true)
        const shored = attempt(village, plan, i, true, purchase)
        assert.ok(plain.finish && shored.finish, village + ' ' + plan + ' at ' + i + 's did not finish')
        return plain.finish - shored.finish
      })
      rows.push({
        village, plan, purchase, earlier: saved.filter(t => t > 0).length,
        same: saved.filter(t => !t).length, later: saved.filter(t => t < 0).length,
        secondsSaved: span(saved), at16s: saved[intervals.indexOf(16)],
      })
    }
  }
  console.log('Shore up after the first stone purchase · positive seconds mean an earlier win')
  console.table(rows)
}

// Both first cargoes must be affordable at the same instant. Replay the
// opening up to (but excluding) the first departure, then let the village
// work until both choices are available on the player's decision clock.
function compareCargo(interval) {
  const { trace } = attempt('pointe', 'shared', interval, true)
  const first = trace.orders.findIndex(o => cargoes.includes(o.action))
  assert.ok(first > 0, 'No Pointe departure at interval ' + interval)
  const prefix = { ...trace, orders: trace.orders.slice(0, first) }
  const start = lotReplay(prefix, prefix.orders.at(-1).time)
  const limit = 4 * lotYearLength
  do {
    lotTick(start)
    assert.ok(start.time < limit, 'No paired choice at interval ' + interval)
  } while (start.time % interval || cargoes.some(a => cargoOffer(start, a).issue))

  function sail(action, shore = false) {
    const game = structuredClone(start)
    const orders = prefix.orders.slice()
    function order(at, action) {
      const o = { at, action, time: game.time }
      assert.ok(lotApply(game, o))
      orders.push(o)
    }
    const forecast = loadingForecast(game, action).after.hardNights
    order(hearthLot, action)
    while (!game.celebrated && game.time < limit) {
      lotTick(game)
      if (game.time % interval) continue
      const next = cargoes.find(a => !lotIssue(game, { at: hearthLot, action: a }))
      if (next) order(hearthLot, next)
      else if (shore && game.time === start.time + interval) {
        order(headlandBluffLot, 'brace')
      }
    }
    assert.deepEqual(lotReplay({ ...prefix, orders }, game.time), game)
    assert.ok(game.celebrated, 'No second boat after ' + action + ' at interval ' + interval)
    return { finish: game.celebrated, forecast, brace: orders.find(o => o.action === 'brace')?.time }
  }

  const food = sail('sendProvisions')
  const supplies = sail('sendRepairs')
  const shored = sail('sendProvisions', true)
  return {
    interval, first: start.time, food: start.stock.food, stone: start.stock.stone,
    brace: shored.brace ?? '',
    foodFirst: food.finish, suppliesFirst: supplies.finish, foodThenShore: shored.finish,
    forecastAfterFood: food.forecast, forecastAfterSupplies: supplies.forecast,
  }
}

if (import.meta.main) {
  for (const village of Object.keys(sites)) compare(village)
  compareShoring()
  console.log('Pointe · second departure time by first cargo · forecasts count hard nights after the first load')
  console.table(intervals.map(compareCargo))
}
