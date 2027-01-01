// Track C — La Seigneurie: one persistent St. Lawrence village, 4 offered craft
// households (choose 2), contested wooded waterfront, and an active winter ice road.

export type SeigResource = 'food' | 'logs' | 'grain' | 'planks' | 'stone'
export type SeigStock = Record<SeigResource, number>
export type SeigCost = Partial<SeigStock>

export type FamilyId = 'carpenters' | 'millers' | 'bakers' | 'voyageurs'
export type SeigBuilding = 'yard' | 'pier' | 'field' | 'sawmill' | 'oven' | 'crossing'
export type SeigTerrain = 'hearth' | 'land' | 'woods' | 'stream' | 'shore' | 'crossing' | 'farStone' | 'farWoods'

export type SeigSite = {
  id: number
  name: string
  x: number
  z: number
  terrain: SeigTerrain
  waterfront?: boolean
  fertile?: boolean
  shoal?: boolean
}

export type FamilyMeta = {
  id: FamilyId
  title: string
  names: [string, string]
  icon: string
  wishKind: 'woods' | 'stream' | 'loam' | 'waterfront'
  wishLabel: string
  baselineText: string
  bonusText: string
  previewDelta: string
}

export const seigTitle = 'La Seigneurie'
export const seigYearLength = 400
export const seigFreezeDay = 240
export const seigSeasons = ['Spring', 'Summer', 'Autumn', 'Winter'] as const
export const hearthSite = 0
export const pinePointSite = 1
export const millFlatSite = 2
export const southLoamSite = 3
export const sunTerraceSite = 4
export const westPineSite = 7
export const eastWoodsSite = 8
export const streamChuteSite = 9
export const eastCoveSite = 10
export const crossingSite = 11
export const farStoneSite = 12
export const farWoodsSite = 13

export const familyOrder: readonly FamilyId[] = ['carpenters', 'millers', 'bakers', 'voyageurs']

export const familiesMeta: Record<FamilyId, FamilyMeta> = {
  carpenters: {
    id: 'carpenters',
    title: 'Carpenters',
    names: ['Benoît', 'Luce'],
    icon: '🪓',
    wishKind: 'woods',
    wishLabel: 'Beside woods',
    baselineText: 'Auto-saw 2 logs → 5 planks · −1 log on builds',
    bonusText: 'Beside woods: 4 → 6 logs on cuts & yards',
    previewDelta: 'Woods · 4 → 6 logs',
  },
  millers: {
    id: 'millers',
    title: 'Millers',
    names: ['Étienne', 'Anne'],
    icon: '⚙',
    wishKind: 'stream',
    wishLabel: 'Beside stream',
    baselineText: 'Switchable planks (4) or flour (6 food)',
    bonusText: 'Beside stream: waterwheel 6 planks or 8 food (0 fuel)',
    previewDelta: 'Stream · 6 planks / 8 food',
  },
  bakers: {
    id: 'bakers',
    title: 'Bakers',
    names: ['Jacques', 'Claire'],
    icon: '🍞',
    wishKind: 'loam',
    wishLabel: 'By wheat loam',
    baselineText: 'Auto-bake 2 grain + 1 log → 6 food',
    bonusText: 'By loam: 0-log baking (8 food) & −1 winter log/night',
    previewDelta: 'Loam · 0-log 8 food & −1 heat',
  },
  voyageurs: {
    id: 'voyageurs',
    title: 'Voyageurs',
    names: ['Luc', 'Margot'],
    icon: '🛷',
    wishKind: 'waterfront',
    wishLabel: 'Waterfront',
    baselineText: 'Heavy ice sleds (+6 stone / +8 logs)',
    bonusText: 'Waterfront: swift 18s sleds & Auto-sled toggle',
    previewDelta: 'Shore · 18s & Auto-sled',
  },
}

export const seigPlans: Record<
  SeigBuilding,
  { name: string; cost: SeigCost; work: number; info: string }
> = {
  yard: { name: 'Wood yard', cost: { logs: 5 }, work: 10, info: 'Auto-cuts standing woods in warm seasons' },
  pier: { name: 'Fishing pier', cost: { logs: 5 }, work: 10, info: 'Auto-catches river fish · ice-fish in winter' },
  field: { name: 'Wheat field', cost: { logs: 3 }, work: 10, info: 'Grows 12 grain on rich loam (8 elsewhere)' },
  sawmill: { name: 'Sawmill', cost: { logs: 6 }, work: 12, info: 'Auto-saws 2 logs → 4 planks' },
  oven: { name: 'Clay oven', cost: { logs: 4 }, work: 10, info: 'Auto-bakes 2 grain + 1 log → 6 food' },
  crossing: { name: 'Stone crossing', cost: { stone: 8, planks: 4 }, work: 16, info: 'Permanent river crossing to both far banks' },
}

export const seigSites: readonly SeigSite[] = [
  { id: 0, name: 'Founding hearth', x: 0.0, z: -3.4, terrain: 'hearth' },
  { id: 1, name: 'Pine Point', x: -4.4, z: -1.5, terrain: 'land', waterfront: true },
  { id: 2, name: 'Mill Flat', x: 4.6, z: -2.5, terrain: 'land' },
  { id: 3, name: 'South Loam', x: -2.0, z: -6.2, terrain: 'land', fertile: true },
  { id: 4, name: 'Sun Terrace', x: 1.8, z: -6.0, terrain: 'land' },
  { id: 5, name: 'Cedar Knoll', x: -6.2, z: -5.0, terrain: 'land' },
  { id: 6, name: 'Ridge Clearing', x: 6.0, z: -5.6, terrain: 'land' },
  { id: 7, name: 'West Pine', x: -7.0, z: -2.4, terrain: 'woods' },
  { id: 8, name: 'East Woods', x: 8.8, z: -4.8, terrain: 'woods' },
  { id: 9, name: 'Stream Chute', x: 7.2, z: -1.4, terrain: 'stream' },
  { id: 10, name: 'East Cove', x: 3.8, z: -1.1, terrain: 'shore', waterfront: true, shoal: true },
  { id: 11, name: 'Crossing Footings', x: 0.0, z: -0.9, terrain: 'crossing' },
  { id: 12, name: 'Far Slate Bluff', x: -3.6, z: 6.0, terrain: 'farStone' },
  { id: 13, name: 'Far Cedar Stand', x: 3.8, z: 6.0, terrain: 'farWoods' },
]

