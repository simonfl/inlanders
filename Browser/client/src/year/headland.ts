// The headland's short, player-facing summaries all read the live settlement rules.
import {
  foodWorkWait, hearthLot, lotApply, lotBeds, lotBuilt, lotBusy, lotCatchQuota, lotDay, lotFishYield, lotFoodTarget, lotNearWheat,
  lotFrozen, lotHoused, lotIssue, lotPrice, lotQty, lotWinterForecast, lotYearLength, reliefGoal,
  type LotGame, type LotGoods, type LotJob, type LotResource, type ReliefAction,
} from './longLots.ts'

export const cargoes: ReliefAction[] = ['sendProvisions', 'sendRepairs']
export const cargoName = (a: ReliefAction) => a === 'sendProvisions' ? 'Provisions' : 'Building supplies'
export const island = 'Île aux Pommiers'
export const islandEnding = 'Two sails for the island'

export function goodsText(goods: LotGoods) {
  return Object.entries(goods).map(([k, n]) => lotQty(n, k)).join(' + ')
}

export function canWelcome(g: LotGame) {
  return !lotIssue(g, { at: hearthLot, action: 'invite' }) || !lotIssue(g, { at: hearthLot, action: 'inviteBread' })
}

export function landingHint(g: LotGame) {
  const goal = reliefGoal(g)
  if (!g.celebrated && g.population >= goal) return lotBeds(g) >= goal ? 'Crew ready' : 'Need ' + goal + ' beds'
  if (canWelcome(g)) return 'Welcome 2'
  if (g.celebrated || g.population >= 12) return g.population + ' neighbors'
  if (lotFrozen(g)) return 'At thaw'
  if (lotBeds(g) < g.population + 2) return 'Need ' + (g.population + 2) + ' beds'
  if (g.hunger || g.cold) return 'Relief first'
  return lotBuilt(g, 'oven') ? 'Food or bread' : 'Need 6 food'
}

export function jobLabel(j: LotJob) {
  if (j.what === 'Grinding' || j.what === 'Water sawing') {
    if (j.age < j.walk) return 'To the mill'
    if (j.age >= j.walk + j.work) return 'Hauling ' + goodsText(j.gain)
  }
  if (j.kind !== 'trade') return j.what
  const atSea = j.age - j.walk
  if (atSea < 0) return j.what === 'Loading island boat' ? j.what : 'Loading barge'
  if (atSea < j.work / 2) return 'Exporting ' + goodsText(j.cost)
  return (atSea < j.work ? 'Returning with ' : 'Unloading ') + goodsText(j.gain)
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
  return 'Crew ready'
}

export const homeReserve = (g: LotGame) => Math.max(reliefGoal(g), g.population)

export function cargoOffer(g: LotGame, action: ReliefAction) {
  const cargo = lotPrice(action, g, hearthLot)
  const issue = lotIssue(g, { at: hearthLot, action })
  const required = { ...cargo, food: (cargo.food ?? 0) + homeReserve(g) }
  const progress = Object.entries(required).map(([k, n]) => g.stock[k as LotResource] + '/' + n + ' ' + k)
  return { action, cargo, required, issue, detail: progress.join(' · ') }
}

// Use the stores left immediately after the first sailing. Before the crew
// is housed, show the manifest rather than guessing how they will be fed.
function lastBoat(g: LotGame) {
  const goal = reliefGoal(g)
  const offers = cargoes.map(action => cargoOffer(g, action))
  if (lotHoused(g) < goal) {
    return 'Last cargo at ' + goal + ' housed · ' + offers.map(o => goodsText(o.cargo)).join(' or ')
  }
  const ready = offers.filter(o => !o.issue)
  if (ready.length) return 'Last boat · ' + (ready.length === 2 ? 'Either cargo' : cargoName(ready[0].action)) + ' ready'
  const gaps = offers.map(({ required }) => {
    const missing: LotGoods = {}
    for (const [k, n] of Object.entries(required)) {
      const key = k as LotResource
      if (n > g.stock[key]) missing[key] = n - g.stock[key]
    }
    return goodsText(missing)
  })
  return 'Last boat · Short ' + gaps.join(' or ')
}

