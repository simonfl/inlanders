// The headland's short, player-facing summaries all read the live settlement rules.
import {
  hearthLot, lotBeds, lotBusy, lotCatchQuota, lotDay, lotFishYield, lotFoodTarget,
  lotFrozen, lotHoused, lotIssue, lotNeeds, lotPrice, lotQty, lotYearLength, reliefGoal,
  type LotGame, type LotGoods, type LotResource, type ReliefAction,
} from './longLots.ts'

export const cargoes: ReliefAction[] = ['sendProvisions', 'sendRepairs']
export const cargoName = (a: ReliefAction) => a === 'sendProvisions' ? 'Provisions' : 'Building supplies'
export const island = 'Île aux Pommiers'
export const islandEnding = 'Two sails for the island'

export function goodsText(goods: LotGoods) {
  return Object.entries(goods).map(([k, n]) => lotQty(n, k)).join(' + ')
}

export function aidStatus(g: LotGame) {
  const sent = g.boats!.length
  if (sent === 2) return { ready: false, text: 'Both boats sent · Revisit ›' }
  const ready = cargoes.some(action => !lotIssue(g, { at: hearthLot, action }))
  const housed = lotHoused(g)
  const goal = reliefGoal(g)
  const detail = ready ? 'Send ' + (sent ? 'last' : 'first') + ' boat' :
    housed < goal ? housed + '/' + goal + ' housed' :
    lotFrozen(g) ? 'Sail at thaw' :
    g.hunger || g.cold ? 'Meet urgent needs' : 'Gather cargo'
  return { ready, text: sent + '/2 boats · ' + detail + ' ›' }
}

export function crewStatus(g: LotGame) {
  const goal = reliefGoal(g)
  const beds = lotBeds(g)
  if (beds < goal) return lotQty((goal - beds) / 2, 'more houses') + ' needed · 2 beds each'
  if (g.population < goal) return lotFrozen(g) ? 'Welcome neighbors at thaw' : 'Welcome pairs at Point landing'
  return 'Keep ' + g.population + ' food at home · one per neighbor'
}

export function cargoOffer(g: LotGame, action: ReliefAction) {
  const cargo = lotPrice(action, g, hearthLot)
  const issue = lotIssue(g, { at: hearthLot, action })
  const missing = Object.entries(cargo).flatMap(([k, n]) => {
    const reserve = k === 'food' ? g.population : 0
    const short = n + reserve - g.stock[k as LotResource]
    return short > 0 ? [lotQty(short, k)] : []
  })
  if (!cargo.food && g.stock.food < g.population) missing.push(lotQty(g.population - g.stock.food, 'food'))
  const detail = missing.length ? 'Need ' + missing.join(' + ') : issue ? 'In stores' : 'Ready'
  const food = g.stock.food - (cargo.food ?? 0)
  const logs = g.stock.logs - (cargo.logs ?? 0)
  const needs = lotNeeds(g)
  return {
    cargo, issue, detail, food, logs,
    belowWinter: food < needs.winterFood || logs < needs.winterLogs,
  }
}

function refill(g: LotGame) {
  const day = lotDay(g)
  const until = (day < 100 ? 100 : day < 200 ? 200 : lotYearLength) - day
  return lotCatchQuota(g) + ' at ' + (day < 100 ? 'summer' : day < 200 ? 'autumn' : 'thaw') + ' in ' + until + 's'
}

export function catchStatus(g: LotGame) {
  return (lotFrozen(g) ? 'Ice fishing · 3 food per trip' : g.catchLeft + ' fish shared') + ' · ' + refill(g)
}

export function pierStatus(g: LotGame, at: number) {
  const job = lotBusy(g, at)
  if (job) return job.what + ' · ' + (job.walk * 2 + job.work - job.age) + 's left'
  if (lotFrozen(g)) return 'Frozen · ice fish for 3 food'
  if (g.plots[at].rest) return 'Paused'
  if (!g.catchLeft) return 'Fished out · ' + refill(g)
  if (g.stock.food >= lotFoodTarget(g)) return 'Stores full · resumes below ' + lotFoodTarget(g) + ' food'
  return 'Auto · ' + lotFishYield(g, at) + ' food/trip · ' + g.catchLeft + ' fish shared'
}

export function islandStory(g: LotGame) {
  const a = g.arrival!
  const provisions = g.boats!.filter(b => b.action === 'sendProvisions').length
  const outcome = [
    'The islanders raised new roofs and rebuilt the little quay. Fishing boats can tie up there again.',
    'The first dry roof on the island sheltered a shared supper. The families saved a place for the crew from the point.',
    'The islanders lit their ovens again. There was enough for every family and a hot meal for the crews.',
  ][provisions]
  const manifest = g.boats!.map(b => goodsText(b.cargo)).join('<br>')
  return '<p>' + outcome + '</p><p><b>Sent to ' + island + '</b><br>' + manifest +
    '</p><p class="fine">At the point · ' + a.population + ' neighbors · ' + lotQty(a.woodsKept, 'woodlots') +
    ' kept · ' + lotQty(a.trades, 'barge shipments') + ' · ' + a.breadBaked + ' bread baked</p>'
}