export type SeigPlot = {
  building?: SeigBuilding
  family?: FamilyId
  cleared?: boolean
  stock: number
  next: number
  ripe: number
  rest: boolean
  mode?: 'planks' | 'flour' // Millers' switchable craft mode
}

export type SeigJob = {
  id: number // worker index 0..5
  at: number
  kind: 'gather' | 'build' | 'craft' | 'sled' | 'move' | 'rescue'
  what: string
  cue: 'wood' | 'paddle' | 'hammer' | 'saw' | 'chisel' | 'soil' | 'sled' | 'millstone'
  walk: number
  work: number
  age: number
  cost: SeigCost
  gain: SeigCost
  plan?: SeigBuilding
  family?: FamilyId
  fromSite?: number
  clearWood?: boolean
  sled?: boolean
}

export type SeigAction =
  | 'cut'
  | 'clear'
  | 'fish'
  | 'ice'
  | 'driftwood'
  | 'saw'
  | 'bake'
  | 'grind'
  | 'sledStone'
  | 'sledLogs'
  | 'autoSledStone'
  | 'autoSledLogs'
  | 'autoSledOff'
  | 'modePlanks'
  | 'modeFlour'
  | 'pause'
  | 'remove'
  | 'cancel'
  | 'inviteCarpenters'
  | 'inviteMillers'
  | 'inviteBakers'
  | 'inviteVoyageurs'
  | 'moveCarpenters'
  | 'moveMillers'
  | 'moveBakers'
  | 'moveVoyageurs'
  | SeigBuilding

export type SeigOrder = { at: number; action: SeigAction; time?: number }
export type SeigTrace = { version: 1; base: SeigGame; orders: SeigOrder[] }

export type SeigArrival = {
  year: number
  time: number
  families: FamilyId[]
  bonuses: FamilyId[]
  sledTrips: number
  stoneTrips: number
  woodTrips: number
  moves: number
  hardNights: number
  stores: SeigStock
}

export type SeigGame = {
  seigneury: true
  time: number
  stock: SeigStock
  catchLeft: number
  families: FamilyId[]
  plots: SeigPlot[]
  jobs: SeigJob[]
  autoSled: 'stone' | 'logs' | null
  sledTrips: number
  stoneTrips: number
  woodTrips: number
  moves: number
  hunger: number
  cold: number
  hardNights: number
  lastHard: number
  winters: number
  celebrated: number
  arrival?: SeigArrival
  log: string[]
}

export const seigDist = (a: { x: number; z: number }, b: { x: number; z: number }) =>
  Math.hypot(a.x - b.x, a.z - b.z)

export const seigDay = (g: SeigGame) => g.time % seigYearLength
export const seigYear = (g: SeigGame) => Math.floor(g.time / seigYearLength) + 1
export const seigSeason = (g: SeigGame) => {
  const d = seigDay(g)
  return d < 80 ? 0 : d < 160 ? 1 : d < 240 ? 2 : 3
}
export const seigFrozen = (g: SeigGame) => seigDay(g) >= seigFreezeDay
export const seigPopulation = (g: SeigGame) => 2 + g.families.length * 2

export function seigWorkerNames(g: SeigGame): string[] {
  const list = ['Jean', 'Marie']
  for (const id of g.families) list.push(...familiesMeta[id].names)
  return list
}

export function seigWorkerRole(g: SeigGame, workerId: number): string {
  if (workerId < 2) return 'Founders'
  const fam = g.families[Math.floor((workerId - 2) / 2)]
  return fam ? familiesMeta[fam].title : 'Settler'
}

export function seigFamilySite(g: SeigGame, id: FamilyId): number {
  return g.plots.findIndex(p => p.family === id)
}

export function seigHasStandingWood(g: SeigGame, i: number): boolean {
  return seigSites[i].terrain === 'woods' && !g.plots[i].cleared
}

// Find the qualifying landmark/feature site (if any) that grants a family's site bonus at lot `at`.
export function seigWishSource(g: SeigGame, id: FamilyId, at: number): number {
  const s = seigSites[at]
  if (id === 'carpenters') {
    let best = -1
    let bestD = Infinity
    for (const w of [westPineSite, eastWoodsSite]) {
      if (!seigHasStandingWood(g, w)) continue
      const d = seigDist(s, seigSites[w])
      if (d <= 4.2 && d < bestD) {
        best = w
        bestD = d
      }
    }
    return best
  }
  if (id === 'millers') {
    return seigDist(s, seigSites[streamChuteSite]) <= 4.2 ? streamChuteSite : -1
  }
  if (id === 'bakers') {
    return at === southLoamSite || seigDist(s, seigSites[southLoamSite]) <= 4.2 ? southLoamSite : -1
  }
  if (id === 'voyageurs') {
    return s.waterfront ? at : -1
  }
  return -1
}

export function seigHasBonus(g: SeigGame, id: FamilyId): boolean {
  const at = seigFamilySite(g, id)
  return at >= 0 && seigWishSource(g, id, at) >= 0
}

export function seigCrossingBuilt(g: SeigGame): boolean {
  return g.plots[crossingSite].building === 'crossing'
}

export function seigCanCrossIce(g: SeigGame): boolean {
  return seigFrozen(g) || seigCrossingBuilt(g)
}

export function seigWalk(i: number): number {
  if (i === hearthSite) return 0
  if (i === farStoneSite || i === farWoodsSite) return 10
  return Math.max(3, Math.round(seigDist(seigSites[i], seigSites[hearthSite]) * 0.95))
}

