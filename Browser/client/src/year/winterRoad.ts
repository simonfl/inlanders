// Pure integer-clock rules for Level 3: The winter road.
// Node checks and the browser client share these exact commands and replay.
export type RoadResource = 'food' | 'logs'
export type RoadGoods = Partial<Record<RoadResource, number>>
export type RoadPoint = { x: number; z: number }
export type RoadTerrain = 'relay' | 'trees' | 'fish' | 'barn' | 'drift' | 'outpost' | 'pass'
export type OutpostKind = 'mill' | 'timber' | 'forge'

export type RoadSite = RoadPoint & {
  name: string
  terrain: RoadTerrain
  drift?: number
  outpost?: OutpostKind
}

export const roadTitle = 'The winter road'
export const turnLength = 50
export const roadNames = ['Jeanne', 'Louis', 'Rose', 'Pierre', 'Anne', 'Jacques', 'Luc', 'Marie', 'Émile', 'Margot']

export const relaySite = 0
export const spruceSite = 1
export const iceSite = 2
export const barnSite = 3
export const westDrift = 4
export const centerDrift = 5
export const eastDrift = 6
export const millSite = 7
export const timberSite = 8
export const forgeSite = 9
export const passSite = 10
export const outpostSites = [millSite, timberSite, forgeSite] as const

export const roadSites: RoadSite[] = [
  { name: 'Relay post', x: 0, z: -4.6, terrain: 'relay' },
  { name: 'Spruce stand', x: -7.2, z: -4.6, terrain: 'trees' },
  { name: 'Ice hole', x: 7.2, z: -4.5, terrain: 'fish' },
  { name: 'Sled barn', x: -2.7, z: -1.6, terrain: 'barn' },
  { name: 'West drift', x: -6.2, z: -0.6, terrain: 'drift' },
  { name: 'Center drift', x: 0, z: 1.8, terrain: 'drift' },
  { name: 'East drift', x: 6.2, z: -0.6, terrain: 'drift' },
  { name: 'Creek mill', x: -8.0, z: 3.6, terrain: 'outpost', drift: westDrift, outpost: 'mill' },
  { name: 'Timber camp', x: 0, z: 5.0, terrain: 'outpost', drift: centerDrift, outpost: 'timber' },
  { name: 'Forge bend', x: 8.0, z: 3.6, terrain: 'outpost', drift: eastDrift, outpost: 'forge' },
  { name: 'High pass', x: 0, z: 8.7, terrain: 'pass', drift: centerDrift },
]

export const outpostMeta: Record<OutpostKind, {
  site: number
  pair: [number, number]
  family: string
  openCost: RoadGoods
  openGift: RoadGoods
  turnAid: RoadGoods
  haulName: string
  haulLabel: string
  haulGain: RoadGoods
  perk: string
  shortPerk: string
}> = {
  mill: {
    site: millSite,
    pair: [4, 5],
    family: 'Anne & Jacques',
    openCost: { logs: 4 },
    openGift: { food: 6 },
    turnAid: { food: 4 },
    haulName: 'Flour crates',
    haulLabel: 'Haul flour crates',
    haulGain: { food: 4 },
    perk: '+2 hands · +6 food now, +4 food/turn · packs convoy flour for the sled',
    shortPerk: '+4 food/turn',
  },
  timber: {
    site: timberSite,
    pair: [6, 7],
    family: 'Luc & Marie',
    openCost: { food: 4 },
    openGift: { logs: 6 },
    turnAid: { logs: 5 },
    haulName: 'Pass stakes',
    haulLabel: 'Haul pass stakes',
    haulGain: { logs: 4 },
    perk: '+2 hands · +6 logs now, +5 logs/turn · 2 trail crews at 2× speed',
    shortPerk: '+5 logs/turn · 2× breaking',
  },
  forge: {
    site: forgeSite,
    pair: [8, 9],
    family: 'Émile & Margot',
    openCost: { food: 3, logs: 3 },
    openGift: { logs: 2 },
    turnAid: { food: 1, logs: 1 },
    haulName: 'Tow chains',
    haulLabel: 'Haul tow chains',
    haulGain: { food: 1, logs: 2 },
    perk: '+2 hands · 4-log sled barn, iron runners, cheaper relief · forges convoy chains',
    shortPerk: 'Iron runners · cheap relief',
  },
}

export type RoadBuilding = 'shed' | 'shanty' | 'barn'
export const roadPlans: Record<RoadBuilding, { name: string; info: string }> = {
  shed: { name: 'Wood shed', info: 'Auto-cut 4 logs per trip up to 18 in store.' },
  shanty: { name: 'Ice shanty', info: 'Auto-fish 4 food per trip up to 18 in store.' },
  barn: { name: 'Sled barn', info: 'Required to haul heavy rescue loads & unlocks Auto-sled patrol.' },
}

