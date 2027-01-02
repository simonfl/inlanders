// Pure integer-clock rules for The long lots, Pointe-aux-Roches and Sault-au-Moulin.
// Open river-terrace settlement: spatial placement, local Granaries, woodlot-fed yards,
// earned standing automation, river trade barges, and open-ended Parish Charter pillars.
export type LotResource = 'food' | 'logs' | 'grain' | 'planks' | 'stone'
export type LotGoods = Partial<Record<LotResource, number>>
export type LotPoint = { x: number; z: number }
export type LotMap = 'headland' | 'rapids'
export type LotTerrain = 'camp' | 'shore' | 'land' | 'woods' | 'rock' | 'chute' | 'span' | 'landing'

export type LotSite = LotPoint & {
  name: string
  terrain: LotTerrain
  shoal?: boolean
  naturalQuay?: boolean
  fertile?: boolean
}

export const lotsTitle = 'The long lots'
export const headlandTitle = 'Pointe-aux-Roches'
export const rapidsTitle = 'Sault-au-Moulin'
export const lotYearLength = 400 // Spring 100, Summer 100, Autumn 80, Winter 120 (4 nights @ 30s)
export const lotSeasons = ['Spring', 'Summer', 'Autumn', 'Winter'] as const
export const lotNames = [
  'Jeanne', 'Louis', 'Rose', 'Pierre',
  'Anne', 'Jacques', 'Luc', 'Marie',
  'Émile', 'Margot', 'Claire', 'Henri',
]

export const hearthLot = 0
export const bluffLot = 18
export const headlandBluffLot = 12
export const rapidsChuteLot = 6
export const rapidsSpanLot = 7
export const rapidsLandingLot = 8
export const rapidsBluffLot = 12

export const lotSites: LotSite[] = [
  // Row 1 — Waterfront (z = -4.2 .. -4.4)
  { name: 'Hearth landing', x: 0.0, z: -4.4, terrain: 'camp' },
  { name: 'West cove', x: -8.8, z: -4.2, terrain: 'shore', shoal: true },
  { name: 'River bend', x: -4.4, z: -4.4, terrain: 'shore' },
  { name: 'South wharf', x: 4.4, z: -4.4, terrain: 'shore' },
  { name: 'East cove', x: 8.8, z: -4.2, terrain: 'shore', shoal: true },
  // Row 2 — Lower River Road & Loam Terrace (z = -0.3)
  { name: 'West loam', x: -8.8, z: -0.3, terrain: 'land', fertile: true },
  { name: 'Lower meadow', x: -4.4, z: -0.3, terrain: 'land' },
  { name: 'Village green', x: 0.0, z: -0.3, terrain: 'land' },
  { name: 'East meadow', x: 4.4, z: -0.3, terrain: 'land' },
  { name: 'East loam', x: 8.8, z: -0.3, terrain: 'land', fertile: true },
  // Row 3 — Upper Terrace & Standing Woods (z = 3.9)
  { name: 'Maple stand', x: -8.8, z: 3.9, terrain: 'woods' },
  { name: 'West terrace', x: -4.4, z: 3.9, terrain: 'land', fertile: true },
  { name: 'Central terrace', x: 0.0, z: 3.9, terrain: 'land' },
  { name: 'Birch rise', x: 4.4, z: 3.9, terrain: 'woods' },
  { name: 'Pine stand', x: 8.8, z: 3.9, terrain: 'woods' },
  // Row 4 — Upland Timber & Limestone Bluff (z = 8.1)
  { name: 'Cedar ridge', x: -8.0, z: 8.1, terrain: 'woods' },
  { name: 'High woodlot', x: -2.6, z: 8.1, terrain: 'woods' },
  { name: 'North ridge', x: 2.6, z: 8.1, terrain: 'woods' },
  { name: 'Limestone bluff', x: 7.8, z: 8.1, terrain: 'rock' },
]

// Level 5: Pointe-aux-Roches — narrow rocky headland with ONLY TWO sheltered coves (both visible on phone!).
// A second fishing pier competes directly with the Stone wharf berth, with reversible dismantling & upland farming.
export const headlandSites: LotSite[] = [
  // West's stone shelf is both the best fishing ground and the easiest place to dock a barge.
  { name: 'Point landing', x: 0.0, z: -7.2, terrain: 'camp' },
  { name: 'West cove', x: -6.2, z: -3.9, terrain: 'shore', shoal: true, naturalQuay: true },
  { name: 'East cove', x: 5.4, z: -4.6, terrain: 'shore' },
  // Row 2 — Narrow Headland Neck (z = -0.2)
  { name: 'West lee', x: -6.0, z: -0.2, terrain: 'land' },
  { name: 'Point green', x: -2.0, z: -0.2, terrain: 'land' },
  { name: 'East green', x: 2.0, z: -0.2, terrain: 'land', fertile: true },
  { name: 'Spruce bluff', x: 6.0, z: -0.2, terrain: 'woods' },
  // Row 3 — Sheltered Upland Bowl & Forest Belt (z = 4.0)
  { name: 'Maple hollow', x: -8.2, z: 4.0, terrain: 'woods' },
  { name: 'Upper loam', x: -4.1, z: 4.0, terrain: 'land', fertile: true },
  { name: 'Ridge cross', x: 0.0, z: 4.0, terrain: 'land' },
  { name: 'Cedar copse', x: 4.1, z: 4.0, terrain: 'woods' },
  { name: 'Balsam stand', x: 8.2, z: 4.0, terrain: 'woods' },
  // Row 4 — Western Granite Crag, High Loam & Back Woods (z = 8.2)
  { name: 'Granite crag', x: -7.2, z: 8.2, terrain: 'rock' },
  { name: 'High loam', x: -2.2, z: 8.2, terrain: 'land', fertile: true },
  { name: 'Pine ridge', x: 2.6, z: 8.2, terrain: 'woods' },
  { name: 'North woods', x: 7.4, z: 8.2, terrain: 'woods' },
]

// Level 6: Sault-au-Moulin — cascading waterfall gorge splits a tight Lower Basin from an elevated Upper Plateau.
// Build a water-powered mill on the Mill chute (Water sawmill OR Gristmill) and span the gorge with the Portage bridge
// to cut upper-plateau walks and launch the upriver voyageur convoy to Saint-Roch-d'en-Haut.
export const rapidsSites: LotSite[] = [
  // Lower Basin (south of the gorge, z < 0)
  { name: 'Basin landing', x: 0.0, z: -6.8, terrain: 'camp' },
  { name: 'West eddy', x: -6.6, z: -5.0, terrain: 'shore', shoal: true },
  { name: 'East quay', x: 6.2, z: -5.0, terrain: 'shore', naturalQuay: true },
  { name: 'Lower flat', x: -4.8, z: -1.4, terrain: 'land', fertile: true },
  { name: 'Mill green', x: 0.3, z: -1.8, terrain: 'land' },
  { name: 'East pine', x: 5.8, z: -1.0, terrain: 'woods' },
  // The Rapids Gorge (z ≈ 1.5)
  { name: 'Mill chute', x: -2.0, z: 1.5, terrain: 'chute' },
  { name: 'Gorge span', x: 2.4, z: 1.5, terrain: 'span' },
  // Upper Plateau (above the falls, z >= 5.5)
  { name: 'Upper landing', x: -5.6, z: 5.5, terrain: 'landing' },
  { name: 'Plateau loam', x: -1.4, z: 5.5, terrain: 'land', fertile: true },
  { name: 'Bridge head', x: 2.8, z: 5.5, terrain: 'land' },
  { name: 'Birch terrace', x: 6.8, z: 5.5, terrain: 'woods' },
  { name: 'Granite bluff', x: -6.8, z: 9.6, terrain: 'rock' },
  { name: 'High meadow', x: -2.2, z: 9.6, terrain: 'land', fertile: true },
  { name: 'Maple crest', x: 2.4, z: 9.6, terrain: 'woods' },
  { name: 'North woods', x: 6.8, z: 9.6, terrain: 'woods' },
]

