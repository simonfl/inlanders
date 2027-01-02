// Player-facing summaries for Sault-au-Moulin (Level 6) read directly from the live rules.
import {
  hearthLot,
  housingProgress,
  islandReturnGain,
  lotApply,
  lotBeds,
  lotBridgeBuilt,
  lotBuilt,
  lotBusy,
  lotFoodTarget,
  lotFrozen,
  lotHasWaterPower,
  lotHoused,
  lotIssue,
  lotPrice,
  lotQty,
  lotQuarryTarget,
  lotSawReserve,
  lotSawTarget,
  lotSeason,
  lotSitesFor,
  lotWaterMillType,
  lotWinterForecast,
  rapidsChuteLot,
  rapidsLandingLot,
  rapidsSpanLot,
  wheelWait,
  type ConvoyAction,
  type IslandReturnAction,
  type LotGame,
  type LotJob,
  type LotGoods,
  type LotResource,
} from './longLots.ts'
import { canWelcome, goodsText, jobLabel } from './headland.ts'

export const upriverVillage = "Saint-Roch-d'en-Haut"
export const rapidsEnding = 'La Traversée du Sault'
export const convoyChoices: ConvoyAction[] = ['sendTimberRaft', 'sendFlourCanoes']
export const islandReturnChoices: IslandReturnAction[] = ['islandPlanks', 'islandFood']

export function islandReturnName(action: IslandReturnAction) {
  return action === 'islandPlanks' ? 'Send 6 planks' : 'Send 22 food'
}

export function islandVisitJob(g: LotGame) {
  return g.jobs.find(j => j.at === hearthLot && j.what === 'Loading island boat')
}

export function islandReturnOffer(g: LotGame, action: IslandReturnAction) {
  const cost = lotPrice(action, g, hearthLot)
  const gain = islandReturnGain(action)
  const issue = lotIssue(g, { at: hearthLot, action })
  const required: LotGoods = action === 'islandFood' ? { ...cost, food: (cost.food ?? 0) + g.population } : cost
  const progress = Object.entries(required)
    .filter(([, n]) => (n ?? 0) > 0)
    .map(([k, n]) => g.stock[k as LotResource] + '/' + n + ' ' + k)
  return { cost, gain, issue, detail: progress.join(' · ') }
}

export function islandReturnForecast(g: LotGame, action: IslandReturnAction) {
  const loaded = structuredClone(g)
  if (!lotApply(loaded, { at: hearthLot, action })) return null
  return { stock: loaded.stock, before: lotWinterForecast(g), after: lotWinterForecast(loaded) }
}

export function convoyName(action: ConvoyAction) {
  return action === 'sendTimberRaft' ? 'Timber & stone raft' : 'Flour & provision canoes'
}

export function convoyOffer(g: LotGame, action: ConvoyAction) {
  const cargo = lotPrice(action, g, rapidsLandingLot)
  const issue = lotIssue(g, { at: rapidsLandingLot, action })
  const required: LotGoods = { ...cargo, food: (cargo.food ?? 0) + g.population }
  const progress = Object.entries(required)
    .filter(([, n]) => (n ?? 0) > 0)
    .map(([k, n]) => g.stock[k as LotResource] + '/' + n + ' ' + k)
  return { cargo, issue, detail: progress.join(' · ') }
}

export function loadedConvoy(g: LotGame, action: ConvoyAction) {
  const loaded = structuredClone(g)
  if (!lotApply(loaded, { at: rapidsLandingLot, action })) return null
  return { stock: loaded.stock, after: lotWinterForecast(loaded) }
}

export function convoyForecast(g: LotGame, action: ConvoyAction) {
  const loaded = loadedConvoy(g, action)
  return loaded && { ...loaded, before: lotWinterForecast(g) }
}

type Outlook = Pick<ReturnType<typeof lotWinterForecast>, 'firstShortage' | 'firstDeficit' | 'hardNights'>