export type RoadAction =
  | 'cut'
  | 'fish'
  | 'shed'
  | 'shanty'
  | 'barn'
  | 'break'
  | 'reopen'
  | 'haul'
  | 'resupply'
  | 'autoSled'
  | 'stopSled'
  | 'pause'
  | 'clearPass'
  | 'convoy'
  | 'cancel'

export type RoadOrder = { at: number; action: RoadAction }

export type RoadPlot = {
  building?: RoadBuilding
  cleared?: boolean
  rest?: boolean
  autoSled?: boolean
  next: number
}

export type OutpostState = {
  kind: OutpostKind
  open: boolean
  hauled: boolean // heavy rescue cargo brought home by sled
  warmth: number // 0 = cold/huddled (once open), 1..3 = warm (opens at 2/3)
  tethered: boolean // true when open && warmth === 0 (1 hand tending home stove)
}

export type RoadJob = {
  id: number
  at: number
  what: string
  kind: 'manual' | 'build' | 'auto' | 'rescue' | 'pass' | 'haul'
  cost: RoadGoods
  gain: RoadGoods
  plan?: RoadBuilding
  sled?: boolean
  walk: number
  work: number
  age: number
}

export type ConvoyStores = {
  food: number
  logs: number
  shortage?: 'food' | 'logs' | 'both'
  inSeconds?: number
  coldOutposts?: string[]
  coldIn?: number
}

export type SledStatus = {
  busy: boolean
  at?: number
  target?: string
  what?: string
  remaining?: number
  isRelief?: boolean
  landsBeforeCold?: boolean
}

export type OutpostRisk = {
  kind: OutpostKind
  site: number
  name: string
  status: 'cold' | 'late' | 'atRisk' | 'covered'
  coldIn: number
  reliefIn?: number
}

export type RoadGame = {
  road: true
  time: number
  turns: number
  stock: Record<RoadResource, number>
  plots: RoadPlot[]
  outposts: Record<OutpostKind, OutpostState>
  jobs: RoadJob[]
  passCleared: boolean
  passBooked?: boolean
  celebrated: number
  convoyStores?: ConvoyStores
  firstOutpost?: OutpostKind
  coldEvents: number
  coldRecoveries: number
  hunger: number
  cold: number
  hard: number
  lastAid: RoadGoods
  log: string[]
}

export function freshRoad(): RoadGame {
  return {
    road: true,
    time: 0,
    turns: 0,
    // Enough to open ANY ONE chosen outpost early, never all three in parallel!
    stock: { food: 5, logs: 4 },
    plots: roadSites.map(() => ({ next: 0 })),
    outposts: {
      mill: { kind: 'mill', open: false, hauled: false, warmth: 0, tethered: false },
      timber: { kind: 'timber', open: false, hauled: false, warmth: 0, tethered: false },
      forge: { kind: 'forge', open: false, hauled: false, warmth: 0, tethered: false },
    },
    jobs: [],
    passCleared: false,
    celebrated: 0,
    coldEvents: 0,
    coldRecoveries: 0,
    hunger: 0,
    cold: 0,
    hard: 0,
    lastAid: {},
    log: [],
  }
}

export const roadQty = (n: number, unit: string) => n + ' ' + (n === 1 ? unit.replace(/s$/, '') : unit)
export const roadDist = (a: RoadPoint, b: RoadPoint) => Math.hypot(a.x - b.x, a.z - b.z)

export function roadDay(g: RoadGame) {
  return Math.floor(g.time / turnLength) + 1
}

export function untilCold(g: RoadGame) {
  const rem = turnLength - (g.time % turnLength)
  return rem === 0 ? turnLength : rem
}

export function roadPhase(g: RoadGame) {
  const phases = ['Early snow', 'Deep frost', 'High gale', 'Late cold']
  return phases[g.turns % phases.length]
}

export function outpostList(g: RoadGame): OutpostState[] {
  return [g.outposts.mill, g.outposts.timber, g.outposts.forge]
}

export function openOutpostCount(g: RoadGame) {
  return outpostList(g).filter(o => o.open).length
}

export function warmOutpostCount(g: RoadGame) {
  return outpostList(g).filter(o => o.open && o.warmth > 0).length
}

export function hauledCount(g: RoadGame) {
  return outpostList(g).filter(o => o.hauled).length
}

export function ironRunners(g: RoadGame) {
  return g.outposts.forge.open && g.outposts.forge.warmth > 0
}

export function timberWarm(g: RoadGame) {
  return g.outposts.timber.open && g.outposts.timber.warmth > 0
}

export function hasBarn(g: RoadGame) {
  return g.plots[barnSite].building === 'barn'
}

export function activeBreakJobs(g: RoadGame) {
  return g.jobs.filter(j => roadSites[j.at].terrain === 'drift').length
}

export function maxBreakCrews(g: RoadGame) {
  return timberWarm(g) ? 2 : 1
}