export function lotSitesFor(g: LotGame): LotSite[] {
  return g.map === 'rapids' ? rapidsSites : g.map === 'headland' ? headlandSites : lotSites
}

export function lotBluffFor(g: LotGame): number {
  return g.map === 'rapids' ? rapidsBluffLot : g.map === 'headland' ? headlandBluffLot : bluffLot
}

export type LotBuilding =
  | 'pier'
  | 'wharf'
  | 'yard'
  | 'field'
  | 'oven'
  | 'mill'
  | 'granary'
  | 'house'
  | 'quarry'
  | 'hall'
  | 'waterMill'
  | 'gristMill'
  | 'bridge'

export const lotPlans: Record<LotBuilding, { name: string; info: string; cost: LotGoods }> = {
  pier: { name: 'Fishing pier', cost: { logs: 5 }, info: 'Auto-fish 4 food/run (+2 on shoal coves) until freeze.' },
  wharf: { name: 'Stone wharf', cost: { stone: 6, planks: 6 }, info: 'Welcomes river trade barges. Export planks, stone, or food.' },
  yard: { name: 'Wood yard', cost: { logs: 5 }, info: 'Auto-log 2 + 1 per adjacent standing woodlot. Stops at 24 logs.' },
  field: { name: 'Wheat field', cost: { logs: 2 }, info: 'Plant before autumn. Yields 10 grain (14 on rich loam).' },
  oven: { name: 'Clay oven', cost: { logs: 4 }, info: 'Auto-bake 2 grain + 1 log → 6 food (2× faster beside wheat).' },
  mill: { name: 'Sawmill', cost: { logs: 5 }, info: 'Starts on Auto-saw (2 logs → 4 planks, protecting winter fuel). Switch to manual anytime.' },
  granary: { name: 'Granary', cost: { logs: 6 }, info: 'Local storehouse: nearby workplaces drop off here instead of Hearth.' },
  house: { name: 'Stone-hearth house', cost: { planks: 4 }, info: 'Shelters 2 neighbors, saves 2 winter logs/night (+1 windbreak beside woods).' },
  quarry: { name: 'Limestone quarry', cost: { planks: 6 }, info: 'Auto-cut 3 stone/run (shore with 4 spare planks for 6 stone).' },
  hall: { name: 'Parish hall', cost: { planks: 8, logs: 6 }, info: 'Build on any open lot to host La Fête des Côtes once 2/3 Charter pillars are met.' },
  waterMill: { name: 'Water sawmill', cost: { logs: 6 }, info: 'Rapids-powered: saws 2 logs → 6 planks fast (pauses in winter).' },
  gristMill: { name: 'Gristmill', cost: { logs: 6 }, info: 'Rapids-powered: grinds 2 grain → 8 food with 0 firewood (pauses in winter).' },
  bridge: { name: 'Portage bridge', cost: { planks: 6, stone: 4 }, info: 'Spans the gorge: cuts upper-plateau walks by 14s/trip and opens Upper landing.' },
}

export type ReliefAction = 'sendProvisions' | 'sendRepairs'
export type ReliefBoat = { action: ReliefAction; time: number; cargo: LotGoods }
export type ConvoyAction = 'sendTimberRaft' | 'sendFlourCanoes'
export type ConvoyLaunch = { action: ConvoyAction; time: number; cargo: LotGoods; mill?: 'waterMill' | 'gristMill' }
export type IslandReturnAction = 'islandPlanks' | 'islandFood'
export type TradeAction = 'tradePlanks' | 'tradeLogs' | 'tradeStone' | 'tradeFood'

export type LotAction =
  | ReliefAction
  | ConvoyAction
  | IslandReturnAction
  | LotBuilding
  | 'cut'
  | 'clear'
  | 'driftwood'
  | 'fish'
  | 'ice'
  | 'saw'
  | 'autoSaw'
  | 'stopSaw'
  | 'hold'
  | 'release'
  | 'brace'
  | 'conserve'
  | 'pause'
  | 'remove'
  | 'cancel'
  | 'invite'
  | 'inviteBread'
  | TradeAction
  | 'charter'

export type LotOrder = { at: number; action: LotAction }

export type LotPlot = {
  building?: LotBuilding
  cleared?: boolean
  rest?: boolean
  autoSaw?: boolean
  hold?: boolean
  brace?: boolean
  stock: number
  next: number
  ripe: number
}

export type LotCue = 'hammer' | 'saw' | 'chisel' | 'wood' | 'paddle' | 'soil'

export type LotJob = {
  id: number
  at: number
  hub: number // Drop-off hub (Hearth or nearest Granary!)
  what: string
  kind: 'manual' | 'build' | 'auto' | 'rescue' | 'trade'
  cue: LotCue
  cost: LotGoods
  gain: LotGoods
  plan?: LotBuilding
  walk: number
  work: number
  age: number
}

export type PillarKey = 'harvest' | 'wharf' | 'parish'
export type PillarInfo = {
  key: PillarKey
  name: string
  done: boolean
  detail: string
}

export type LotArrival = {
  year: number
  season: string
  population: number
  pillars: PillarKey[]
  hallAt: number
  woodsKept: number
  granaries: number
  trades: number
  breadBaked: number
  warmWinters: number
  stores: Record<LotResource, number>
}

export type LotGame = {
  lots: true
  map?: LotMap
  logQuay?: true
  rapidsRules?: 2
  boats?: ReliefBoat[]
  convoy?: ConvoyLaunch
  islandVisit?: IslandReturnAction
  time: number
  stock: Record<LotResource, number>
  plots: LotPlot[]
  jobs: LotJob[]
  population: number
  winters: number
  warmWinters: number
  parishNights: number
  parishWarmWinters: number
  hard: number
  lastHard: number
  hunger: number
  cold: number
  catchLeft: number
  totalBread: number
  tradesDone: number
  celebrated: number
  arrival?: LotArrival
  log: string[]
}

export function freshLots(mode: boolean | LotMap = false): LotGame {
  const map: LotMap | undefined = mode === true ? 'headland' : mode || undefined
  const sites = map === 'rapids' ? rapidsSites : map === 'headland' ? headlandSites : lotSites
  const g: LotGame = {
    lots: true,
    time: 0,
    stock: { food: 8, logs: 6, grain: 0, planks: 0, stone: 0 },
    plots: sites.map(s => ({
      stock: s.terrain === 'woods' ? 8 : 0,
      next: 0,
      ripe: 0,
    })),
    jobs: [],
    population: 4,
    winters: 0,
    warmWinters: 0,
    parishNights: 0,
    parishWarmWinters: 0,
    hard: 0,
    lastHard: 0,
    hunger: 0,
    cold: 0,
    catchLeft: 20,
    totalBread: 0,
    tradesDone: 0,
    celebrated: 0,
    log: [],
  }
  if (map === 'headland') {
    g.map = 'headland'
    g.boats = []
    // Salvaged planks and half a repair stone load let the headland open
    // straight into a West cove wharf or first house without skipping stone work.
    g.stock = { food: 8, logs: 4, grain: 0, planks: 4, stone: 3 }
  } else if (map === 'rapids') {
    g.map = 'rapids'
    // Set the terms in the opening village, so replay always pays the same
    // price. The east bank can import the very first planks by barge.
    g.logQuay = true
    // A trace carries its rules so an existing village replays identically.
    g.rapidsRules = 2
  }
  return g
}

export function isRapids(g: LotGame) {
  return g.map === 'rapids'
}

export function isConvoy(action: LotAction): action is ConvoyAction {
  return action === 'sendTimberRaft' || action === 'sendFlourCanoes'
}

export function isIslandReturn(action: LotAction): action is IslandReturnAction {
  return action === 'islandPlanks' || action === 'islandFood'
}

export function islandReturnGain(action: IslandReturnAction): LotGoods {
  return action === 'islandPlanks' ? { stone: 4, food: 12 } : { stone: 4, planks: 6 }
}

export function isUpperPlateau(at: number) {
  return at >= rapidsLandingLot
}

export function lotBridgeBuilt(g: LotGame) {
  return lotBuilt(g, 'bridge')
}