export function seigSledInfo(g: SeigGame, target: number) {
  const hasVoy = g.families.includes('voyageurs')
  const swift = seigHasBonus(g, 'voyageurs')
  const walk = swift ? 6 : 10
  const work = 6
  const duration = walk * 2 + work // 18s with waterfront Voyageurs, 26s baseline/Founders
  const stoneGain = hasVoy ? 6 : 4
  const logsGain = hasVoy ? 8 : 6
  const d = seigDay(g)
  const frozen = seigFrozen(g)
  const crossing = seigCrossingBuilt(g)
  const untilThaw = frozen ? seigYearLength - d : 0
  const untilNight = frozen ? 40 - ((d - seigFreezeDay) % 40) : seigFreezeDay - d
  const returnsAt = d + duration
  // On frozen ice without a permanent crossing, a sled must return safely before day 398!
  const fitsBeforeThaw = crossing || (frozen && returnsAt <= seigYearLength - 2)
  const beforeNextNight = !frozen || duration <= untilNight
  return {
    target,
    duration,
    walk,
    work,
    stoneGain,
    logsGain,
    swift,
    hasVoy,
    untilThaw,
    untilNight,
    returnsAt,
    fitsBeforeThaw,
    beforeNextNight,
  }
}

export function seigBusy(g: SeigGame, at: number) {
  return g.jobs.find(j => j.at === at)
}

export function seigAvailable(g: SeigGame): number {
  return Math.max(0, seigPopulation(g) - g.jobs.length)
}

function nextFreeWorker(g: SeigGame): number {
  const pop = seigPopulation(g)
  for (let i = 0; i < pop; i++) {
    if (!g.jobs.some(j => j.id === i)) return i
  }
  return -1
}

export function seigIsCottageSheltered(g: SeigGame, at: number): boolean {
  const s = seigSites[at]
  for (const w of [westPineSite, eastWoodsSite]) {
    if (seigHasStandingWood(g, w) && seigDist(s, seigSites[w]) <= 4.2) return true
  }
  return false
}

export function seigNightFuel(g: SeigGame): number {
  let fuel = 2 // Founding hearth
  for (let i = 0; i < seigSites.length; i++) {
    if (!g.plots[i].family) continue
    fuel += seigIsCottageSheltered(g, i) ? 1 : 2
  }
  if (seigHasBonus(g, 'bakers')) fuel = Math.max(2, fuel - 1)
  return fuel
}

export function seigNeeds(g: SeigGame) {
  const d = seigDay(g)
  const pop = seigPopulation(g)
  const fuel = seigNightFuel(g)
  const frozen = seigFrozen(g)
  const nights = frozen ? Math.max(1, Math.ceil((seigYearLength - d) / 40)) : 4
  const until = frozen ? 40 - ((d - seigFreezeDay) % 40) : seigFreezeDay - d
  const winterFood = nights * pop + g.hunger
  const winterLogs = nights * fuel + g.cold
  const preMeals = frozen ? 0 : Math.floor((seigFreezeDay - d - 1) / 40) * Math.floor(pop / 2)
  return { nights, fuel, until, winterFood, winterLogs, preMeals }
}

export function seigLogYield(g: SeigGame, yard = false): number {
  const base = yard ? 3 : 4
  return base + (seigHasBonus(g, 'carpenters') ? 2 : 0)
}

export function seigFishYield(g: SeigGame, pier = false): number {
  const base = pier ? 4 : 3
  return base + (g.families.includes('voyageurs') ? 1 : 0)
}

export function seigClearImpact(g: SeigGame, woodSite: number) {
  const affected: string[] = []
  let fuelDelta = 0
  const carpAt = seigFamilySite(g, 'carpenters')
  if (carpAt >= 0 && seigWishSource(g, 'carpenters', carpAt) === woodSite) {
    // Check if another standing wood still covers Carpenters
    const other = [westPineSite, eastWoodsSite].find(
      w => w !== woodSite && seigHasStandingWood(g, w) && seigDist(seigSites[carpAt], seigSites[w]) <= 4.2
    )
    if (!other) affected.push('Benoît & Luce lose +2 logs bonus')
  }
  for (let i = 0; i < seigSites.length; i++) {
    const fam = g.plots[i].family
    if (!fam) continue
    if (seigDist(seigSites[i], seigSites[woodSite]) <= 4.2) {
      const other = [westPineSite, eastWoodsSite].find(
        w => w !== woodSite && seigHasStandingWood(g, w) && seigDist(seigSites[i], seigSites[w]) <= 4.2
      )
      if (!other) {
        fuelDelta++
        affected.push(familiesMeta[fam].title + ' lose windbreak (+1 log/night)')
      }
    }
  }
  return { affected, fuelDelta }
}

export function inviteActionFor(id: FamilyId): SeigAction {
  return id === 'carpenters'
    ? 'inviteCarpenters'
    : id === 'millers'
      ? 'inviteMillers'
      : id === 'bakers'
        ? 'inviteBakers'
        : 'inviteVoyageurs'
}

export function moveActionFor(id: FamilyId): SeigAction {
  return id === 'carpenters'
    ? 'moveCarpenters'
    : id === 'millers'
      ? 'moveMillers'
      : id === 'bakers'
        ? 'moveBakers'
        : 'moveVoyageurs'
}

export function familyFromAction(a: SeigAction): { id: FamilyId; mode: 'invite' | 'move' } | null {
  if (a === 'inviteCarpenters') return { id: 'carpenters', mode: 'invite' }
  if (a === 'inviteMillers') return { id: 'millers', mode: 'invite' }
  if (a === 'inviteBakers') return { id: 'bakers', mode: 'invite' }
  if (a === 'inviteVoyageurs') return { id: 'voyageurs', mode: 'invite' }
  if (a === 'moveCarpenters') return { id: 'carpenters', mode: 'move' }
  if (a === 'moveMillers') return { id: 'millers', mode: 'move' }
  if (a === 'moveBakers') return { id: 'bakers', mode: 'move' }
  if (a === 'moveVoyageurs') return { id: 'voyageurs', mode: 'move' }
  return null
}