export function activeWorkerIds(g: RoadGame): number[] {
  const ids = [0, 1, 2, 3]
  for (const kind of ['mill', 'timber', 'forge'] as const) {
    const st = g.outposts[kind]
    if (!st.open) continue
    const [first, second] = outpostMeta[kind].pair
    ids.push(first)
    if (!st.tethered) ids.push(second)
  }
  return ids
}

export function totalPopulation(g: RoadGame) {
  return 4 + openOutpostCount(g) * 2
}

export function tetheredCount(g: RoadGame) {
  return outpostList(g).filter(o => o.tethered).length
}

export function roadAvailable(g: RoadGame) {
  const active = new Set(activeWorkerIds(g))
  const busyActive = g.jobs.filter(j => active.has(j.id)).length
  return Math.max(0, active.size - busyActive)
}

export function roadNeeds(g: RoadGame) {
  const pop = totalPopulation(g)
  const food = 2 + Math.floor(pop / 2)
  const logs = pop >= 8 ? 3 : 2
  return {
    food: food + g.hunger,
    logs: logs + g.cold,
    turnFood: food,
    turnLogs: logs,
    until: untilCold(g),
  }
}

export function roadPath(at: number): RoadPoint[] {
  const home = roadSites[relaySite]
  const hub = { x: 0, z: -1.6 }
  const target = roadSites[at]
  if (at === spruceSite || at === iceSite || at === barnSite || at === relaySite) return [home, target]
  if (at === westDrift || at === centerDrift || at === eastDrift) return [home, hub, target]
  if (at === millSite) return [home, hub, roadSites[westDrift], target]
  if (at === timberSite) return [home, hub, roadSites[centerDrift], target]
  if (at === forgeSite) return [home, hub, roadSites[eastDrift], target]
  return [home, hub, roadSites[centerDrift], roadSites[timberSite], target]
}

export function roadWalk(g: RoadGame, at: number, useSled = false) {
  const pts = roadPath(at)
  const len = pts.slice(1).reduce((sum, p, i) => sum + roadDist(pts[i], p), 0)
  const speed = useSled ? (ironRunners(g) ? 2.8 : 2.0) : 1.25
  return Math.max(2, Math.ceil(len / speed))
}

export function roadBusy(g: RoadGame, at: number) {
  return g.jobs.find(j => j.at === at && j.kind !== 'rescue')
}

export function sledInUse(g: RoadGame) {
  return g.jobs.some(j => j.sled)
}

export function sledStatus(g: RoadGame): SledStatus {
  const j = g.jobs.find(job => job.sled)
  if (!j) return { busy: false }
  const remaining = 2 * j.walk + j.work - j.age
  const isRelief = roadSites[j.at].terrain === 'outpost' && (j.kind === 'auto' || j.what.includes('Relieving'))
  return {
    busy: true,
    at: j.at,
    target: roadSites[j.at].name,
    what: j.what,
    remaining,
    isRelief,
    landsBeforeCold: remaining <= untilCold(g),
  }
}

// Report every reopened outpost that is cold (0/3) or on its last warmth (1/3),
// including whether an active relief trip will land before the next cold turn.
export function outpostRisks(g: RoadGame): OutpostRisk[] {
  const coldIn = untilCold(g)
  const list: OutpostRisk[] = []
  for (const kind of ['mill', 'timber', 'forge'] as const) {
    const st = g.outposts[kind]
    if (!st.open || st.warmth >= 2) continue
    const site = outpostMeta[kind].site
    const name = roadSites[site].name
    const job = g.jobs.find(j => j.at === site && (j.kind === 'auto' || j.what.includes('Relieving')))
    const reliefIn = job ? 2 * job.walk + job.work - job.age : undefined
    if (st.warmth === 0) {
      list.push({ kind, site, name, status: 'cold', coldIn: 0, reliefIn })
    } else if (reliefIn !== undefined) {
      list.push({ kind, site, name, status: reliefIn <= coldIn ? 'covered' : 'late', coldIn, reliefIn })
    } else {
      list.push({ kind, site, name, status: 'atRisk', coldIn })
    }
  }
  return list
}

// Check if dispatching the lone sled on an action (haul/reopen) leaves another
// warmth=1 outpost unable to get relief before the next cold turn.
export function sledCommitWarning(g: RoadGame, at: number, action: RoadAction): string | null {
  const usesSled = action === 'haul' || ((action === 'reopen' || action === 'resupply') && hasBarn(g) && !sledInUse(g))
  if (!usesSled) return null
  const dur = roadActionDuration(g, at, action)
  const coldIn = untilCold(g)
  if (action === 'resupply') {
    const k = roadSites[at].outpost
    if (k && g.outposts[k].warmth === 1 && dur > coldIn) {
      return 'Late for cold (' + dur + 's > ' + coldIn + 's)'
    }
    return null
  }
  const endangered = outpostRisks(g).filter(r => r.site !== at && (r.status === 'cold' || r.status === 'atRisk' || r.status === 'late'))
  if (!endangered.length) return null
  const first = endangered[0]
  if (first.status === 'cold') return '⚠ ' + first.name + ' is cold!'
  const reliefAfter = dur + roadActionDuration(g, first.site, 'resupply')
  if (reliefAfter > first.coldIn) return '⚠ ' + first.name + ' cold in ' + first.coldIn + 's'
  return null
}