export function lotWaterMillType(g: LotGame): 'waterMill' | 'gristMill' | null {
  if (!isRapids(g)) return null
  const b = g.plots[rapidsChuteLot]?.building
  return b === 'waterMill' || b === 'gristMill' ? b : null
}

export function lotHasWaterPower(g: LotGame) {
  return lotWaterMillType(g) !== null
}

export function lotBridgePreview(g: LotGame) {
  if (!isRapids(g) || lotBridgeBuilt(g)) return { lotsShortened: 0, savedPerTrip: 0 }
  const proj = projectPending(g)
  const after = structuredClone(proj)
  after.plots[rapidsSpanLot].building = 'bridge'
  let lotsShortened = 0
  let savedPerTrip = 0
  for (let i = rapidsLandingLot; i < rapidsSites.length; i++) {
    const delta = 2 * (lotWalk(proj, i) - lotWalk(after, i))
    if (delta > 0) {
      lotsShortened++
      if (delta > savedPerTrip) savedPerTrip = delta
    }
  }
  return { lotsShortened, savedPerTrip }
}

export const lotQty = (n: number, unit: string) => n + ' ' + (n === 1 ? unit.replace(/s$/, '') : unit)
export const lotDist = (a: LotPoint, b: LotPoint) => Math.hypot(a.x - b.x, a.z - b.z)

export function lotDay(g: LotGame) {
  return g.time % lotYearLength
}

export function lotYear(g: LotGame) {
  return Math.floor(g.time / lotYearLength) + 1
}

export function lotSeason(g: LotGame) {
  const d = lotDay(g)
  if (d < 100) return 0 // Spring
  if (d < 200) return 1 // Summer
  if (d < 280) return 2 // Autumn
  return 3 // Winter (120s = 4 nights @ 30s)
}

export function lotFrozen(g: LotGame) {
  return lotDay(g) >= 280
}

export function lotBuiltCount(g: LotGame, b: LotBuilding) {
  return g.plots.filter(p => p.building === b).length
}

export function lotBuilt(g: LotGame, b: LotBuilding) {
  return lotBuiltCount(g, b) > 0
}

export function lotBeds(g: LotGame) {
  return 2 + lotBuiltCount(g, 'house') * 2
}

export function lotHoused(g: LotGame) {
  return Math.min(lotBeds(g), g.population)
}

export function housingProgress(g: LotGame, goal = 10) {
  const housed = lotHoused(g)
  return (housed < goal ? housed + '/' + goal : housed) + ' housed'
}

export function lotBusy(g: LotGame, at: number) {
  return g.jobs.find(j => j.at === at && j.kind !== 'rescue')
}

export function cancelStopsSaw(g: LotGame, at: number) {
  const p = g.plots[at]
  if (!p?.autoSaw || (p.building !== 'mill' && p.building !== 'waterMill')) return false
  const j = lotBusy(g, at)
  return j?.kind === 'auto' || (g.rapidsRules === 2 && j?.kind === 'manual')
}

export function lotAvailable(g: LotGame) {
  return Math.max(0, g.population - g.jobs.length)
}

// Standing woodlot = unbuilt, uncleared woods site (excluding pending clear when previewing).
export function isStandingWood(g: LotGame, i: number, preview = false) {
  const s = lotSitesFor(g)[i]
  if (!s || s.terrain !== 'woods') return false
  const p = g.plots[i]
  if (p.cleared || p.building) return false
  const pending = preview && lotBusy(g, i)
  if (pending && (pending.what === 'Clearing' || pending.plan === 'yard')) return false
  return true
}

export function adjacentWoods(g: LotGame, at: number, preview = false) {
  const sites = lotSitesFor(g)
  const origin = sites[at]
  return sites.filter((s, i) => i !== at && isStandingWood(g, i, preview) && lotDist(origin, s) <= 6.2).length
}

export function lotYardYield(g: LotGame, at: number, preview = false) {
  return 2 + adjacentWoods(g, at, preview)
}

export function isShelteredHouse(g: LotGame, at: number) {
  return adjacentWoods(g, at, false) > 0
}

// Keep future home sites separate from occupied ones. Only existing or
// committed houses can change the village's current heating requirement.
export function lotClearImpact(g: LotGame, at: number) {
  const sites = lotSitesFor(g)
  const origin = sites[at]
  const proj = projectPending(g)
  const yards: { site: number; before: number; after: number }[] = []
  const windbreakHouses: number[] = []
  const exposedLots: number[] = []
  for (let i = 0; i < sites.length; i++) {
    if (i === at) continue
    if (lotDist(origin, sites[i]) > 6.2) continue
    const b = proj.plots[i].building
    if (b === 'yard') {
      const before = lotYardYield(proj, i)
      yards.push({ site: i, before, after: Math.max(2, before - 1) })
    } else if (adjacentWoods(proj, i) === 1) {
      if (b === 'house') windbreakHouses.push(i)
      else if (!b && (sites[i].terrain === 'land' || proj.plots[i].cleared)) exposedLots.push(i)
    }
  }
  const beforeFuel = lotNightFuel(proj)
  proj.plots[at].cleared = true
  const fuelDelta = Math.max(0, lotNightFuel(proj) - beforeFuel)
  return { yards, windbreakHouses, exposedLots, fuelDelta }
}

// Compute salvage refund (half of build cost, floored) for dismantling building `b`.
export function lotSalvage(b: LotBuilding, g: LotGame, at: number): LotGoods {
  const salvage: LotGoods = {}
  for (const [k, n] of Object.entries(lotPrice(b, g, at))) {
    const half = Math.floor(n / 2)
    if (half > 0) salvage[k as LotResource] = half
  }
  return salvage
}

// Project a copy with all currently pending build/clear orders applied (for truthful previews!).
function projectPending(g: LotGame) {
  const proj = structuredClone(g)
  for (const j of g.jobs) {
    if (j.plan) proj.plots[j.at].building = j.plan
    else if (j.what === 'Clearing') proj.plots[j.at].cleared = true
  }
  return proj
}

// Truthful new-house heat preview respecting the 2-windbreak cap, 1-log/night floor, and pending houses/clears!
export function lotHouseHeatPreview(g: LotGame, at: number) {
  const proj = projectPending(g)
  const bedsBefore = lotBeds(proj)
  const fuelBefore = lotNightFuel(proj)
  const isWindbreak = isShelteredHouse(proj, at)
  proj.plots[at].building = 'house'
  const bedsAfter = lotBeds(proj)
  const fuelAfter = lotNightFuel(proj)
  const fuelSaved = Math.max(0, fuelBefore - fuelAfter)
  // Check how much of fuelSaved came specifically from windbreak vs beds alone.
  const noWindbreak = projectPending(g)
  // Count existing sheltered houses before placing at `at`.
  const existingWindbreaks = noWindbreak.plots.filter((p, i) => p.building === 'house' && isShelteredHouse(noWindbreak, i)).length
  const windbreakActive = isWindbreak && existingWindbreaks < 2 && fuelSaved > Math.max(0, Math.min(2, Math.max(0, proj.population - bedsBefore)))
  return {
    bedsBefore,
    bedsAfter,
    fuelBefore,
    fuelAfter,
    fuelSaved,
    isWindbreak,
    windbreakCapped: isWindbreak && existingWindbreaks >= 2,
    windbreakActive,
  }
}

// Truthful Granary delivery-hub preview honoring both built and pending Granaries!
export function lotGranaryPreview(g: LotGame, at: number) {
  const sites = lotSitesFor(g)
  const proj = projectPending(g)
  let helped = 0
  let bestSaved = 0
  let bestName = ''
  for (let i = 1; i < sites.length; i++) {
    if (i === at) continue
    const before = lotWalk(proj, i)
    const after = lotWalk(proj, i, at)
    if (after < before) {
      helped++
      const saved = 2 * (before - after)
      if (saved > bestSaved) {
        bestSaved = saved
        bestName = sites[i].name
      }
    }
  }
  return { helped, bestSaved, bestName }
}