export function seigPrice(g: SeigGame, a: SeigAction): SeigCost {
  const fam = familyFromAction(a)
  if (fam) {
    if (fam.mode === 'move') return { logs: 3 }
    const count = g.families.length
    return count === 0 ? { logs: 4, food: 4 } : { logs: 6, food: 6 }
  }
  if (a in seigPlans) {
    const base = { ...seigPlans[a as SeigBuilding].cost }
    if (base.logs && g.families.includes('carpenters') && a !== 'crossing') {
      base.logs = Math.max(2, base.logs - 1)
    }
    return base
  }
  if (a === 'saw') return { logs: 2 }
  if (a === 'bake') return seigHasBonus(g, 'bakers') ? { grain: 2 } : { grain: 2, logs: 1 }
  if (a === 'grind') return { grain: 2 }
  return {}
}

export function seigCanAfford(stock: SeigStock, cost: SeigCost): boolean {
  return (Object.entries(cost) as [SeigResource, number][]).every(([k, v]) => stock[k] >= v)
}

export function seigQty(n: number, kind: string): string {
  if (kind === 'food' || kind === 'grain' || kind === 'stone') return n + ' ' + kind
  const singular = kind.endsWith('s') ? kind.slice(0, -1) : kind
  return n + ' ' + (n === 1 ? singular : kind)
}

export function seigGoodsText(cost: SeigCost): string {
  return (Object.entries(cost) as [SeigResource, number][])
    .filter(([, n]) => n > 0)
    .map(([k, n]) => seigQty(n, k))
    .join(' + ')
}

export function seigLotBuildable(g: SeigGame, i: number): boolean {
  const s = seigSites[i]
  const p = g.plots[i]
  if (p.building || p.family) return false
  return s.terrain === 'land' || s.terrain === 'shore' || (s.terrain === 'woods' && !!p.cleared)
}

export function seigIssue(g: SeigGame, o: SeigOrder): string | null {
  const { at, action } = o
  if (at < 0 || at >= seigSites.length) return 'Unknown site'
  const s = seigSites[at]
  const p = g.plots[at]
  const j = seigBusy(g, at)

  if (action === 'cancel') {
    if (!j || j.kind === 'rescue') return 'Nothing to cancel'
    return null
  }
  if (action === 'pause') {
    if (!p.building && !p.family) return 'Nothing running here'
    return null
  }
  if (action === 'modePlanks' || action === 'modeFlour') {
    if (p.family !== 'millers') return 'Only the Millers switch modes'
    return null
  }
  if (action === 'autoSledStone' || action === 'autoSledLogs' || action === 'autoSledOff') {
    if (!seigHasBonus(g, 'voyageurs')) return 'Needs Voyageurs on waterfront'
    return null
  }
  if (action === 'remove') {
    if (!p.building || p.building === 'crossing') return 'Cannot dismantle'
    if (j) return 'Busy right now'
    return null
  }

  const fam = familyFromAction(action)
  if (fam) {
    if (j) return 'Site is busy'
    if (!seigLotBuildable(g, at)) return 'Choose an open lot'
    if (fam.mode === 'invite') {
      if (g.families.includes(fam.id)) return 'Already settled'
      if (g.families.length >= 2) return 'Two families already settled'
      if (g.jobs.some(job => job.family === fam.id)) return 'Already building cottage'
    } else {
      const current = seigFamilySite(g, fam.id)
      if (current < 0) return 'Not settled yet'
      if (current === at) return 'Already living here'
      if (seigBusy(g, current)) return 'Current cottage is busy'
      if (g.jobs.some(job => job.kind === 'move' && job.family === fam.id)) return 'Already moving'
    }
    if (seigAvailable(g) < 1) return 'Everyone is working'
    const cost = seigPrice(g, action)
    if (!seigCanAfford(g.stock, cost)) return 'Need ' + seigGoodsText(cost)
    return null
  }

  if (j) return 'Site is busy'

  if (action === 'driftwood') {
    if (at !== hearthSite) return 'Gather at Founding hearth'
    if (seigAvailable(g) < 1) return 'Everyone is working'
    return null
  }
  if (action === 'cut' || action === 'clear') {
    if (s.terrain !== 'woods' || p.cleared) return 'No standing woods'
    if (seigFrozen(g)) return 'Snowbound until thaw'
    if (action === 'cut' && p.stock < 2) return 'Regrowing'
    if (seigAvailable(g) < 1) return 'Everyone is working'
    return null
  }
  if (action === 'fish') {
    if (!s.waterfront) return 'Waterfront only'
    if (seigFrozen(g)) return 'River frozen · ice-fish instead'
    if (g.catchLeft < 1) return 'Shoal spent until next season'
    if (seigAvailable(g) < 1) return 'Everyone is working'
    return null
  }
  if (action === 'ice') {
    if (!s.waterfront) return 'Waterfront only'
    if (!seigFrozen(g)) return 'Ice fishing is in winter'
    if (seigAvailable(g) < 1) return 'Everyone is working'
    return null
  }
  if (action === 'sledStone' || action === 'sledLogs') {
    const expected = action === 'sledStone' ? farStoneSite : farWoodsSite
    if (at !== expected) return 'Wrong far-bank site'
    if (!seigCanCrossIce(g)) return 'Wait for winter freeze or stone crossing'
    const info = seigSledInfo(g, at)
    if (!info.fitsBeforeThaw) return 'Ice thaws before return'
    if (seigAvailable(g) < 1) return 'Everyone is working'
    return null
  }
  if (action === 'saw') {
    if (p.building !== 'sawmill' && p.family !== 'carpenters' && p.family !== 'millers') return 'No sawmill here'
    if (seigAvailable(g) < 1) return 'Everyone is working'
    const cost = seigPrice(g, action)
    if (!seigCanAfford(g.stock, cost)) return 'Need ' + seigGoodsText(cost)
    return null
  }
  if (action === 'bake') {
    if (p.building !== 'oven' && p.family !== 'bakers') return 'No oven here'
    if (seigAvailable(g) < 1) return 'Everyone is working'
    const cost = seigPrice(g, action)
    if (!seigCanAfford(g.stock, cost)) return 'Need ' + seigGoodsText(cost)
    return null
  }
  if (action === 'grind') {
    if (p.family !== 'millers') return 'Only Millers grind grain'
    if (seigAvailable(g) < 1) return 'Everyone is working'
    const cost = seigPrice(g, action)
    if (!seigCanAfford(g.stock, cost)) return 'Need ' + seigGoodsText(cost)
    return null
  }

  if (action in seigPlans) {
    const b = action as SeigBuilding
    if (b === 'crossing') {
      if (at !== crossingSite) return 'Build at Crossing Footings'
      if (p.building === 'crossing') return 'Already built'
    } else if (b === 'yard') {
      if (s.terrain !== 'woods' || p.cleared || p.building) return 'Standing woodlot only'
    } else if (b === 'pier') {
      if (!s.waterfront || p.building || p.family) return 'Open waterfront only'
    } else {
      if (!seigLotBuildable(g, at)) return 'Open land only'
    }
    if (seigAvailable(g) < 1) return 'Everyone is working'
    const cost = seigPrice(g, b)
    if (!seigCanAfford(g.stock, cost)) return 'Need ' + seigGoodsText(cost)
    return null
  }

  return 'Unknown order'
}