export function actionWork(g: RoadGame, action: RoadAction, useSled = false): number {
  if (action === 'cut' || action === 'fish') return 12
  if (action === 'shed' || action === 'shanty' || action === 'barn') return 16
  if (action === 'break') return timberWarm(g) ? 8 : 16
  if (action === 'reopen' || action === 'resupply') return useSled ? (ironRunners(g) ? 4 : 6) : 8
  if (action === 'haul') return ironRunners(g) ? 8 : 12
  if (action === 'clearPass') return timberWarm(g) ? 14 : 22
  return 0
}

// Total round-trip time including travel out and back — what the player actually sees on the clock!
export function roadActionDuration(g: RoadGame, at: number, action: RoadAction): number {
  const useSled = action === 'haul' || ((action === 'reopen' || action === 'resupply') && hasBarn(g) && !sledInUse(g))
  const w = actionWork(g, action, useSled)
  if (!w) return 0
  return 2 * roadWalk(g, at, useSled) + w
}

export function roadPrice(g: RoadGame, at: number, action: RoadAction): RoadGoods {
  if (action === 'shed' || action === 'shanty') return { logs: 6 }
  if (action === 'barn') return { logs: g.outposts.forge.open ? 4 : 8 }
  if (action === 'reopen') {
    const kind = roadSites[at].outpost
    return kind ? { ...outpostMeta[kind].openCost } : {}
  }
  if (action === 'resupply') return ironRunners(g) ? { food: 2, logs: 1 } : { food: 2, logs: 2 }
  if (action === 'clearPass') return { logs: 4 }
  if (action === 'convoy') return { food: 8, logs: 4 }
  return {}
}

export function roadOptions(g: RoadGame, at: number): RoadAction[] {
  const site = roadSites[at]
  if (!site) return []
  const p = g.plots[at]
  const j = roadBusy(g, at)
  if (site.terrain === 'relay') return []
  if (site.terrain === 'trees') {
    if (p.building === 'shed') return ['pause']
    return j ? ['cancel'] : ['cut', 'shed']
  }
  if (site.terrain === 'fish') {
    if (p.building === 'shanty') return ['pause']
    return j ? ['cancel'] : ['fish', 'shanty']
  }
  if (site.terrain === 'barn') {
    if (p.building === 'barn') return [p.autoSled ? 'stopSled' : 'autoSled']
    return j ? ['cancel'] : ['barn']
  }
  if (site.terrain === 'drift') {
    if (p.cleared) return []
    return j ? ['cancel'] : ['break']
  }
  if (site.terrain === 'outpost' && site.outpost) {
    const st = g.outposts[site.outpost]
    if (j) return j.kind === 'auto' ? [] : ['cancel']
    if (!st.open) return ['reopen']
    const acts: RoadAction[] = []
    if (!st.hauled) acts.push('haul')
    if (st.warmth < 3) acts.push('resupply')
    return acts
  }
  if (site.terrain === 'pass') {
    if (g.celebrated) return []
    if (j || g.passBooked) return ['cancel']
    return g.passCleared ? ['convoy'] : ['clearPass']
  }
  return []
}

export function roadIssue(g: RoadGame, o: RoadOrder): string | null {
  const { at, action } = o
  if (!roadOptions(g, at).includes(action)) return 'Choose another site.'
  if (action === 'cancel' || action === 'pause' || action === 'autoSled' || action === 'stopSled') return null
  const site = roadSites[at]
  if (site.drift !== undefined && !g.plots[site.drift].cleared) {
    return 'Break ' + roadSites[site.drift].name.toLowerCase() + ' first'
  }
  if (action === 'break' && activeBreakJobs(g) >= maxBreakCrews(g)) {
    return timberWarm(g) ? 'Both trail crews busy' : 'Trail gear in use · open Timber camp for 2'
  }
  if (action === 'haul') {
    const st = site.outpost ? g.outposts[site.outpost] : undefined
    if (!hasBarn(g)) return 'Build the sled barn first'
    if (sledInUse(g)) return 'Winter sled in use'
    if (st && st.warmth === 0) return 'Relieve cold outpost first'
  }
  if (action === 'clearPass') {
    if (!g.outposts.timber.hauled) return 'Haul pass stakes from Timber camp first'
  }
  if (action === 'convoy') {
    if (!g.passCleared) return 'Clear High pass first'
    if (!hasBarn(g)) return 'Build the sled barn first'
    if (openOutpostCount(g) < 3) return 'Reopen all three outposts (' + openOutpostCount(g) + '/3)'
    if (hauledCount(g) < 3) return 'Haul all three sled cargoes (' + hauledCount(g) + '/3)'
    if (warmOutpostCount(g) < 3) return 'Warm all three outposts (' + warmOutpostCount(g) + '/3)'
    if (g.hunger || g.cold) return 'Meet Relay post needs first'
  }
  if (action === 'reopen' || action === 'resupply') {
    if (g.hunger || g.cold) return 'Feed and warm the Relay post first'
  }
  if (action !== 'clearPass' && action !== 'convoy' && roadAvailable(g) === 0) return 'Everyone is working'
  for (const [k, n] of Object.entries(roadPrice(g, at, action))) {
    const missing = n - g.stock[k as RoadResource]
    if (missing > 0) return 'Need ' + roadQty(missing, 'more ' + k)
  }
  return null
}