// Truthful dismantle preview: exact salvage refund + exact village/pillar/heat/walk/output consequences!
export function lotDismantlePreview(g: LotGame, at: number) {
  const sites = lotSitesFor(g)
  const b = g.plots[at].building!
  const salvage = lotSalvage(b, g, at)
  const proj = projectPending(g)
  const bedsBefore = lotBeds(proj)
  const fuelBefore = lotNightFuel(proj)
  const harvestBefore = lotPillars(proj).find(p => p.key === 'harvest')!.done
  const after = structuredClone(proj)
  delete after.plots[at].building
  const bedsAfter = lotBeds(after)
  const fuelDelta = lotNightFuel(after) - fuelBefore
  const harvestAfter = lotPillars(after).find(p => p.key === 'harvest')!.done
  const fieldsAfter = lotBuiltCount(after, 'field')
  const ovensAfter = lotBuiltCount(after, 'oven')
  const granariesAfter = lotBuiltCount(after, 'granary')

  let lotsLengthened = 0
  if (b === 'granary') {
    for (let i = 1; i < sites.length; i++) {
      if (i === at) continue
      if (lotWalk(after, i) > lotWalk(proj, i)) lotsLengthened++
    }
  }
  let ovenLosesSpeed = false
  if (b === 'field') {
    for (let i = 0; i < sites.length; i++) {
      if (proj.plots[i].building === 'oven' && lotNearWheat(proj, i) && !lotNearWheat(after, i)) {
        ovenLosesSpeed = true
      }
    }
  }

  return {
    building: b,
    salvage,
    bedsBefore,
    bedsAfter,
    fuelDelta,
    fieldsAfter,
    ovensAfter,
    granariesAfter,
    losesHarvestPillar: !g.boats && !isRapids(g) && harvestBefore && !harvestAfter,
    breaksHarvestReq: !g.boats && !isRapids(g) && (
      (b === 'field' && fieldsAfter < 2) ||
      (b === 'oven' && ovensAfter < 1) ||
      (b === 'granary' && granariesAfter < 1)),
    ovenLosesSpeed,
    lotsLengthened,
    pierYield: b === 'pier' ? lotFishYield(g, at) : 0,
    yardYield: b === 'yard' ? lotYardYield(g, at, true) : 0,
    waterPowerLost: b === 'waterMill' || b === 'gristMill',
  }
}

// True when no standing woodlot can be cut right now and no Wood yard exists (prevents timber dead-ends).
export function needsDriftwoodFallback(g: LotGame) {
  if (lotBuilt(g, 'yard')) return false
  const hasCuttableWood = lotSitesFor(g).some((_, i) => isStandingWood(g, i, true) && g.plots[i].stock > 0 && !lotBusy(g, i))
  return !hasCuttableWood
}

export function lotNearWheat(g: LotGame, at: number, includePending = false) {
  const sites = lotSitesFor(g)
  const origin = sites[at]
  return g.plots.some(
    (p, i) => (p.building === 'field' || (includePending && lotBusy(g, i)?.plan === 'field')) && lotDist(origin, sites[i]) <= 6.0
  )
}

export function lotGrainYield(at: number, g?: LotGame) {
  const sites = g ? lotSitesFor(g) : lotSites
  return sites[at].fertile ? 14 : 10
}

// Workloads in seconds. A catch loaded on the freeze tick can still be brought home.
const buildWork = 14
const pierWork = 12
const autoRest = 12

export function lotPierPreview(g: LotGame, at: number) {
  let walk = lotWalk(g, at)
  const build = 2 * walk + buildWork
  // Construction keeps its original route. A granary ready when the pier
  // opens can shorten the first fishing trip, even on the same tick.
  for (const j of g.jobs) {
    if (j.plan === 'granary' && 2 * j.walk + j.work - j.age <= build) {
      walk = Math.min(walk, lotWalk(g, at, j.at))
    }
  }
  const day = lotDay(g)
  return {
    interval: 2 * walk + pierWork + autoRest,
    afterThaw: 280 - day < build + walk + pierWork || (day >= 200 && !g.catchLeft),
  }
}

export function lotFishYield(g: LotGame, at: number, includePending = false) {
  const sites = lotSitesFor(g)
  if (g.map === 'headland') return sites[at].shoal ? 7 : 4
  const base = sites[at].shoal ? 6 : 4
  // Only neighboring piers on the long lots share the wharf's equipment.
  const wharfBoost = g.plots.some(
    (p, i) =>
      (p.building === 'wharf' || (includePending && lotBusy(g, i)?.plan === 'wharf')) &&
      lotDist(sites[at], sites[i]) <= 4.5
  )
    ? 1
    : 0
  return base + wharfBoost
}

export function lotCatchQuota(g: LotGame) {
  return 20 + lotBuiltCount(g, 'pier') * 4 + (g.map !== 'headland' && lotBuilt(g, 'wharf') ? 6 : 0)
}

// Delivery geography: find the nearest built Granary within 6.8 units, otherwise Hearth landing!
export function lotNearestHub(g: LotGame, at: number, extraGranary?: number): number {
  const sites = lotSitesFor(g)
  const target = sites[at]
  let bestHub = hearthLot
  let bestDist = lotDist(target, sites[hearthLot]) + (isRapids(g) && !lotBridgeBuilt(g) && isUpperPlateau(at) ? 10.85 : 0)
  for (let i = 0; i < sites.length; i++) {
    if (i === at) continue
    if (g.plots[i].building !== 'granary' && i !== extraGranary) continue
    const raw = lotDist(target, sites[i])
    if (raw > 6.8) continue
    // A Granary on the same side of the gorge avoids the portage detour!
    const crosses = isRapids(g) && !lotBridgeBuilt(g) && isUpperPlateau(at) !== isUpperPlateau(i)
    const d = raw + (crosses ? 10.85 : 0)
    if (d < bestDist) {
      bestDist = d
      bestHub = i
    }
  }
  return bestHub
}

export function lotWalk(g: LotGame, at: number, extraGranary?: number) {
  const sites = lotSitesFor(g)
  const hub = lotNearestHub(g, at, extraGranary)
  const d = lotDist(sites[at], sites[hub])
  const base = Math.max(2, Math.ceil(d / 1.55))
  const detour = isRapids(g) && !lotBridgeBuilt(g) && isUpperPlateau(at) !== isUpperPlateau(hub) ? 7 : 0
  return base + detour
}

export function lotNightFuel(g: LotGame) {
  const exposed = Math.max(0, g.population - lotBeds(g))
  // Each sheltered stone-hearth house (beside standing woods) saves 1 extra winter log/night (min 1 log/night overall).
  const windbreaks = g.plots.filter((p, i) => p.building === 'house' && isShelteredHouse(g, i)).length
  const base = 2 + exposed + (g.population >= 10 ? 1 : 0)
  return Math.max(1, base - Math.min(2, windbreaks))
}

export function lotNeeds(g: LotGame) {
  const d = lotDay(g)
  const nights = d < 280 ? 4 : Math.ceil((lotYearLength - d) / 30)
  const fuel = lotNightFuel(g)
  // Meals before freeze happen every 40s (40, 80, 120, 160, 200, 240 -> 6 meals).
  const preMeals = d < 280 ? Math.max(0, 6 - Math.floor(d / 40)) * Math.floor(g.population / 2) : 0
  return {
    nights,
    fuel,
    winterFood: g.population * nights + g.hunger,
    winterLogs: fuel * nights + g.cold,
    preMeals,
    until: lotFrozen(g) ? 30 - ((d - 280) % 30) : 280 - d,
  }
}

export function lotFoodTarget(g: LotGame) {
  const normal = Math.max(28, g.population * 4 + 4)
  if (!isRapids(g) || g.celebrated || g.population < 10) return normal
  // Ten neighbors need 46 food to send 36. Don't strand a working mill at 44.
  const provisions = lotPrice('sendFlourCanoes', g, rapidsLandingLot).food!
  return Math.max(normal, provisions + g.population)
}

// Ordinary sawmills stop below the raft's cargo requirement. The water
// sawmill has a separate standing order for the full shipment.
export const lotSawTarget = 12
export const lotQuarryTarget = 18

export function lotSawReserve(g: LotGame) {
  return lotSeason(g) < 2 ? 4 : lotNeeds(g).winterLogs
}

