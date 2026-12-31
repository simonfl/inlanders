// Player-facing summaries for Sault-au-Moulin (Level 6) read directly from the live rules.
import {
  hearthLot,
  lotApply,
  lotBeds,
  lotBridgeBuilt,
  lotBusy,
  lotFrozen,
  lotHasWaterPower,
  lotHoused,
  lotIssue,
  lotPrice,
  lotQty,
  lotWaterMillType,
  lotWinterForecast,
  rapidsChuteLot,
  rapidsLandingLot,
  type ConvoyAction,
  type LotGame,
  type LotGoods,
  type LotResource,
} from './longLots.ts'
import { canWelcome, goodsText } from './headland.ts'

export const upriverVillage = "Saint-Roch-d'en-Haut"
export const rapidsEnding = 'La Traversée du Sault'
export const convoyChoices: ConvoyAction[] = ['sendTimberRaft', 'sendFlourCanoes']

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

export function convoyForecast(g: LotGame, action: ConvoyAction) {
  const loaded = structuredClone(g)
  if (!lotApply(loaded, { at: rapidsLandingLot, action })) return null
  const before = lotWinterForecast(g)
  const after = lotWinterForecast(loaded)
  return { stock: loaded.stock, before, after }
}

type Outlook = Pick<ReturnType<typeof lotWinterForecast>, 'firstShortage' | 'hardNights'>

export function convoyRisk(before: Outlook, after: Outlook, untilFreeze: number) {
  const loss = after.hardNights - before.hardNights
  if (loss > 0) {
    return { tone: 'caution', text: 'Sending this cargo adds ' + lotQty(loss, 'hard nights') + ' at home.' }
  }
  if (after.firstShortage !== undefined && after.firstShortage < untilFreeze) {
    return after.firstShortage < (before.firstShortage ?? Infinity)
      ? { tone: 'caution', text: 'Sending this cargo brings a shortage before freeze.' }
      : { tone: 'unchanged', text: 'A shortage is likely before freeze either way.' }
  }
  if (loss < 0) return { tone: 'outlook', text: 'Home supplies should stretch further after loading.' }
  if (after.hardNights) return { tone: 'unchanged', text: 'Expect ' + lotQty(after.hardNights, 'hard nights') + ' either way.' }
  return { tone: 'outlook', text: 'Everyone should eat and sleep warm.' }
}

export function rapidsStages(g: LotGame) {
  const mill = lotWaterMillType(g)
  const bridge = lotBridgeBuilt(g)
  const housed = lotHoused(g)
  return [
    {
      key: 'mill' as const,
      name: 'Harness the falls',
      done: !!mill,
      detail: mill === 'waterMill'
        ? '✓ Water sawmill turning on Mill chute (2 logs → 6 planks)'
        : mill === 'gristMill'
          ? '✓ Gristmill turning on Mill chute (2 grain → 8 food, 0 logs)'
          : 'Build Water sawmill or Gristmill on Mill chute',
    },
    {
      key: 'bridge' as const,
      name: 'Span the gorge',
      done: bridge,
      detail: bridge
        ? '✓ Portage bridge open · −14s walk to Upper plateau'
        : 'Build Portage bridge on Gorge span (6 planks + 4 stone)',
    },
    {
      key: 'crew' as const,
      name: 'Settle 10 neighbors',
      done: housed >= 10,
      detail: housed >= 10
        ? '✓ ' + housed + '/10 housed for the convoy'
        : housed + '/10 housed (' + lotBeds(g) + '/10 beds)',
    },
  ]
}

export function rapidsStatus(g: LotGame) {
  if (g.celebrated) return { ready: false, text: 'Convoy launched · Revisit ›' }
  const ready = convoyChoices.some(action => !lotIssue(g, { at: rapidsLandingLot, action }))
  const stages = rapidsStages(g)
  const doneCount = stages.filter(s => s.done).length
  if (ready) return { ready: true, text: 'Portage open · Launch convoy at Upper landing ›' }
  if (doneCount < 3) {
    const missing = stages.find(s => !s.done)!
    const tag = missing.key === 'mill'
      ? 'Harness the falls'
      : missing.key === 'bridge'
        ? 'Span the gorge'
        : lotHoused(g) + '/10 housed'
    return { ready: false, text: doneCount + '/3 steps · ' + tag + ' ›' }
  }
  const detail = lotFrozen(g) ? 'Launch at thaw' : g.hunger || g.cold ? 'Meet urgent needs' : 'Gather convoy cargo'
  return { ready: false, text: '3/3 open · ' + detail + ' ›' }
}

export function chuteStatus(g: LotGame) {
  const j = lotBusy(g, rapidsChuteLot)
  if (j) return j.what + ' · ' + (j.walk * 2 + j.work - j.age) + 's left'
  const mill = lotWaterMillType(g)
  if (!mill) return 'Water-power chute · Water sawmill (2 logs → 6 planks) or Gristmill (2 grain → 8 food, 0 logs)'
  if (lotFrozen(g)) return 'Rapids frozen until spring · dismantle to retool'
  const p = g.plots[rapidsChuteLot]
  if (mill === 'waterMill') {
    return p.autoSaw ? 'Auto-sawing · 2 logs → 6 planks (up to 16)' : 'Manual · 2 logs → 6 planks (10s)'
  }
  return p.rest ? 'Paused' : 'Auto-grinding · 2 grain → 8 food (0 firewood)' + (p.hold ? ' · holding 4 grain' : '')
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
    ? '“The first timbers touched our bank before dusk. With stone and planks above the falls, our own bridge rises this spring.”'
    : '“Your flour sacks and dry wood reached every hearth on the upper shore. The road past the rapids is open for good.”'
  return '<p>' + quote + '</p><p><b>Sent to ' + upriverVillage + '</b><br>' +
    convoyName(c.action) + ' · ' + goodsText(c.cargo) + '</p>' +
    '<p class="fine">At Sault-au-Moulin · ' + millLabel + ' · ' + a.population + ' neighbors · ' +
    lotQty(a.woodsKept, 'woodlots') + ' kept · ' + lotQty(a.trades, 'barge shipments') +
    ' · ' + a.breadBaked + ' flour &amp; bread · ' + lotQty(a.warmWinters, 'warm winters') + '</p>'
}