function change(g: RoadGame, goods: RoadGoods, sign = 1) {
  for (const [k, n] of Object.entries(goods)) {
    g.stock[k as RoadResource] += sign * n
  }
}

function note(g: RoadGame, text: string) {
  g.log.unshift(text)
  g.log.length = Math.min(8, g.log.length)
}

function pickWorker(g: RoadGame, preferred: number[] = []) {
  const active = activeWorkerIds(g)
  const free = (id: number) => active.includes(id) && !g.jobs.some(j => j.id === id)
  const id = preferred.find(free) ?? active.find(free)
  if (id === undefined) throw Error('No free worker')
  return id
}

function startJob(
  g: RoadGame,
  at: number,
  kind: RoadJob['kind'],
  what: string,
  work: number,
  cost: RoadGoods,
  gain: RoadGoods,
  opts: { plan?: RoadBuilding; sled?: boolean; preferred?: number[] } = {}
) {
  const id = pickWorker(g, opts.preferred)
  change(g, cost, -1)
  const useSled = !!opts.sled
  const job: RoadJob = {
    id,
    at,
    kind,
    what,
    plan: opts.plan,
    sled: useSled || undefined,
    work,
    walk: roadWalk(g, at, useSled),
    age: 0,
    cost,
    gain,
  }
  g.jobs.push(job)
  return job
}

function launchPassCrew(g: RoadGame) {
  const duration = actionWork(g, 'clearPass')
  for (let n = 0; n < 4; n++) {
    startJob(
      g,
      passSite,
      'pass',
      n ? 'Clearing High pass' : 'Breaking High pass',
      duration,
      n ? {} : roadPrice(g, passSite, 'clearPass'),
      {},
      { preferred: [6, 7, 0, 1] }
    )
  }
  note(g, '4 neighbors staking and clearing High pass')
}

function startBookedPass(g: RoadGame) {
  if (!g.passBooked || roadAvailable(g) < 4) return
  change(g, roadPrice(g, passSite, 'clearPass'), 1)
  delete g.passBooked
  launchPassCrew(g)
}

function afterConvoy(g: RoadGame): ConvoyStores {
  const result: ConvoyStores = { food: g.stock.food, logs: g.stock.logs }
  const copy = structuredClone(g)
  const until = untilCold(copy)
  const wasCold = new Set(outpostList(copy).filter(o => o.open && o.warmth === 0).map(o => o.kind))
  for (let t = 0; t < until; t++) {
    roadTick(copy)
    if (!result.shortage && (copy.hunger || copy.cold)) {
      result.inSeconds = t + 1
      result.shortage = copy.hunger ? (copy.cold ? 'both' : 'food') : 'logs'
    }
    const newlyCold = outpostList(copy)
      .filter(o => o.open && o.warmth === 0 && !wasCold.has(o.kind))
      .map(o => roadSites[outpostMeta[o.kind].site].name)
    if (newlyCold.length && !result.coldOutposts) {
      result.coldOutposts = newlyCold
      result.coldIn = t + 1
    }
  }
  return result
}

export function convoySafe(preview?: ConvoyStores) {
  return !!preview && !preview.shortage && !preview.coldOutposts?.length
}

export function roadConvoyPreview(g: RoadGame): ConvoyStores | undefined {
  const copy = structuredClone(g)
  if (roadApply(copy, { at: passSite, action: 'convoy' })) return copy.convoyStores
}

export function roadConvoyReady(g: RoadGame) {
  return !g.celebrated && !roadIssue(g, { at: passSite, action: 'convoy' })
}