export function seigOptions(g: SeigGame, at: number): SeigAction[] {
  const s = seigSites[at]
  const p = g.plots[at]
  const j = seigBusy(g, at)
  if (j) return j.kind === 'rescue' ? [] : ['cancel']

  if (at === hearthSite) return ['driftwood']
  if (at === crossingSite) return p.building === 'crossing' ? [] : ['crossing']
  if (at === farStoneSite) return ['sledStone']
  if (at === farWoodsSite) return ['sledLogs']
  if (s.terrain === 'stream') return []

  if (p.family) {
    const list: SeigAction[] = []
    if (p.family === 'carpenters') list.push('saw', 'pause')
    else if (p.family === 'millers') {
      list.push(p.mode === 'flour' ? 'modePlanks' : 'modeFlour', p.mode === 'flour' ? 'grind' : 'saw', 'pause')
    } else if (p.family === 'bakers') list.push('bake', 'pause')
    else if (p.family === 'voyageurs' && seigHasBonus(g, 'voyageurs')) {
      list.push('autoSledStone', 'autoSledLogs', 'autoSledOff')
    }
    return list
  }

  if (p.building) {
    const list: SeigAction[] = []
    if (p.building === 'sawmill') list.push('saw')
    if (p.building === 'oven') list.push('bake')
    if (p.building === 'pier' && seigFrozen(g)) list.push('ice')
    if (p.building !== 'field') list.push('pause')
    list.push('remove')
    return list
  }

  if (s.terrain === 'woods' && !p.cleared) {
    return ['cut', 'yard', 'clear']
  }

  const list: SeigAction[] = []
  if (s.waterfront) list.push(seigFrozen(g) ? 'ice' : 'fish', 'pier')
  list.push('field', 'sawmill', 'oven')
  return list
}

function spend(stock: SeigStock, cost: SeigCost) {
  for (const [k, v] of Object.entries(cost) as [SeigResource, number][]) stock[k] -= v
}

function refund(stock: SeigStock, cost: SeigCost) {
  for (const [k, v] of Object.entries(cost) as [SeigResource, number][]) stock[k] += v
}

function logNote(g: SeigGame, text: string) {
  g.log.unshift(text)
  if (g.log.length > 14) g.log.length = 14
}