// Use the same restart conditions in the scheduler and the selected workplace.
// The winter HUD shows what the village needs, not the production target.
export function foodWorkWait(g: LotGame, p: LotPlot) {
  if (p.building === 'pier' && lotFrozen(g)) return 'frozen'
  if (p.rest) return 'paused'
  if (p.building === 'pier' && g.catchLeft <= 0) return 'fishedOut'
  if (g.stock.food >= lotFoodTarget(g)) return 'food'
  if (p.building === 'oven') {
    if (g.stock.grain < (p.hold ? 6 : 2)) return 'grain'
    if (g.stock.logs <= 0) return 'logs'
    // Spend heating logs only when the next meal is at risk.
    if (lotFrozen(g) && g.stock.food >= g.population && g.stock.logs <= lotNeeds(g).winterLogs) return 'heat'
  }
  if (p.next > g.time) return 'between'
  if (!lotAvailable(g)) return 'hands'
}

const wheelWork = { waterMill: 10, gristMill: 8 }

// The last batch must leave the wheel before ice stops it. A finished
// load can still be carried home. Use the operator's actual granary route.
function wheelClosing(g: LotGame, mill: keyof typeof wheelWork) {
  return g.rapidsRules === 2 && 280 - lotDay(g) < lotWalk(g, rapidsChuteLot) + wheelWork[mill]
}

// The selected wheel and the scheduler should agree on why the next batch
// hasn't started. Work in progress is handled by the caller.
export function wheelWait(g: LotGame, p: LotPlot) {
  if (lotFrozen(g)) return 'frozen'
  if (p.building !== 'waterMill' && p.building !== 'gristMill') return 'unbuilt'
  if (wheelClosing(g, p.building)) return 'closing'
  if (p.rest) return 'paused'
  if (p.building === 'waterMill') {
    if (!p.autoSaw) return 'manual'
    if (g.stock.planks >= 16) return 'planks'
    if (g.stock.logs < lotSawReserve(g) + 2) return 'logs'
  } else {
    if (g.stock.food >= lotFoodTarget(g)) return 'food'
    if (g.stock.grain < (p.hold ? 6 : 2)) return 'grain'
  }
  if (p.next > g.time) return 'between'
  if (!lotAvailable(g)) return 'hands'
}

export function lotPillars(g: LotGame): PillarInfo[] {
  const fields = lotBuiltCount(g, 'field')
  const ovens = lotBuiltCount(g, 'oven')
  const granaries = lotBuiltCount(g, 'granary')
  const harvestDone = fields >= 2 && ovens >= 1 && granaries >= 1 && g.totalBread >= 24

  const wharfDone = lotBuilt(g, 'wharf') && g.tradesDone >= 2

  const parishDone = g.parishWarmWinters >= 1
  const parishDetail = parishDone
    ? `✓ Sheltered 10+ warm through winter`
    : lotFrozen(g) && g.parishNights > 0
      ? `${g.parishNights}/4 warm winter nights with 10+ sheltered`
      : `Shelter 10+ housed neighbors through all 4 winter nights`

  return [
    {
      key: 'harvest',
      name: 'Granary & Bakery',
      done: harvestDone,
      detail: `${fields}/2 fields · ${ovens}/1 oven · ${granaries}/1 granary · ${g.totalBread}/24 bread`,
    },
    {
      key: 'wharf',
      name: 'River Trade Wharf',
      done: wharfDone,
      detail: `${lotBuilt(g, 'wharf') ? '✓' : '○'} Stone wharf · ${Math.min(2, g.tradesDone)}/2 barge shipments`,
    },
    {
      key: 'parish',
      name: 'Warm Parish',
      done: parishDone,
      detail: parishDetail,
    },
  ]
}

export function lotPillarsDone(g: LotGame) {
  return lotPillars(g).filter(p => p.done).length
}

export function charterStamp(g: LotGame) {
  // A player can take down a bakery or wharf after the celebration.
  return lotPillars(g)
    .filter(p => g.arrival ? g.arrival.pillars.includes(p.key) : p.done)
    .map(p => p.name).join(' · ')
}

export function lotHallSite(g: LotGame) {
  return g.plots.findIndex(p => p.building === 'hall')
}

export function lotCharterReady(g: LotGame) {
  const at = lotHallSite(g)
  return !g.celebrated && at >= 0 && !lotIssue(g, { at, action: 'charter' })
}

export function reliefGoal(g: LotGame) {
  return g.boats?.length ? 10 : 6
}

export function isRelief(action: LotAction): action is ReliefAction {
  return action === 'sendProvisions' || action === 'sendRepairs'
}

export function lotBuildingName(g: LotGame, at: number, b: LotBuilding) {
  return b === 'wharf' && lotPrice(b, g, at).logs ? 'Log wharf' : lotPlans[b].name
}

export function lotPrice(action: LotAction, g: LotGame, at: number): LotGoods {
  if (action === 'wharf' && lotSitesFor(g)[at].naturalQuay) {
    return isRapids(g) && g.logQuay ? { logs: 5 } : { planks: 4 }
  }
  if (action === 'sendProvisions') return g.boats?.length ? { food: 32, logs: 12 } : { food: 16, logs: 6 }
  if (action === 'sendRepairs') return g.boats?.length ? { planks: 12, stone: 15 } : { planks: 8, stone: 6 }
  if (action === 'sendTimberRaft') return { planks: 16, stone: 12, logs: 10 }
  if (action === 'sendFlourCanoes') return { food: 36, grain: 16, logs: 8 }
  if (action === 'islandPlanks') return { planks: 6 }
  if (action === 'islandFood') return { food: 22 }
  if (action in lotPlans) return { ...lotPlans[action as LotBuilding].cost }
  if (action === 'saw') return { logs: 2 }
  if (action === 'invite') return { food: 6 }
  if (action === 'inviteBread') return lotBuilt(g, 'gristMill') ? { grain: 2 } : { grain: 2, logs: 1 }
  if (action === 'tradePlanks') return { planks: 12 }
  if (action === 'tradeLogs') return { logs: 10 }
  if (action === 'tradeStone') return { stone: 10 }
  if (action === 'tradeFood') return { food: 14 }
  if (action === 'charter') return { food: 10, logs: 4 }
  return {}
}

export function isTrade(action: LotAction): action is TradeAction {
  return action === 'tradePlanks' || action === 'tradeLogs' || action === 'tradeStone' || action === 'tradeFood'
}

export function lotTradeReturn(action: TradeAction): LotGoods {
  if (action === 'tradePlanks' || action === 'tradeLogs') return { food: 12, stone: 3 }
  if (action === 'tradeStone') return { food: 12, logs: 6 }
  return { planks: 8, stone: 4 }
}