export function roadApply(g: RoadGame, o: RoadOrder): boolean {
  const { at, action } = o
  if (roadIssue(g, o)) return false
  const p = g.plots[at]
  const site = roadSites[at]

  if (action === 'pause') {
    p.rest = !p.rest
    note(g, roadPlans[p.building!].name + (p.rest ? ' · paused' : ' · resumed'))
  } else if (action === 'autoSled' || action === 'stopSled') {
    p.autoSled = action === 'autoSled'
    note(g, p.autoSled ? 'Auto-sled on · relieving low outposts' : 'Auto-sled off · manual runs only')
  } else if (action === 'cancel') {
    if (at === passSite && g.passBooked) {
      change(g, roadPrice(g, passSite, 'clearPass'), 1)
      delete g.passBooked
      note(g, 'High pass crew stood down')
      return true
    }
    const j = roadBusy(g, at)!
    if (at === passSite) {
      const crew = g.jobs.filter(job => job.at === passSite)
      for (const member of crew) change(g, member.cost, 1)
      g.jobs = g.jobs.filter(job => job.at !== passSite)
    } else {
      change(g, j.cost, 1)
      g.jobs.splice(g.jobs.indexOf(j), 1)
      // If the player cancels their very first opening dispatch before anyone opened, clear firstOutpost.
      if (site.outpost && g.firstOutpost === site.outpost && !openOutpostCount(g)) {
        delete g.firstOutpost
      }
    }
  } else if (action === 'cut') {
    startJob(g, at, 'manual', 'Cutting firewood', actionWork(g, 'cut'), {}, { logs: 4 })
  } else if (action === 'fish') {
    startJob(g, at, 'manual', 'Ice fishing', actionWork(g, 'fish'), {}, { food: 4 })
  } else if (action === 'shed' || action === 'shanty' || action === 'barn') {
    const cost = roadPrice(g, at, action)
    startJob(g, at, 'build', 'Building ' + roadPlans[action].name.toLowerCase(), actionWork(g, action), cost, {}, { plan: action })
  } else if (action === 'break') {
    startJob(g, at, 'manual', 'Breaking trail', actionWork(g, 'break'), {}, {})
  } else if (action === 'reopen' || action === 'resupply') {
    const useSled = hasBarn(g) && !sledInUse(g)
    const cost = roadPrice(g, at, action)
    const verb = action === 'reopen' ? 'Opening ' : 'Relieving '
    if (action === 'reopen' && site.outpost && !g.firstOutpost) {
      g.firstOutpost = site.outpost
    }
    startJob(g, at, 'manual', (useSled ? 'Sled · ' : '') + verb + site.name, actionWork(g, action, useSled), cost, {}, { sled: useSled })
    note(g, (useSled ? 'Sled heading to ' : 'Carrying supplies to ') + site.name)
  } else if (action === 'haul' && site.outpost) {
    const meta = outpostMeta[site.outpost]
    startJob(
      g,
      at,
      'haul',
      'Sled · ' + meta.haulName,
      actionWork(g, 'haul', true),
      {},
      { ...meta.haulGain },
      { sled: true, preferred: [...meta.pair] }
    )
    note(g, 'Sled hauling ' + meta.haulName.toLowerCase() + ' from ' + site.name)
  } else if (action === 'clearPass') {
    change(g, roadPrice(g, passSite, 'clearPass'), -1)
    g.passBooked = true
    if (roadAvailable(g) < 4) note(g, 'High pass timber set aside · gathering 4 hands')
    startBookedPass(g)
  } else if (action === 'convoy') {
    change(g, roadPrice(g, passSite, 'convoy'), -1)
    g.celebrated = g.time || 1
    g.convoyStores = afterConvoy(g)
    note(g, 'The winter convoy rolls down the valley road!')
  }
  return true
}

function finishJob(g: RoadGame, j: RoadJob) {
  const p = g.plots[j.at]
  const site = roadSites[j.at]
  if (j.at === passSite) {
    if (Object.keys(j.cost).length) {
      g.passCleared = true
      note(g, 'High pass cleared · ready for the winter convoy')
    }
    return
  }
  change(g, j.gain, 1)
  if (j.plan) {
    p.building = j.plan
    p.next = g.time
    if (j.plan === 'barn') p.autoSled = true
    note(g, j.plan === 'barn' ? 'Sled barn ready · sled & Auto-sled active' : roadPlans[j.plan].name + ' ready')
    return
  }
  if (site.terrain === 'drift') {
    p.cleared = true
    note(g, site.name + ' broken · road open north')
    return
  }
  if (site.terrain === 'outpost' && site.outpost) {
    const st = g.outposts[site.outpost]
    const meta = outpostMeta[site.outpost]
    if (j.kind === 'haul') {
      st.hauled = true
      const gainStr = Object.entries(j.gain)
        .map(([k, n]) => '+' + roadQty(n, k))
        .join(' ')
      note(g, meta.haulName + ' home from ' + site.name + (gainStr ? ' (' + gainStr + ')' : '') + ' · ' + hauledCount(g) + '/3')
      return
    }
    if (!st.open) {
      st.open = true
      // Reopening on foot/first load gives 2/3 warmth (2 cold turns), making the warmth cycle felt mid-run!
      st.warmth = 2
      st.tethered = false
      if (!g.firstOutpost) g.firstOutpost = site.outpost
      change(g, meta.openGift, 1)
      const giftText = Object.entries(meta.openGift)
        .map(([k, n]) => '+' + roadQty(n, k))
        .join(' ')
      note(g, site.name + ' reopened! ' + meta.family + ' join' + (giftText ? ' · ' + giftText : ' · iron runners'))
    } else {
      const wasCold = st.tethered
      st.warmth = 3
      st.tethered = false
      if (wasCold) {
        g.coldRecoveries++
        note(g, site.name + ' warm again · full pair back on the road')
      } else {
        note(g, site.name + ' stocked warm (3/3)')
      }
    }
    return
  }
  if (j.kind === 'auto') p.next = g.time + 10
  const first = Object.entries(j.gain)[0]
  if (first) note(g, first[1] + ' ' + first[0] + ' home · ' + roadNames[j.id])
}