export function seigApply(g: SeigGame, o: SeigOrder): boolean {
  if (seigIssue(g, o)) return false
  const { at, action } = o
  const p = g.plots[at]

  if (action === 'cancel') {
    const idx = g.jobs.findIndex(j => j.at === at)
    if (idx < 0) return false
    const [job] = g.jobs.splice(idx, 1)
    refund(g.stock, job.cost)
    logNote(g, 'Order canceled · supplies returned')
    return true
  }
  if (action === 'pause') {
    p.rest = !p.rest
    logNote(g, (p.family ? familiesMeta[p.family].title : seigPlans[p.building!].name) + (p.rest ? ' paused' : ' resumed'))
    return true
  }
  if (action === 'modePlanks' || action === 'modeFlour') {
    p.mode = action === 'modeFlour' ? 'flour' : 'planks'
    logNote(g, 'Millers set to ' + (p.mode === 'flour' ? 'grinding flour' : 'sawing planks'))
    return true
  }
  if (action === 'autoSledStone' || action === 'autoSledLogs' || action === 'autoSledOff') {
    g.autoSled = action === 'autoSledStone' ? 'stone' : action === 'autoSledLogs' ? 'logs' : null
    logNote(
      g,
      g.autoSled ? 'Auto-sled set to ' + (g.autoSled === 'stone' ? 'far stone' : 'far cedar') : 'Auto-sled paused'
    )
    return true
  }
  if (action === 'remove') {
    const b = p.building!
    const cost = seigPrice(g, b)
    for (const [k, v] of Object.entries(cost) as [SeigResource, number][]) {
      g.stock[k] += Math.floor(v / 2)
    }
    p.building = undefined
    p.rest = false
    p.ripe = 0
    logNote(g, seigPlans[b].name + ' dismantled')
    return true
  }

  const workerId = nextFreeWorker(g)
  if (workerId < 0) return false
  const cost = seigPrice(g, action)
  const walk = seigWalk(at)

  const fam = familyFromAction(action)
  if (fam) {
    spend(g.stock, cost)
    const meta = familiesMeta[fam.id]
    if (fam.mode === 'invite') {
      g.jobs.push({
        id: workerId,
        at,
        kind: 'build',
        what: 'Building ' + meta.title + ' cottage',
        cue: 'hammer',
        walk,
        work: 10,
        age: 0,
        cost,
        gain: {},
        family: fam.id,
      })
      logNote(g, 'Welcoming ' + meta.names.join(' & ') + ' to ' + seigSites[at].name)
    } else {
      const fromSite = seigFamilySite(g, fam.id)
      g.jobs.push({
        id: workerId,
        at,
        kind: 'move',
        what: 'Moving ' + meta.title,
        cue: 'hammer',
        walk,
        work: 8,
        age: 0,
        cost,
        gain: {},
        family: fam.id,
        fromSite,
      })
      logNote(g, 'Moving ' + meta.title + ' to ' + seigSites[at].name)
    }
    return true
  }

  if (action === 'driftwood') {
    g.jobs.push({
      id: workerId,
      at,
      kind: 'gather',
      what: 'Gathering driftwood',
      cue: 'wood',
      walk: 5,
      work: 10,
      age: 0,
      cost: {},
      gain: { logs: 2 },
    })
    return true
  }
  if (action === 'cut') {
    const gainLogs = Math.min(p.stock, seigLogYield(g, false))
    g.jobs.push({
      id: workerId,
      at,
      kind: 'gather',
      what: 'Cutting timber',
      cue: 'wood',
      walk,
      work: 10,
      age: 0,
      cost: {},
      gain: { logs: gainLogs },
    })
    return true
  }
  if (action === 'clear') {
    g.jobs.push({
      id: workerId,
      at,
      kind: 'gather',
      what: 'Clearing land',
      cue: 'wood',
      walk,
      work: 12,
      age: 0,
      cost: {},
      gain: { logs: 5 },
      clearWood: true,
    })
    return true
  }
  if (action === 'fish') {
    const gainFood = Math.min(g.catchLeft, seigFishYield(g, false))
    g.jobs.push({
      id: workerId,
      at,
      kind: 'gather',
      what: 'Fishing',
      cue: 'paddle',
      walk,
      work: 10,
      age: 0,
      cost: {},
      gain: { food: gainFood },
    })
    return true
  }
  if (action === 'ice') {
    g.jobs.push({
      id: workerId,
      at,
      kind: 'gather',
      what: 'Ice fishing',
      cue: 'paddle',
      walk,
      work: 12,
      age: 0,
      cost: {},
      gain: { food: 3 },
    })
    return true
  }
  if (action === 'sledStone' || action === 'sledLogs') {
    const info = seigSledInfo(g, at)
    g.jobs.push({
      id: workerId,
      at,
      kind: 'sled',
      what: action === 'sledStone' ? 'Hauling stone over ice' : 'Hauling cedar over ice',
      cue: 'sled',
      walk: info.walk,
      work: info.work,
      age: 0,
      cost: {},
      gain: action === 'sledStone' ? { stone: info.stoneGain } : { logs: info.logsGain },
      sled: true,
    })
    return true
  }
  if (action === 'saw') {
    spend(g.stock, cost)
    const planks =
      p.family === 'millers' ? (seigHasBonus(g, 'millers') ? 6 : 4) : p.family === 'carpenters' ? 5 : 4
    const work = p.family === 'millers' && seigHasBonus(g, 'millers') ? 8 : 12
    g.jobs.push({
      id: workerId,
      at,
      kind: 'craft',
      what: 'Sawing planks',
      cue: 'saw',
      walk,
      work,
      age: 0,
      cost,
      gain: { planks },
    })
    return true
  }
  if (action === 'bake') {
    spend(g.stock, cost)
    const food = p.family === 'bakers' && seigHasBonus(g, 'bakers') ? 8 : 6
    const work = p.family === 'bakers' && seigHasBonus(g, 'bakers') ? 8 : 12
    g.jobs.push({
      id: workerId,
      at,
      kind: 'craft',
      what: 'Baking bread',
      cue: 'soil',
      walk,
      work,
      age: 0,
      cost,
      gain: { food },
    })
    return true
  }
  if (action === 'grind') {
    spend(g.stock, cost)
    const food = seigHasBonus(g, 'millers') ? 8 : 6
    const work = seigHasBonus(g, 'millers') ? 8 : 12
    g.jobs.push({
      id: workerId,
      at,
      kind: 'craft',
      what: 'Grinding flour',
      cue: 'millstone',
      walk,
      work,
      age: 0,
      cost,
      gain: { food },
    })
    return true
  }
  if (action in seigPlans) {
    const b = action as SeigBuilding
    spend(g.stock, cost)
    g.jobs.push({
      id: workerId,
      at,
      kind: 'build',
      what: 'Building ' + seigPlans[b].name,
      cue: 'hammer',
      walk,
      work: seigPlans[b].work,
      age: 0,
      cost,
      gain: {},
      plan: b,
    })
    return true
  }
  return false
}

function finishJob(g: SeigGame, job: SeigJob) {
  const p = g.plots[job.at]
  if (job.kind === 'move' && job.family && job.fromSite !== undefined) {
    const old = g.plots[job.fromSite]
    const prevMode = old.mode
    old.family = undefined
    old.rest = false
    old.mode = undefined
    p.family = job.family
    p.rest = false
    p.mode = prevMode
    g.moves++
    const bonus = seigHasBonus(g, job.family)
    logNote(g, familiesMeta[job.family].title + ' moved to ' + seigSites[job.at].name + (bonus ? ' · wish met!' : ''))
    return
  }
  if (job.family) {
    p.family = job.family
    p.rest = false
    if (job.family === 'millers') p.mode = 'planks'
    if (!g.families.includes(job.family)) g.families.push(job.family)
    const meta = familiesMeta[job.family]
    const bonus = seigHasBonus(g, job.family)
    logNote(g, meta.names.join(' & ') + ' settled at ' + seigSites[job.at].name + (bonus ? ' · wish met!' : ''))
    return
  }
  if (job.plan) {
    p.building = job.plan
    p.rest = false
    if (job.plan === 'field' && !seigFrozen(g)) p.ripe = g.time + 45
    logNote(g, seigPlans[job.plan].name + ' finished at ' + seigSites[job.at].name)
    return
  }
  if (job.clearWood) {
    p.cleared = true
    p.stock = 0
  } else if (job.at === westPineSite || job.at === eastWoodsSite) {
    if (job.gain.logs) p.stock = Math.max(0, p.stock - job.gain.logs)
    if (p.stock === 0) p.next = g.time + 55
  }
  if (job.cue === 'paddle' && !seigFrozen(g) && job.gain.food) {
    g.catchLeft = Math.max(0, g.catchLeft - job.gain.food)
  }
  if (job.sled) {
    g.sledTrips++
    if (job.gain.stone) g.stoneTrips++
    if (job.gain.logs) g.woodTrips++
  }
  refund(g.stock, job.gain)
  // Satisfy urgent debt immediately upon delivery!
  if (g.hunger > 0 && g.stock.food > 0) {
    const pay = Math.min(g.hunger, g.stock.food)
    g.hunger -= pay
    g.stock.food -= pay
    if (g.hunger === 0 && g.cold === 0) logNote(g, 'Everyone is fed and warm again')
  }
  if (g.cold > 0 && g.stock.logs > 0) {
    const pay = Math.min(g.cold, g.stock.logs)
    g.cold -= pay
    g.stock.logs -= pay
    if (g.hunger === 0 && g.cold === 0) logNote(g, 'Everyone is fed and warm again')
  }
}