export function lotOptions(g: LotGame, at: number): LotAction[] {
  const s = lotSitesFor(g)[at]
  if (!s) return []
  const p = g.plots[at]
  const j = lotBusy(g, at)
  if (s.terrain === 'camp') {
    const acts: LotAction[] = []
    if (g.population < 12 && !lotFrozen(g)) {
      acts.push('invite')
      if (lotBuilt(g, 'oven') || lotBuilt(g, 'gristMill')) acts.push('inviteBread')
    }
    if (g.boats && !g.celebrated) acts.push('sendProvisions', 'sendRepairs')
    if (isRapids(g) && !g.celebrated && !g.islandVisit && !j) acts.push('islandPlanks', 'islandFood')
    if (j && j.kind !== 'auto') acts.push('cancel')
    else if (needsDriftwoodFallback(g)) acts.push('driftwood')
    return acts
  }
  if (s.terrain === 'landing') {
    return g.celebrated ? [] : ['sendTimberRaft', 'sendFlourCanoes']
  }
  if (j && j.kind !== 'auto') return ['cancel']
  if (p.building) {
    if (p.building === 'house') return ['remove']
    if (p.building === 'granary') return ['remove']
    if (p.building === 'bridge') return []
    if (p.building === 'hall') return g.celebrated ? [] : ['charter']
    if (p.building === 'mill' || p.building === 'waterMill') {
      const policy: LotAction = p.autoSaw ? 'stopSaw' : 'autoSaw'
      return j ? [policy, 'cancel'] : [policy, 'saw', 'remove']
    }
    if (p.building === 'oven' || p.building === 'gristMill') {
      const policy: LotAction = p.hold ? 'release' : 'hold'
      return j ? [policy, 'pause'] : [policy, 'pause', 'remove']
    }
    if (p.building === 'quarry') {
      const policy: LotAction = p.brace ? 'conserve' : 'brace'
      return j ? [policy, 'pause'] : [policy, 'pause', 'remove']
    }
    if (p.building === 'wharf') {
      const acts: LotAction[] = lotFrozen(g)
        ? []
        : isRapids(g)
          ? ['tradePlanks', 'tradeLogs', 'tradeStone', 'tradeFood']
          : [g.boats ? 'tradeLogs' : 'tradePlanks', 'tradeStone', 'tradeFood']
      if (g.map === 'headland' || isRapids(g)) acts.push('remove')
      return acts
    }
    if (p.building === 'pier' && lotFrozen(g)) {
      // A catch landed just before freeze can still be on its way home.
      return j ? [] : ['ice', 'remove']
    }
    return j ? ['pause'] : ['pause', 'remove']
  }
  if (s.terrain === 'chute') return ['waterMill', 'gristMill']
  if (s.terrain === 'span') return ['bridge']
  if (s.terrain === 'shore') {
    if (lotFrozen(g)) return ['ice']
    return ['fish', 'pier', 'wharf']
  }
  if (s.terrain === 'rock') return ['quarry']
  if (s.terrain === 'woods' && !p.cleared) {
    return ['cut', 'yard', 'clear']
  }
  // Open or cleared land: generous freedom to shape your village!
  const builds: LotAction[] = ['house', 'field', 'oven', 'mill', 'granary']
  if (!g.map && !lotBuilt(g, 'hall')) builds.push('hall')
  return builds
}

// Prices and free hands can change while a plan is open. Don't offer a
// second copy of a unique building or project more beds than the village allows.
export function lotBuildLimit(g: LotGame, action: LotAction) {
  if (action === 'house' && lotBeds(g) + 2 * g.jobs.filter(j => j.plan === 'house').length >= 12) return 'Twelve beds are enough'
  if ((action === 'mill' || action === 'hall' || action === 'wharf') && (lotBuilt(g, action) || g.jobs.some(j => j.plan === action))) {
    return 'Already built'
  }
  return null
}

export function lotIssue(g: LotGame, o: LotOrder): string | null {
  const { at, action } = o
  if (!lotOptions(g, at).includes(action)) return 'Choose another site.'
  if (['cancel', 'pause', 'autoSaw', 'stopSaw', 'hold', 'release', 'brace', 'conserve', 'remove'].includes(action)) return null
  const s = lotSitesFor(g)[at]
  const p = g.plots[at]

  if (isRelief(action)) {
    const goal = reliefGoal(g)
    if (lotHoused(g) < goal) return 'House ' + goal + ' neighbors (' + lotHoused(g) + '/' + goal + ')'
    if (lotFrozen(g)) return 'Boats sail at thaw'
    if (g.hunger || g.cold) return 'Meet urgent needs first'
  }
  if (isConvoy(action)) {
    if (!lotHasWaterPower(g)) return 'Build a water mill on Mill chute first'
    if (!lotBridgeBuilt(g)) return 'Build Portage bridge first'
    if (lotHoused(g) < 10) return 'House 10 neighbors (' + lotHoused(g) + '/10)'
    if (lotFrozen(g)) return 'Convoy launches at thaw'
    if (g.hunger || g.cold) return 'Meet urgent needs first'
  }
  if (action === 'saw' && p.building === 'waterMill') {
    if (lotFrozen(g)) return 'Rapids frozen until spring'
    if (wheelClosing(g, p.building)) return 'Too late to saw before freeze'
  }
  if (action === 'invite' || action === 'inviteBread') {
    if (g.population >= 12) return 'Twelve neighbors settled'
    if (lotFrozen(g)) return 'River frozen until spring'
    if (lotBeds(g) < g.population + 2) return 'Need ' + (g.population + 2) + ' beds first'
    if (g.hunger || g.cold) return 'Meet urgent needs first'
  }
  if (action === 'charter') {
    if (g.population < 10) return 'Settle 10 neighbors (' + g.population + '/10)'
    if (lotBeds(g) < 10) return 'House 10 neighbors (' + lotBeds(g) + '/10 beds)'
    if (lotPillarsDone(g) < 2) return 'Complete 2 of 3 Charter pillars (' + lotPillarsDone(g) + '/2)'
    if (g.hunger || g.cold) return 'Meet urgent needs first'
  }
  if (action === 'cut') {
    if (lotFrozen(g)) return 'Snowbound until spring'
    if (!p.stock) return 'Regrowing · ' + Math.max(0, p.next - g.time) + 's'
  }
  if (action === 'clear' && lotFrozen(g)) return 'Clear after thaw'
  if (action === 'fish') {
    if (lotFrozen(g)) return 'Shore frozen'
    if (280 - lotDay(g) < lotWalk(g, at) + 10) return 'Too late to fish before freeze'
    if (!g.catchLeft) return 'Shoals return next season'
  }
  if (action === 'ice' && lotYearLength - lotDay(g) < 2 * lotWalk(g, at) + 14) return 'Thaw approaching'
  if (action === 'field' && lotSeason(g) > 1) return 'Plant in spring or summer'
  const limit = lotBuildLimit(g, action)
  if (limit) return limit
  if (isTrade(action) || isIslandReturn(action)) {
    const walk = at === hearthLot ? 2 : lotWalk(g, at)
    if (lotFrozen(g)) return 'River frozen until spring'
    if (280 - lotDay(g) < walk + 14) return 'Too late to load before freeze'
    if (g.hunger || g.cold) return 'Meet urgent needs first'
  }
  if (action !== 'invite' && action !== 'inviteBread' && action !== 'charter' && !isRelief(action) && !isConvoy(action) && lotAvailable(g) === 0) {
    return 'Everyone is working'
  }
  const cost = lotPrice(action, g, at)
  for (const [k, n] of Object.entries(cost)) {
    const missing = n - g.stock[k as LotResource]
    if (missing > 0) return 'Need ' + lotQty(missing, 'more ' + k)
  }
  if ((isRelief(action) || isConvoy(action) || action === 'islandFood') && g.stock.food - (cost.food ?? 0) < g.population) {
    return 'Keep ' + g.population + ' food for neighbors'
  }
  if (s.terrain === 'woods' && p.cleared && action === 'yard') return 'Woods already cleared'
  return null
}

function change(g: LotGame, goods: LotGoods, sign = 1) {
  for (const [k, n] of Object.entries(goods)) {
    g.stock[k as LotResource] += sign * n
  }
}

function note(g: LotGame, text: string) {
  g.log.unshift(text)
  g.log.length = Math.min(8, g.log.length)
}

function startJob(
  g: LotGame,
  at: number,
  kind: LotJob['kind'],
  what: string,
  cue: LotCue,
  work: number,
  cost: LotGoods,
  gain: LotGoods,
  plan?: LotBuilding
) {
  const id = lotNames.findIndex((_, i) => i < g.population && !g.jobs.some(j => j.id === i))
  if (id < 0) throw Error('No free worker')
  change(g, cost, -1)
  const hub = lotNearestHub(g, at)
  const walk = at === hearthLot ? 2 : lotWalk(g, at)
  const job: LotJob = { id, at, hub, what, kind, cue, cost, gain, plan, walk, work, age: 0 }
  g.jobs.push(job)
  return job
}