function settleRelay(g: RoadGame) {
  const eat = Math.min(g.hunger, g.stock.food)
  const burn = Math.min(g.cold, g.stock.logs)
  g.stock.food -= eat
  g.hunger -= eat
  g.stock.logs -= burn
  g.cold -= burn
  if (eat || burn) note(g, g.hunger || g.cold ? 'Stores used for Relay post relief' : 'Relay post warm and fed again')
}

function recoverRelay(g: RoadGame) {
  for (const k of ['food', 'logs'] as const) {
    if (!(k === 'food' ? g.hunger : g.cold) || g.jobs.some(j => !!j.gain[k])) continue
    if (!roadAvailable(g)) return
    startJob(
      g,
      k === 'food' ? iceSite : spruceSite,
      'rescue',
      k === 'food' ? 'Emergency ice fishing' : 'Gathering deadwood',
      14,
      {},
      k === 'food' ? { food: 2 } : { logs: 2 }
    )
  }
}

function automateRoad(g: RoadGame) {
  const shed = g.plots[spruceSite]
  if (roadAvailable(g) && shed.building === 'shed' && !shed.rest && !roadBusy(g, spruceSite) && shed.next <= g.time && g.stock.logs < 18) {
    startJob(g, spruceSite, 'auto', 'Cutting firewood', actionWork(g, 'cut'), {}, { logs: 4 })
  }
  const shanty = g.plots[iceSite]
  if (roadAvailable(g) && shanty.building === 'shanty' && !shanty.rest && !roadBusy(g, iceSite) && shanty.next <= g.time && g.stock.food < 18) {
    startJob(g, iceSite, 'auto', 'Ice fishing', actionWork(g, 'fish'), {}, { food: 4 })
  }
  const barn = g.plots[barnSite]
  if (barn.building === 'barn' && barn.autoSled && !sledInUse(g) && roadAvailable(g) && !g.hunger && !g.cold) {
    const cost = roadPrice(g, millSite, 'resupply')
    const need = roadNeeds(g)
    const candidates = outpostList(g)
      .filter(o => o.open && o.warmth <= 1 && !roadBusy(g, outpostMeta[o.kind].site))
      .sort((a, b) => a.warmth - b.warmth)
    const target = candidates[0]
    if (target) {
      const urgent = target.warmth === 0
      const foodReserve = urgent ? 0 : need.turnFood
      const logReserve = urgent ? 0 : need.turnLogs
      if (g.stock.food >= (cost.food ?? 0) + foodReserve && g.stock.logs >= (cost.logs ?? 0) + logReserve) {
        const at = outpostMeta[target.kind].site
        startJob(
          g,
          at,
          'auto',
          'Auto-sled · ' + roadSites[at].name,
          actionWork(g, 'resupply', true),
          cost,
          {},
          { sled: true }
        )
        note(g, 'Auto-sled dispatched to ' + roadSites[at].name)
      }
    }
  }
}

export function roadTick(g: RoadGame) {
  g.time++
  for (const j of [...g.jobs]) {
    j.age++
    if (j.age >= 2 * j.walk + j.work) {
      g.jobs.splice(g.jobs.indexOf(j), 1)
      finishJob(g, j)
    }
  }

  if (g.time % turnLength === 0) {
    g.turns++
    const aid: RoadGoods = {}
    const cooled: string[] = []
    for (const kind of ['mill', 'timber', 'forge'] as const) {
      const st = g.outposts[kind]
      if (!st.open) continue
      if (st.warmth > 0) {
        for (const [k, n] of Object.entries(outpostMeta[kind].turnAid)) {
          aid[k as RoadResource] = (aid[k as RoadResource] ?? 0) + n
        }
        st.warmth--
        if (st.warmth === 0) {
          st.tethered = true
          g.coldEvents++
          cooled.push(roadSites[outpostMeta[kind].site].name)
        }
      }
    }
    g.lastAid = aid
    change(g, aid, 1)

    const n = roadNeeds(g)
    g.hunger += n.turnFood
    g.cold += n.turnLogs
    settleRelay(g)
    if (g.hunger || g.cold) {
      g.hard++
      note(g, 'Cold night at Relay post · neighbors gathering relief')
    } else if (cooled.length) {
      note(g, cooled.join(' & ') + ' grew cold · 1 hand tending stove')
    } else {
      const aidStr = Object.entries(aid)
        .map(([k, v]) => '+' + v + ' ' + k)
        .join(', ')
      note(g, 'Cold turn ' + g.turns + ' settled' + (aidStr ? ' · outposts sent ' + aidStr : ''))
    }
  }

  settleRelay(g)
  recoverRelay(g)
  startBookedPass(g)
  if (!g.passBooked) automateRoad(g)
}