function dispatchAuto(g: SeigGame) {
  if (seigAvailable(g) < 1) return

  // 1. Emergency relief when owing food or logs!
  if (g.hunger > 0 && !g.jobs.some(j => j.kind === 'rescue' && j.gain.food)) {
    const workerId = nextFreeWorker(g)
    if (workerId >= 0) {
      g.jobs.push({
        id: workerId,
        at: eastCoveSite,
        kind: 'rescue',
        what: 'Emergency fishing',
        cue: 'paddle',
        walk: 5,
        work: 10,
        age: 0,
        cost: {},
        gain: { food: 3 },
      })
      return
    }
  }
  if (g.cold > 0 && !g.jobs.some(j => j.kind === 'rescue' && j.gain.logs)) {
    const workerId = nextFreeWorker(g)
    if (workerId >= 0) {
      g.jobs.push({
        id: workerId,
        at: hearthSite,
        kind: 'rescue',
        what: 'Gathering emergency wood',
        cue: 'wood',
        walk: 5,
        work: 10,
        age: 0,
        cost: {},
        gain: { logs: 3 },
      })
      return
    }
  }

  // 2. Waterfront Voyageurs Auto-sled during Winter (or across finished crossing)!
  if (g.autoSled && seigHasBonus(g, 'voyageurs') && seigCanCrossIce(g)) {
    const target = g.autoSled === 'stone' ? farStoneSite : farWoodsSite
    const action = g.autoSled === 'stone' ? 'sledStone' : 'sledLogs'
    const capOk = g.autoSled === 'stone' ? g.stock.stone < 12 : g.stock.logs < 24
    if (capOk && !seigIssue(g, { at: target, action })) {
      seigApply(g, { at: target, action })
      if (seigAvailable(g) < 1) return
    }
  }

  const frozen = seigFrozen(g)
  const needs = seigNeeds(g)
  const logReserve = frozen ? needs.winterLogs : 4
  const plankCap = seigCrossingBuilt(g) ? 4 : 8

  // 3. Automated workplaces & Craft Household cottages
  for (let i = 0; i < seigSites.length; i++) {
    if (seigAvailable(g) < 1) break
    const p = g.plots[i]
    if (p.rest || seigBusy(g, i)) continue

    // Wheat harvest
    if (p.building === 'field' && !frozen && p.ripe > 0 && g.time >= p.ripe) {
      const workerId = nextFreeWorker(g)
      if (workerId >= 0) {
        p.ripe = g.time + 50
        g.jobs.push({
          id: workerId,
          at: i,
          kind: 'gather',
          what: 'Harvesting wheat',
          cue: 'soil',
          walk: seigWalk(i),
          work: 8,
          age: 0,
          cost: {},
          gain: { grain: seigSites[i].fertile ? 12 : 8 },
        })
        continue
      }
    }

    // Fishing pier (warm seasons)
    if (p.building === 'pier' && !frozen && g.catchLeft > 0 && g.stock.food < 28) {
      const workerId = nextFreeWorker(g)
      if (workerId >= 0) {
        g.jobs.push({
          id: workerId,
          at: i,
          kind: 'gather',
          what: 'Pier fishing',
          cue: 'paddle',
          walk: seigWalk(i),
          work: 10,
          age: 0,
          cost: {},
          gain: { food: Math.min(g.catchLeft, seigFishYield(g, true)) },
        })
        continue
      }
    }

    // Wood yard (warm seasons)
    if (p.building === 'yard' && !frozen && g.stock.logs < 24 && p.stock >= 2) {
      const workerId = nextFreeWorker(g)
      if (workerId >= 0) {
        g.jobs.push({
          id: workerId,
          at: i,
          kind: 'gather',
          what: 'Wood yard run',
          cue: 'wood',
          walk: seigWalk(i),
          work: 10,
          age: 0,
          cost: {},
          gain: { logs: Math.min(p.stock, seigLogYield(g, true)) },
        })
        continue
      }
    }

    // Bakers cottage or Clay oven
    if ((p.family === 'bakers' || p.building === 'oven') && g.stock.grain >= 2 && g.stock.food < 30) {
      const zeroFuel = p.family === 'bakers' && seigHasBonus(g, 'bakers')
      if (zeroFuel || g.stock.logs >= logReserve + 1) {
        seigApply(g, { at: i, action: 'bake' })
        continue
      }
    }

    // Millers cottage (planks or flour)
    if (p.family === 'millers') {
      if (p.mode === 'flour' && g.stock.grain >= 2 && g.stock.food < 30) {
        seigApply(g, { at: i, action: 'grind' })
        continue
      }
      if (p.mode !== 'flour' && g.stock.planks < plankCap && g.stock.logs >= logReserve + 2) {
        seigApply(g, { at: i, action: 'saw' })
        continue
      }
    }

    // Carpenters cottage or Sawmill
    if ((p.family === 'carpenters' || p.building === 'sawmill') && g.stock.planks < plankCap && g.stock.logs >= logReserve + 2) {
      seigApply(g, { at: i, action: 'saw' })
      continue
    }
  }
}

export function seigCanFinishThaw(g: SeigGame): boolean {
  return g.families.length === 2 && seigCrossingBuilt(g) && g.hunger === 0 && g.cold === 0
}