export function convoyRisk(before: Outlook, after: Outlook, untilFreeze: number) {
  const loss = after.hardNights - before.hardNights
  const deficit = after.firstDeficit
  if (deficit && after.firstShortage !== undefined) {
    const when = after.firstShortage < untilFreeze ? 'before freeze'
      : 'on night ' + Math.round((after.firstShortage - untilFreeze) / 30)
    const needs = [deficit.food && deficit.food + ' food', deficit.logs && lotQty(deficit.logs, 'logs')].filter(Boolean).join(' and ')
    const prior = before.firstDeficit
    const sameTime = before.firstShortage === after.firstShortage
    const same = sameTime && prior && prior.food === deficit.food && prior.logs === deficit.logs
    const worse = loss > 0 || after.firstShortage < (before.firstShortage ?? Infinity) ||
      (sameTime && prior && (deficit.food > prior.food || deficit.logs > prior.logs))
    return {
      tone: worse ? 'caution' : 'unchanged',
      text: (same && !loss ? 'Either way, we' : 'We') + ' may be short ' + needs + ' ' + when + '.',
    }
  }
  if (loss < 0) return { tone: 'outlook', text: 'Home supplies should stretch further after loading.' }
  return { tone: 'outlook', text: 'Everyone should eat and sleep warm.' }
}

export function fallsStage(g: LotGame) {
  const mill = lotWaterMillType(g)
  const building = lotBusy(g, rapidsChuteLot)?.plan
  return {
    key: 'mill' as const,
    name: building ? 'Building mill' : 'Harness the falls',
    done: !!mill,
    detail: mill ? (mill === 'waterMill' ? 'Sawmill' : 'Gristmill') : building ? 'Building' : 'Choose mill',
  }
}

// Read the actual load that reached stores. At dinner the net change in
// food can be smaller, and another job can finish in the same second.
export function millReceipt(job: LotJob | undefined) {
  if (!job || job.at !== rapidsChuteLot || job.plan || job.age < job.walk * 2 + job.work) return
  if (job.gain.food) return { label: '+' + job.gain.food + ' food', cue: 'sack' as const }
  if (job.gain.planks) return { label: '+' + job.gain.planks + ' planks', cue: 'boards' as const }
}

// Leave the full recipe and reserve policy in the mill itself. On the map
// call out a missing input only while it actually holds up the next batch.
export function fallsCaption(g: LotGame) {
  const stage = fallsStage(g)
  if (!stage.done || lotBusy(g, rapidsChuteLot)) return stage.detail
  const mill = g.plots[rapidsChuteLot]
  switch (wheelWait(g, mill)) {
    case 'frozen': return 'Frozen'
    case 'logs': return 'Needs logs'
    case 'grain': return mill.hold && g.stock.grain >= 2 ? 'Grain held' : 'Needs grain'
    case 'paused': return 'Paused'
    case 'manual': return 'Manual'
    default: return stage.detail
  }
}

export function rapidsStages(g: LotGame) {
  const bridge = lotBridgeBuilt(g)
  const housed = lotHoused(g)
  const spanning = lotBusy(g, rapidsSpanLot)?.plan === 'bridge'
  return [
    fallsStage(g),
    {
      key: 'bridge' as const,
      name: spanning ? 'Building bridge' : 'Span the gorge',
      done: bridge,
      detail: bridge ? 'Open' : spanning ? 'Building' : 'Gorge span',
    },
    {
      key: 'crew' as const,
      name: 'Settle 10 neighbors',
      done: housed >= 10,
      detail: housingProgress(g),
    },
  ]
}

export function rapidsStatus(g: LotGame) {
  if (g.celebrated) return { ready: false, text: 'Convoy launched · Revisit ›' }
  const ready = launchOptions(g)
  const stages = rapidsStages(g)
  const doneCount = stages.filter(s => s.done).length
  if (ready.length) return { ready: true, text: ready.length === 2 ? 'Choose a convoy to launch ›'
    : ready[0] === 'sendFlourCanoes' ? 'Launch the canoes ›' : 'Launch the raft ›' }
  if (doneCount < 3) {
    const missing = stages.find(s => !s.done)!
    const tag = missing.key !== 'crew' ? missing.name
      : canWelcome(g) ? 'Welcome two at Basin landing' : missing.detail
    return { ready: false, text: doneCount + '/3 steps · ' + tag + ' ›' }
  }
  const detail = lotFrozen(g) ? 'River frozen' : g.hunger || g.cold ? 'Meet urgent needs' : 'Gather cargo'
  return { ready: false, text: 'Convoy · ' + detail + ' ›' }
}

export function launchOptions(g: LotGame) {
  if (g.celebrated || g.population < 10) return []
  return convoyChoices.filter(action => !lotIssue(g, { at: rapidsLandingLot, action }))
}