export function lotApply(g: LotGame, o: LotOrder): boolean {
  const { at, action } = o
  if (lotIssue(g, o)) return false
  const p = g.plots[at]

  if (action === 'pause') {
    p.rest = !p.rest
    note(g, lotPlans[p.building!].name + (p.rest ? ' · paused' : ' · resumed'))
  } else if (action === 'autoSaw' || action === 'stopSaw') {
    p.autoSaw = action === 'autoSaw'
    const cap = p.building === 'waterMill' ? 16 : lotSawTarget
    const label = p.building === 'waterMill' ? 'Water sawmill' : 'Sawmill'
    note(g, p.autoSaw ? label + ' · Auto-saw on (keeping ' + cap + ' planks, protecting winter fuel)' : label + ' · manual batches only')
  } else if (action === 'hold' || action === 'release') {
    p.hold = action === 'hold'
    // Changing a reserve or recipe should not restart a paused workplace.
    if (!g.rapidsRules) p.rest = false
    const label = p.building === 'gristMill' ? 'Gristmill' : 'Clay oven'
    note(g, label + (p.hold ? ' · holding 4 grain' : p.rest ? ' · grain hold lifted' : ' · processing all grain'))
  } else if (action === 'brace' || action === 'conserve') {
    p.brace = action === 'brace'
    if (!g.rapidsRules) p.rest = false
    note(g, p.brace ? 'Quarry · shoring with 4 planks for 6 stone' : 'Quarry · conserving planks (3 stone/run)')
  } else if (action === 'cancel') {
    const j = lotBusy(g, at)!
    change(g, j.cost, 1)
    if (cancelStopsSaw(g, at)) p.autoSaw = false
    if (j.what === 'Cutting') p.stock += j.gain.logs!
    // Only the quota that supplied this catch may receive the refund.
    if (j.what === 'Fishing' && !lotFrozen(g) && j.age <= lotDay(g) % 100) g.catchLeft += j.gain.food!
    g.jobs.splice(g.jobs.indexOf(j), 1)
  } else if (action === 'remove') {
    const b = p.building!
    change(g, lotSalvage(b, g, at), 1)
    delete p.building
    delete p.autoSaw
    delete p.hold
    delete p.brace
    p.rest = false
    p.ripe = 0
    if (lotSitesFor(g)[at].terrain === 'woods' && !p.cleared && !p.stock) p.next = g.time + 90
    note(g, 'Dismantled ' + lotBuildingName(g, at, b).toLowerCase())
  } else if (action === 'invite' || action === 'inviteBread') {
    const pair = lotNames.slice(g.population, g.population + 2).join(' & ')
    change(g, lotPrice(action, g, at), -1)
    g.population += 2
    note(g, pair + ' settled on the coast (' + g.population + ' neighbors)')
  } else if (action === 'cut') {
    const logs = Math.min(p.stock, 4)
    p.stock -= logs
    startJob(g, at, 'manual', 'Cutting', 'wood', 10, {}, { logs })
  } else if (action === 'clear') {
    startJob(g, at, 'manual', 'Clearing', 'wood', 18, {}, { logs: 4 })
  } else if (action === 'driftwood') {
    startJob(g, at, 'manual', 'Gathering driftwood', 'wood', 22, {}, { logs: 2 })
  } else if (action === 'fish') {
    const food = Math.min(4, g.catchLeft)
    g.catchLeft -= food
    startJob(g, at, 'manual', 'Fishing', 'paddle', 10, {}, { food })
  } else if (action === 'ice') {
    startJob(g, at, 'manual', 'Ice fishing', 'paddle', 14, {}, { food: 3 })
  } else if (action === 'saw') {
    const water = p.building === 'waterMill'
    startJob(g, at, 'manual', water ? 'Water sawing' : 'Sawing', 'saw', water ? wheelWork.waterMill : 14, { logs: 2 }, { planks: water ? 6 : 4 })
  } else if (isIslandReturn(action)) {
    const gain = islandReturnGain(action)
    startJob(g, at, 'trade', 'Loading island boat', 'paddle', 14, lotPrice(action, g, at), gain)
    note(g, 'Loading Île aux Pommiers boat at ' + lotSitesFor(g)[at].name)
  } else if (isTrade(action)) {
    const gain = lotTradeReturn(action)
    startJob(g, at, 'trade', 'Loading river barge', 'paddle', 14, lotPrice(action, g, at), gain)
    note(g, 'Loading trade barge at ' + lotSitesFor(g)[at].name)
  } else if (action === 'charter' || isRelief(action) || isConvoy(action)) {
    const cargo = lotPrice(action, g, at)
    change(g, cargo, -1)
    if (isRelief(action)) {
      g.boats!.push({ action, time: g.time, cargo })
      note(g, (action === 'sendProvisions' ? 'Provisions' : 'Building supplies') + ' sent to Île aux Pommiers')
      if (g.boats!.length === 1) return true
    } else if (isConvoy(action)) {
      g.convoy = { action, time: g.time, cargo, mill: lotWaterMillType(g) ?? undefined }
      note(g, (action === 'sendTimberRaft' ? 'Timber & stone raft' : 'Flour & provision canoes') + " launched for Saint-Roch-d'en-Haut")
    }
    g.celebrated = g.time || 1
    const doneKeys = g.boats || isRapids(g) ? [] : lotPillars(g).filter(pl => pl.done).map(pl => pl.key)
    g.arrival = {
      year: lotYear(g),
      season: lotSeasons[lotSeason(g)],
      population: g.population,
      pillars: doneKeys,
      hallAt: at,
      woodsKept: lotSitesFor(g).filter((_, i) => isStandingWood(g, i)).length,
      granaries: lotBuiltCount(g, 'granary'),
      trades: g.tradesDone,
      breadBaked: g.totalBread,
      warmWinters: g.warmWinters,
      stores: { ...g.stock },
    }
    if (!g.boats && !isRapids(g)) note(g, 'La Fête des Côtes · Parish chartered!')
  } else {
    const b = action as LotBuilding
    startJob(g, at, 'build', 'Building ' + lotBuildingName(g, at, b).toLowerCase(), 'hammer', b === 'bridge' ? 16 : buildWork, lotPrice(b, g, at), {}, b)
  }
  return true
}

function finishJob(g: LotGame, j: LotJob) {
  const sites = lotSitesFor(g)
  const p = g.plots[j.at]
  change(g, j.gain, 1)
  if (j.plan) {
    p.building = j.plan
    p.next = g.time
    if (j.plan === 'field') p.ripe = g.time + 55
    if (j.plan === 'mill' || j.plan === 'waterMill') p.autoSaw = true // Standing Auto-saw ON by default when earned!
    if (j.plan === 'yard') p.stock = 0
    note(g, lotBuildingName(g, j.at, j.plan) + ' ready at ' + sites[j.at].name)
    return
  }
  if (j.kind === 'trade') {
    const got = Object.entries(j.gain).map(([k, n]) => '+' + lotQty(n, k)).join(' ')
    if (j.what === 'Loading island boat') {
      g.islandVisit = j.cost.planks ? 'islandPlanks' : 'islandFood'
      note(g, 'Île aux Pommiers boat landed (' + got + ')')
      return
    }
    g.tradesDone++
    note(g, 'River barge settled (' + got + ') · ' + g.tradesDone + ' shipments')
    return
  }
  if (j.what === 'Clearing') {
    p.cleared = true
    p.stock = 0
    note(g, sites[j.at].name + ' cleared for building (+4 logs)')
    return
  }
  if (j.what === 'Cutting' && !p.stock) p.next = g.time + 90
  if (j.what === 'Baking') g.totalBread += 6
  if (j.what === 'Grinding') g.totalBread += 8
  if (j.what === 'Harvesting') p.ripe = 0
  if (j.kind === 'auto') p.next = g.time + (j.what === 'Logging' ? 16 : autoRest)
  const first = Object.entries(j.gain)[0]
  if (first) note(g, first[1] + ' ' + first[0] + ' to ' + sites[j.hub].name.split(' ')[0] + ' · ' + lotNames[j.id])
}

function settleLots(g: LotGame) {
  const eat = Math.min(g.hunger, g.stock.food)
  const burn = Math.min(g.cold, g.stock.logs)
  g.stock.food -= eat
  g.hunger -= eat
  g.stock.logs -= burn
  g.cold -= burn
  if (eat || burn) note(g, g.hunger || g.cold ? 'Stores used for relief' : 'Everyone fed and warm again')
}