// Only run the paired simulations on confirmation. Jobs already paid for, held
// grain, fuel protection and automatic relief must behave just as in Winter plan.
export function loadingForecast(g: LotGame, action: ReliefAction) {
  const loaded = structuredClone(g)
  if (!lotApply(loaded, { at: hearthLot, action })) return null
  const before = lotWinterForecast(g)
  const after = lotWinterForecast(loaded)
  const nextLoad = loaded.boats?.length === 1 ? lastBoat(loaded) : undefined
  return { stock: loaded.stock, before, after, nextLoad }
}

function refill(g: LotGame) {
  const day = lotDay(g)
  const until = (day < 100 ? 100 : day < 200 ? 200 : lotYearLength) - day
  return lotCatchQuota(g) + ' at ' + (day < 100 ? 'summer' : day < 200 ? 'autumn' : 'thaw') + ' in ' + until + 's'
}

export function catchStatus(g: LotGame) {
  return (lotFrozen(g) ? 'Ice fishing · 3 food per trip' : g.catchLeft + ' fish shared') + ' · ' + refill(g)
}

export function foodWorkStatus(g: LotGame, at: number) {
  const job = lotBusy(g, at)
  if (job) return job.what + ' · ' + (job.walk * 2 + job.work - job.age) + 's left'
  const p = g.plots[at]
  const pier = p.building === 'pier'
  const wait = foodWorkWait(g, p)
  switch (wait) {
    case 'frozen': return 'Frozen · ice fish for 3 food'
    case 'paused': return 'Paused'
    case 'fishedOut': return 'Fished out · ' + refill(g)
    case 'food': return (pier ? 'Fishes' : 'Bakes') + ' only below ' + lotFoodTarget(g) + ' food'
    case 'grain': return p.hold ? 'Holding 4 grain · bake at 6' : 'Needs 2 grain + 1 log to bake'
    case 'logs': return 'Needs 1 log to bake'
    case 'heat': return 'Saving logs for heating'
    case 'hands': return 'Waiting for a free hand'
  }
  const next = wait === 'between' ? 'Resting ' + (p.next - g.time) + 's' : 'Auto'
  if (pier) return next + ' · ' + Math.min(g.catchLeft, lotFishYield(g, at)) + ' food/trip · ' + g.catchLeft + ' fish shared'
  return next + ' · 2 grain + 1 log → 6 food · ' + (lotNearWheat(g, at) ? '2× beside wheat' : '18s/batch')
}

export function firstLetter(action: ReliefAction) {
  return action === 'sendProvisions'
    ? '“Our oven is lit again. We’ve saved a loaf for the crew.”'
    : '“The first roof is up. Three families are sleeping under it.”'
}

// The map remembers the change on the island. The letter keeps the manifest.
const islandEndings = [
  {
    stamp: 'New roofs and a working quay',
    outcome: 'Every family has a roof again. Fishing boats are tying up at the new quay.',
    letter: '“Come see us when you can. We kept the straightest plank for the end of the quay.”',
  },
  {
    stamp: 'Hot supper under a new roof',
    outcome: 'Tonight the island families share a hot supper under a roof you helped raise.',
    letter: '“We set a place by the fire for everyone who made the crossing.”',
  },
  {
    stamp: 'Food and firewood to spare',
    outcome: 'With food and firewood to spare, the island families had time to mend the last roof.',
    letter: '“We marked the last loaf with a little sail, for the people of the point.”',
  },
]

const islandMemory = (g: LotGame) => islandEndings[g.boats!.filter(b => b.action === 'sendProvisions').length]
export const islandStamp = (g: LotGame) => islandMemory(g).stamp
export const islandOutcome = (g: LotGame) => islandMemory(g).outcome

export function islandStory(g: LotGame) {
  const a = g.arrival!
  const { letter } = islandMemory(g)
  const manifest = g.boats!.map(b => goodsText(b.cargo)).join('<br>')
  return '<p>' + letter + '</p><p><b>Sent to ' + island + '</b><br>' + manifest +
    '</p><p class="fine">At the point · ' + a.population + ' neighbors · ' + lotQty(a.woodsKept, 'woodlots') +
    ' kept · ' + lotQty(a.trades, 'barge shipments') + ' · ' + a.breadBaked + ' bread baked</p>'
}