// Link back to the real workplace. A shortcut never places an order or
// changes the mill's standing instructions on the player's behalf.
export function convoyWork(g: LotGame, islandEligible = false) {
  if (g.celebrated || lotFrozen(g) || g.hunger || g.cold) return
  const wharf = g.plots.findIndex(p => p.building === 'wharf')
  if (!lotBridgeBuilt(g)) {
    if (lotBusy(g, rapidsSpanLot)?.plan === 'bridge') return
    if (lotWaterMillType(g) !== 'gristMill' || g.stock.stone >= 4) return
    if (wharf !== -1) return { at: wharf, label: 'Wharf trades', detail: 'Trade food for bridge supplies.' }
    if (islandEligible && !g.islandVisit && !islandVisitJob(g)) {
      return { at: hearthLot, label: 'Basin landing', detail: 'Call Île aux Pommiers for bridge supplies.' }
    }
    const quay = lotSitesFor(g).findIndex(s => s.naturalQuay)
    if (g.logQuay && quay !== -1 && !g.plots[quay].building && !lotBusy(g, quay)) {
      return { at: quay, label: 'East quay', detail: 'A log wharf can supply the bridge.' }
    }
    return
  }
  if (lotHoused(g) < 10 || !lotHasWaterPower(g) || launchOptions(g).length) return
  const raft = lotPrice('sendTimberRaft', g, rapidsLandingLot)
  const quarry = g.plots.findIndex(p => p.building === 'quarry' && p.brace && !p.rest)
  if (quarry !== -1 && g.stock.planks < raft.planks!) {
    // The current load is paid for. Only suggest stopping the next one
    // if we'll have the raft's stone and the quarry would still dispatch.
    const incoming = lotBusy(g, quarry)?.gain.stone ?? 0
    const stone = g.stock.stone + incoming
    if (stone >= raft.stone! && stone < lotQuarryTarget) {
      const detail = incoming ? incoming + ' stone coming. Save planks for the raft?' : 'Shoring can spend 4 more planks. Save them for the raft?'
      return { at: quarry, label: 'Quarry orders', detail }
    }
  }
  // With the falls grinding grain, the ordinary sawmill can sit idle
  // forever just short of the raft. Keep the last batch a player order.
  if (lotWaterMillType(g) === 'gristMill' && g.stock.planks >= lotSawTarget && g.stock.planks < raft.planks! &&
      g.stock.food >= g.population && g.stock.stone >= raft.stone! && !g.jobs.some(j => j.gain.planks)) {
    const mill = g.plots.findIndex((p, at) => p.building === 'mill' && p.autoSaw && !lotIssue(g, { at, action: 'saw' }))
    if (mill !== -1 && g.stock.logs >= raft.logs! + lotPrice('saw', g, mill).logs!) {
      return { at: mill, label: 'Sawmill orders', detail: 'Auto-saw only runs below ' + lotSawTarget + ' planks. Saw one batch for the raft.' }
    }
  }
  const saw = g.plots.findIndex(p => p.autoSaw && (p.building === 'mill' || p.building === 'waterMill'))
  const auto = saw !== -1 && !lotIssue(g, { at: saw, action: 'stopSaw' })
  if (auto && g.stock.logs < raft.logs! && g.stock.planks >= raft.planks!) {
    return { at: saw, label: 'Sawmill orders', detail: 'Auto-saw spends 2 logs per batch.' }
  }
  if (wharf !== -1 && !lotBusy(g, wharf)) {
    const replacing = auto && !lotIssue(g, { at: wharf, action: 'tradePlanks' })
    return { at: wharf, label: 'Wharf trades', detail: replacing
      ? 'Auto-saw uses logs to replace traded planks.'
      : 'Trade logs for food or food for planks and stone.' }
  }
}