export function roadAdvance(g: RoadGame, seconds: number) {
  if (!Number.isSafeInteger(seconds) || seconds < 0 || seconds > 86400) throw Error('Invalid duration')
  for (let i = 0; i < seconds; i++) roadTick(g)
}

export type RoadEntry = RoadOrder & { time: number }
export type RoadTrace = { version: 1; base: RoadGame; orders: RoadEntry[] }

export function roadReplay(t: RoadTrace, end: number) {
  if (t.version !== 1) throw Error('Different rules version')
  const g = structuredClone(t.base)
  for (const e of t.orders) {
    if (e.time > end) break
    roadAdvance(g, e.time - g.time)
    if (!roadApply(g, e)) throw Error('Invalid road order at ' + e.time)
  }
  roadAdvance(g, end - g.time)
  return g
}

export function roadNextStep(g: RoadGame): { label: string; at: number } {
  const step = (label: string, at: number) => ({ label, at })
  if (g.celebrated) return step('Convoy home · Revisit the arrival', passSite)
  if (g.hunger || g.cold) {
    const owed = [g.hunger ? g.hunger + ' food' : '', g.cold ? g.cold + ' logs' : ''].filter(Boolean).join(' + ')
    return step('Relay relief · ' + owed, g.hunger ? iceSite : spruceSite)
  }
  const coldOutpost = outpostList(g).find(o => o.open && o.warmth === 0)
  if (coldOutpost) {
    const at = outpostMeta[coldOutpost.kind].site
    const j = roadBusy(g, at)
    return step(j ? 'Relieving ' + roadSites[at].name : 'Relieve cold outpost · ' + roadSites[at].name, at)
  }
  const openCount = openOutpostCount(g)
  if (openCount === 0) {
    const broken = [westDrift, centerDrift, eastDrift].find(d => g.plots[d].cleared)
    if (broken !== undefined) {
      const target = broken === westDrift ? millSite : broken === centerDrift ? timberSite : forgeSite
      const j = roadBusy(g, target)
      return step(j ? 'Carrying supplies to ' + roadSites[target].name : 'Carry first load to ' + roadSites[target].name, target)
    }
    const breaking = g.jobs.find(j => roadSites[j.at].terrain === 'drift')
    if (breaking) return step('Breaking ' + roadSites[breaking.at].name.toLowerCase(), breaking.at)
    return step('Pick one drift to break first', westDrift)
  }
  if (!hasBarn(g)) {
    const buildingBarn = roadBusy(g, barnSite)
    if (buildingBarn) return step('Building sled barn · ' + (2 * buildingBarn.walk + buildingBarn.work - buildingBarn.age) + 's', barnSite)
    const cost = roadPrice(g, barnSite, 'barn').logs!
    return step(g.stock.logs >= cost ? 'Build sled barn · ' + cost + ' logs' : 'Sled barn · ' + g.stock.logs + '/' + cost + ' logs', g.stock.logs >= cost ? barnSite : spruceSite)
  }
  // If any opened outpost has unhauled rescue cargo ready, surface it!
  const readyHaul = outpostList(g).find(o => o.open && !o.hauled && o.warmth > 0)
  if (readyHaul) {
    const at = outpostMeta[readyHaul.kind].site
    const j = roadBusy(g, at)
    if (j) return step(j.what + ' · ' + (2 * j.walk + j.work - j.age) + 's', at)
    return step(outpostMeta[readyHaul.kind].haulLabel + ' · ' + roadSites[at].name, at)
  }
  if (openCount < 3) {
    const nextKind = (['mill', 'timber', 'forge'] as const).find(k => !g.outposts[k].open)!
    const at = outpostMeta[nextKind].site
    const drift = roadSites[at].drift!
    if (!g.plots[drift].cleared) {
      const j = roadBusy(g, drift)
      return step(j ? 'Breaking ' + roadSites[drift].name.toLowerCase() : 'Break ' + roadSites[drift].name + ' for ' + roadSites[at].name, drift)
    }
    const j = roadBusy(g, at)
    return step(j ? 'Opening ' + roadSites[at].name : 'Reopen ' + roadSites[at].name + ' · ' + openCount + '/3', at)
  }
  if (!g.passCleared) {
    if (g.passBooked) return step('Gathering 4 hands for High pass', passSite)
    const j = roadBusy(g, passSite)
    if (j) return step('Breaking High pass · ' + (2 * j.walk + j.work - j.age) + 's', passSite)
    return step('Clear High pass · 4 logs & 4 hands', passSite)
  }
  if (roadConvoyReady(g)) return step('Lead the winter convoy home', passSite)
  return step('Convoy stores · ' + g.stock.food + '/8 food · ' + g.stock.logs + '/4 logs', passSite)
}