export function seigTick(g: SeigGame) {
  g.time++
  const d = seigDay(g)

  // Regrow depleted woodlots in warm seasons
  for (const w of [westPineSite, eastWoodsSite]) {
    const p = g.plots[w]
    if (!p.cleared && p.stock === 0 && !seigFrozen(g) && g.time >= p.next) {
      p.stock = 16
    }
  }

  // Advance jobs
  for (let idx = g.jobs.length - 1; idx >= 0; idx--) {
    const job = g.jobs[idx]
    job.age++
    if (job.age >= job.walk * 2 + job.work) {
      g.jobs.splice(idx, 1)
      finishJob(g, job)
      if (!g.celebrated && g.winters >= 1 && seigCanFinishThaw(g)) {
        g.celebrated = g.time
        g.arrival = {
          year: seigYear(g),
          time: g.time,
          families: [...g.families],
          bonuses: g.families.filter(id => seigHasBonus(g, id)),
          sledTrips: g.sledTrips,
          stoneTrips: g.stoneTrips,
          woodTrips: g.woodTrips,
          moves: g.moves,
          hardNights: g.lastHard,
          stores: { ...g.stock },
        }
        logNote(g, 'Stone Crossing complete · both banks joined!')
      }
    }
  }

  // Season transitions & fish shoal refill
  if (d === 0 || d === 80 || d === 160) {
    g.catchLeft = 28
    if (d === 0) {
      // Replant existing wheat fields in Spring
      for (const p of g.plots) {
        if (p.building === 'field') p.ripe = g.time + 45
      }
    }
  }

  // Warm-season regular meals (every 40s at days 40, 80, 120, 160, 200, 240)
  if (d > 0 && d <= seigFreezeDay && d % 40 === 0) {
    const eat = Math.floor(seigPopulation(g) / 2)
    if (g.stock.food >= eat) {
      g.stock.food -= eat
    } else {
      g.hunger += eat - g.stock.food
      g.stock.food = 0
      logNote(g, 'Short on food · ' + g.hunger + ' owed')
    }
  }

  // Winter cold nights: days 280, 320, 360, and 0 (day 400 = night 4 / First Thaw!)
  if ((d > seigFreezeDay && (d - seigFreezeDay) % 40 === 0) || (d === 0 && g.time > 0)) {
    const pop = seigPopulation(g)
    const fuel = seigNightFuel(g)
    let hard = false
    if (g.stock.food >= pop) {
      g.stock.food -= pop
    } else {
      g.hunger += pop - g.stock.food
      g.stock.food = 0
      hard = true
    }
    if (g.stock.logs >= fuel) {
      g.stock.logs -= fuel
    } else {
      g.cold += fuel - g.stock.logs
      g.stock.logs = 0
      hard = true
    }
    if (hard) {
      g.hardNights++
      logNote(g, 'Hard winter night · short ' + [g.hunger && g.hunger + ' food', g.cold && seigQty(g.cold, 'logs')].filter(Boolean).join(' & '))
    } else {
      logNote(g, 'Warm night · ' + pop + ' food, ' + seigQty(fuel, 'logs'))
    }

    // First Thaw (day 0 after a winter)!
    if (d === 0 && g.time > 0) {
      g.winters++
      g.lastHard = g.hardNights
      g.hardNights = 0
      if (!g.celebrated && seigCanFinishThaw(g)) {
        g.celebrated = g.time
        g.arrival = {
          year: seigYear(g),
          time: g.time,
          families: [...g.families],
          bonuses: g.families.filter(id => seigHasBonus(g, id)),
          sledTrips: g.sledTrips,
          stoneTrips: g.stoneTrips,
          woodTrips: g.woodTrips,
          moves: g.moves,
          hardNights: g.lastHard,
          stores: { ...g.stock },
        }
        logNote(g, 'First Thaw · Stone Crossing holds across the river!')
      }
    }
  }

  dispatchAuto(g)
}

export function seigWinterForecast(g: SeigGame) {
  const copy = structuredClone(g)
  const d = seigDay(copy)
  const rem = seigYearLength - d
  let hardNights = 0
  for (let t = 0; t < rem; t++) {
    const prevHard = copy.hardNights
    seigTick(copy)
    if (copy.hardNights > prevHard) hardNights++
    if (seigDay(copy) === 0 && copy.lastHard > prevHard) hardNights += copy.lastHard - prevHard
  }
  const hasActiveSled = g.jobs.some(j => j.sled)
  const canSleep = seigFrozen(g) && hardNights === 0 && copy.hunger === 0 && copy.cold === 0 && !hasActiveSled
  return {
    stock: copy.stock,
    hardNights,
    nights: seigNeeds(g).nights,
    canSleep,
    crossingBuilt: seigCrossingBuilt(copy),
  }
}

export function freshSeigneury(): SeigGame {
  return {
    seigneury: true,
    time: 0,
    stock: { food: 10, logs: 8, grain: 0, planks: 0, stone: 0 },
    catchLeft: 28,
    families: [],
    plots: seigSites.map(s => ({
      stock: s.terrain === 'woods' ? 16 : 0,
      next: 0,
      ripe: 0,
      rest: false,
    })),
    jobs: [],
    autoSled: null,
    sledTrips: 0,
    stoneTrips: 0,
    woodTrips: 0,
    moves: 0,
    hunger: 0,
    cold: 0,
    hardNights: 0,
    lastHard: 0,
    winters: 0,
    celebrated: 0,
    log: ['Spring on the bend · Choose two craft households before winter freeze.'],
  }
}

export function seigReplay(trace: SeigTrace, untilTime: number): SeigGame {
  const g = structuredClone(trace.base)
  const orders = [...trace.orders].sort((a, b) => (a.time ?? 0) - (b.time ?? 0))
  let idx = 0
  while (g.time < untilTime) {
    while (idx < orders.length && (orders[idx].time ?? 0) <= g.time) {
      seigApply(g, orders[idx++])
    }
    seigTick(g)
  }
  while (idx < orders.length && (orders[idx].time ?? 0) <= g.time) {
    seigApply(g, orders[idx++])
  }
  return g
}