function recoverLots(g: LotGame) {
  const sites = lotSitesFor(g)
  for (const k of ['food', 'logs'] as const) {
    if (!(k === 'food' ? g.hunger : g.cold) || g.jobs.some(j => !!j.gain[k])) continue
    if (!lotAvailable(g)) return
    const target = k === 'food' ? 1 : sites.findIndex((_, i) => isStandingWood(g, i))
    startJob(
      g,
      target >= 0 ? target : hearthLot,
      'rescue',
      k === 'food' ? (lotFrozen(g) ? 'Ice fishing' : 'Foraging') : target >= 0 ? 'Gathering deadwood' : 'Gathering driftwood',
      k === 'food' ? 'paddle' : 'wood',
      15,
      {},
      k === 'food' ? { food: 3 } : { logs: 3 }
    )
  }
}

function automateLots(g: LotGame) {
  for (const [i, p] of g.plots.entries()) {
    if (!lotAvailable(g)) break
    if (!p.building || p.rest || lotBusy(g, i) || p.next > g.time) continue
    switch (p.building) {
      case 'yard':
        if (!lotFrozen(g) && g.stock.logs < 24) {
          startJob(g, i, 'auto', 'Logging', 'wood', 12, {}, { logs: lotYardYield(g, i) })
        }
        break
      case 'pier':
        if (!foodWorkWait(g, p)) {
          const food = Math.min(lotFishYield(g, i), g.catchLeft)
          g.catchLeft -= food
          startJob(g, i, 'auto', 'Fishing', 'paddle', pierWork, {}, { food })
        }
        break
      case 'field':
        if (!lotFrozen(g) && p.ripe && g.time >= p.ripe) {
          startJob(g, i, 'auto', 'Harvesting', 'soil', 8, {}, { grain: lotGrainYield(i, g) })
        }
        break
      case 'oven': {
        if (!foodWorkWait(g, p)) {
          startJob(g, i, 'auto', 'Baking', 'soil', lotNearWheat(g, i) ? 8 : 18, { grain: 2, logs: 1 }, { food: 6 })
        }
        break
      }
      case 'quarry':
        if (g.stock.stone < lotQuarryTarget) {
          const shore = !!p.brace && g.stock.planks >= 8
          startJob(g, i, 'auto', shore ? 'Shored quarrying' : 'Quarrying', 'chisel', 18, shore ? { planks: 4 } : {}, { stone: shore ? 6 : 3 })
        }
        break
      case 'mill':
        if (p.autoSaw && g.stock.planks < lotSawTarget && g.stock.logs >= lotSawReserve(g) + 2) {
          startJob(g, i, 'auto', 'Auto-sawing', 'saw', 14, { logs: 2 }, { planks: 4 })
        }
        break
      case 'waterMill':
        if (!wheelWait(g, p)) {
          startJob(g, i, 'auto', 'Water sawing', 'saw', wheelWork.waterMill, { logs: 2 }, { planks: 6 })
        }
        break
      case 'gristMill':
        if (!wheelWait(g, p)) {
          startJob(g, i, 'auto', 'Grinding', 'soil', wheelWork.gristMill, { grain: 2 }, { food: 8 })
        }
        break
    }
  }
}

export function lotTick(g: LotGame) {
  g.time++
  const d = lotDay(g)
  for (const j of [...g.jobs]) {
    j.age++
    if (j.age >= 2 * j.walk + j.work) {
      g.jobs.splice(g.jobs.indexOf(j), 1)
      finishJob(g, j)
    }
  }
  // Seasonal fish shoal refresh.
  if (d === 0 || d === 100 || d === 200) {
    g.catchLeft = lotCatchQuota(g)
  }
  if (d === 280) {
    g.parishNights = 0
    g.catchLeft = 0
    for (const j of [...g.jobs]) {
      if (['Fishing', 'Harvesting', 'Loading river barge', 'Loading island boat'].includes(j.what) && j.age < j.walk + j.work) {
        if (j.kind === 'trade') change(g, j.cost, 1)
        g.jobs.splice(g.jobs.indexOf(j), 1)
      }
    }
    note(g, 'The river has frozen · four winter nights ahead')
  }
  const sites = lotSitesFor(g)
  for (const [i, p] of g.plots.entries()) {
    if (!p.building && !p.cleared && sites[i].terrain === 'woods' && !p.stock && !lotBusy(g, i) && g.time >= p.next && !lotFrozen(g)) {
      p.stock = 8
    }
    if (p.building === 'field' && d === 1 && g.winters > 0 && !lotBusy(g, i)) {
      p.ripe = g.time + 65
    }
  }
  // Ordinary meals every 40s during open-water seasons.
  if (d > 0 && d < 280 && d % 40 === 0) {
    g.hunger += Math.floor(g.population / 2)
  }
  // Four winter nights at d = 310, 340, 370, 0 (400).
  if (g.time >= 310 && (d === 0 || d === 310 || d === 340 || d === 370)) {
    g.hunger += g.population
    g.cold += lotNightFuel(g)
    settleLots(g)
    if (g.hunger || g.cold) {
      g.hard++
      note(g, 'Hard winter night · neighbors gathering relief')
    } else {
      if (lotHoused(g) >= 10) g.parishNights++
      note(g, 'Everyone slept warm and fed')
    }
  }
  if (d === 0) {
    g.winters++
    if (g.hard === 0) g.warmWinters++
    if (g.hard === 0 && g.parishNights === 4) g.parishWarmWinters++
    g.parishNights = 0
    g.lastHard = g.hard
    g.hard = 0
    for (const j of g.jobs) if (j.kind === 'rescue' && j.what === 'Ice fishing') j.what = 'Foraging'
    settleLots(g)
    note(g, g.lastHard ? 'Spring thaw · ' + lotQty(g.lastHard, 'hard nights') : 'Spring thaw · four warm nights!')
    return
  }
  settleLots(g)
  recoverLots(g)
  automateLots(g)
}

export function lotAdvance(g: LotGame, seconds: number) {
  if (!Number.isSafeInteger(seconds) || seconds < 0 || seconds > 86400) throw Error('Invalid duration')
  for (let i = 0; i < seconds; i++) lotTick(g)
}

export type LotEntry = LotOrder & { time: number }
export type LotTrace = { version: 1; base: LotGame; orders: LotEntry[] }

export function lotReplay(t: LotTrace, end: number) {
  if (t.version !== 1) throw Error('Different rules version')
  const g = structuredClone(t.base)
  for (const e of t.orders) {
    if (e.time > end) break
    lotAdvance(g, e.time - g.time)
    if (!lotApply(g, e)) throw Error('Invalid lots order at ' + e.time)
  }
  lotAdvance(g, end - g.time)
  return g
}

// Truthful copy-tick forecast through the next winter (or through thaw if already frozen).
// Counts ONLY future hard nights from g.time to thaw, keeping past hard nights separate!
export function lotWinterForecast(g: LotGame) {
  const copy = structuredClone(g)
  const priorHard = lotFrozen(g) ? copy.hard : 0
  const end = g.time + (lotYearLength - lotDay(g))
  let firstShortage: number | undefined
  let firstDeficit: { food: number; logs: number } | undefined
  while (copy.time < end) {
    lotTick(copy)
    if (firstShortage === undefined && (copy.hunger || copy.cold)) {
      firstShortage = copy.time - g.time
      // Relief can clear a shortfall before thaw. Capture it at the meal
      // or night it happens, rather than inferring it from the final stores.
      firstDeficit = { food: copy.hunger, logs: copy.cold }
    }
  }
  const totalWinterHard = copy.lastHard
  const hardNights = Math.max(0, totalWinterHard - priorHard)
  const canSleep =
    lotFrozen(g) &&
    !g.hunger &&
    !g.cold &&
    hardNights === 0 &&
    !g.jobs.some(j => j.kind !== 'auto')
  return {
    stock: copy.stock,
    hardNights,
    pastHardNights: priorHard,
    totalWinterHard,
    firstShortage,
    firstDeficit,
    canSleep,
    nights: lotNeeds(g).nights,
  }
}