export function chuteStatus(g: LotGame) {
  const j = lotBusy(g, rapidsChuteLot)
  if (j) return jobLabel(j) + ' · ' + (j.walk * 2 + j.work - j.age) + 's left'
  const mill = lotWaterMillType(g)
  if (!mill) return 'Water-power chute · Water sawmill (2 logs → 6 planks) or Gristmill (2 grain → 8 food, 0 logs)'
  const p = g.plots[rapidsChuteLot]
  switch (wheelWait(g, p)) {
    case 'frozen': return 'Falls frozen until spring'
    case 'closing': return 'Too late for a batch before freeze'
    case 'manual': return 'Manual · 2 logs → 6 planks'
    case 'paused': return 'Grinding paused'
    case 'planks': return 'Auto-saw resumes below 16 planks'
    case 'food': return 'Grinding resumes below ' + lotFoodTarget(g) + ' food'
    case 'logs': return 'Auto-saw needs 2 logs above the ' + lotSawReserve(g) + '-log reserve'
    case 'grain':
      if (p.hold && g.stock.grain >= 2) return 'Holding 4 grain · release to grind'
      if (lotBuilt(g, 'field') || g.jobs.some(j => j.plan === 'field')) return 'Waiting for wheat · 2 grain → 8 food'
      return lotSeason(g) === 2 ? 'Plant wheat in spring' : 'Plant a wheat field · 2 grain → 8 food'
    case 'between': return 'Next batch in ' + (p.next - g.time) + 's'
    case 'hands': return 'Waiting for a free hand'
  }
  return mill === 'waterMill' ? 'Auto-saw · 2 logs → 6 planks' : 'Auto-grind · 2 grain → 8 food'
}

export function rapidsLandingHint(g: LotGame) {
  if (!g.celebrated && convoyChoices.some(a => !lotIssue(g, { at: rapidsLandingLot, action: a }))) return 'Launch convoy'
  if (canWelcome(g)) return 'Welcome 2'
  if (g.population >= 12) return '12 settled'
  if (lotFrozen(g)) return 'At thaw'
  if (lotBeds(g) < g.population + 2) return 'Need ' + (g.population + 2) + ' beds'
  if (g.hunger || g.cold) return 'Relief first'
  return lotIssue(g, { at: hearthLot, action: 'inviteBread' }) ? 'Need 6 food' : 'Food or flour'
}

export function rapidsOutcome(g: LotGame) {
  const isRaft = g.convoy?.action === 'sendTimberRaft'
  // Give the home outlook at departure. A later revisit tells the story
  // of the voyage without projecting today's stores into a past winter.
  if (g.convoy?.time === g.time) {
    const voyage = isRaft ? 'The raft carries timber and stone' : 'Our canoes carry flour and firewood'
    const shortage = lotWinterForecast(g).firstDeficit
    const need = shortage?.food && shortage.logs ? 'food and firewood' : shortage?.food ? 'food' : 'firewood'
    return voyage + ' to ' + upriverVillage + '. ' + (shortage
      ? 'At home, we may still need ' + need + '.'
      : 'We should have enough for winter here, too.')
  }
  const millText = g.convoy?.mill === 'gristMill' ? 'the gristmill wheel' : 'the sawmill wheel'
  return isRaft
    ? 'Lumber and dressed stone ride the calm water above ' + millText + ' toward ' + upriverVillage + '.'
    : 'Loaded canoes glide past the bridge lanterns and ' + millText + ' toward ' + upriverVillage + '.'
}

export function rapidsStory(g: LotGame) {
  const a = g.arrival!
  const c = g.convoy!
  const millLabel = c.mill === 'gristMill' ? 'Gristmill' : 'Water sawmill'
  const quote = c.action === 'sendTimberRaft'
    ? '“We laid your planks across the new stone piers. This morning the children walked to their cousins’ house with dry feet.”'
    : '“We lit the oven with your wood. By dusk there was a warm loaf on every table along our shore.”'
  const vessel = c.action === 'sendTimberRaft' ? 'Raft' : 'Canoes'
  const visitNote = g.islandVisit ? ' · Île aux Pommiers boat' : ''
  return '<p class="river-letter">' + quote + '</p><p class="sender">From ' + upriverVillage + '</p>' +
    '<p><b>' + vessel + '</b> · ' + goodsText(c.cargo) + '</p>' +
    '<p class="fine">At Sault-au-Moulin · ' + millLabel + ' · ' + a.population + ' neighbors · ' +
    lotQty(a.woodsKept, 'woodlots') + ' kept · ' + lotQty(a.trades, 'barge shipments') +
    visitNote + ' · ' + a.breadBaked + ' flour &amp; bread · ' + lotQty(a.warmWinters, 'warm winters') + '</p>'
}
