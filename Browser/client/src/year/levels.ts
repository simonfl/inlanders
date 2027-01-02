export type ChapterLevel = 1 | 2 | 3 | 4 | 5 | 6
export type ChapterId = ChapterLevel | 'seigneury'
type Button = (name: string, detail: string, click: () => void) => HTMLButtonElement

export type StopMeta = {
  id: ChapterId
  routeStep?: number
  kind: 'route' | 'side'
  title: string
  short: string
  detail: string
  invitation: string
  storage: string
  unlocks: string
  ruleNote?: string
  recommendedAfter?: ChapterId
}

// Single source of truth for the St. Lawrence campaign progression order.
// Stable URL/save IDs stay unchanged (1..6 and 'seigneury') while routeStep
// tracks the recommended chapter order along the river.
export const campaignStops: readonly StopMeta[] = [
  {
    id: 1,
    routeStep: 1,
    kind: 'route',
    title: 'Two shores',
    short: 'Two shores',
    detail: 'Share supper after the first thaw.',
    invitation: 'From hand fishing to a working pier',
    storage: 'inlanders-year-11',
    unlocks: 'Pier · Wood yard · Sawmill · Clay oven',
  },
  {
    id: 4,
    routeStep: 2,
    kind: 'route',
    title: 'The long lots',
    short: 'Long lots',
    detail: 'Choose two goals from baking, trade and warmth.',
    invitation: 'Clear woods for a bakery or quarry stone for a wharf?',
    storage: 'inlanders-lots-2',
    unlocks: 'Auto-saw · Quarry · Windbreaks · Trade wharf',
  },
  {
    id: 5,
    routeStep: 3,
    kind: 'route',
    title: 'Pointe-aux-Roches',
    short: 'Pointe-aux-Roches',
    detail: 'Send two relief boats to Île aux Pommiers.',
    invitation: 'Spend the salvaged planks on a house or a wharf?',
    storage: 'inlanders-headland-2',
    unlocks: 'Salvaged planks · Contested coves · Relief boats',
  },
  {
    id: 6,
    routeStep: 4,
    kind: 'route',
    title: 'Sault-au-Moulin',
    short: 'Sault-au-Moulin',
    detail: 'Harness the falls and launch a convoy.',
    invitation: 'One wheel at the falls. Saw logs or grind grain?',
    storage: 'inlanders-rapids-1',
    unlocks: 'Water sawmill or gristmill · Gorge bridge',
  },
  {
    id: 3,
    routeStep: 5,
    kind: 'route',
    title: 'The winter road',
    short: 'Winter road',
    detail: 'Break snowdrifts and bring four travelers home.',
    invitation: 'Bring four travelers home on foot or by sled.',
    storage: 'inlanders-road-3',
    unlocks: 'Sleds · Snowdrifts · Outpost fires',
    ruleNote: 'Winter only · Food and logs',
  },
  {
    id: 'seigneury',
    routeStep: 6,
    kind: 'route',
    title: 'La Seigneurie',
    short: 'La Seigneurie',
    detail: 'Settle craft families and bridge the river.',
    invitation: 'Which two families will settle beside the ice?',
    storage: 'inlanders-seigneury-2',
    unlocks: 'Choose 2 of 4 families · Favored lots · Ice sleds',
  },
  {
    id: 2,
    kind: 'side',
    title: 'Cap aux Pins',
    short: 'Cap aux Pins',
    detail: 'Clear a wooded cape for the bell tower.',
    invitation: 'Which trees will you spare for the bell tower?',
    storage: 'inlanders-cap-3',
    unlocks: 'Quarry shoring · Clearable lots · Bell hoist',
    recommendedAfter: 1,
  },
] as const

export const routeStops: readonly StopMeta[] = campaignStops.filter(s => s.kind === 'route')
export const sideStops: readonly StopMeta[] = campaignStops.filter(s => s.kind === 'side')

const stopById = new Map<ChapterId, StopMeta>(campaignStops.map(s => [s.id, s]))

export function isChapterId(value: unknown): value is ChapterId {
  return value === 'seigneury' || (typeof value === 'number' && stopById.has(value as ChapterId))
}

export function stopMeta(id: ChapterId): StopMeta {
  return stopById.get(id)!
}

export function chapterLabel(id: ChapterId): string {
  const stop = stopMeta(id)
  return stop.routeStep !== undefined
    ? 'Chapter ' + stop.routeStep + ' · ' + stop.title
    : 'Side charter · ' + stop.title
}

export function nextChapter(id: ChapterId): ChapterId | 'map' {
  if (id === 2) return 4
  const idx = routeStops.findIndex(s => s.id === id)
  if (idx < 0 || idx + 1 >= routeStops.length) return 'map'
  return routeStops[idx + 1].id
}

const lastPlayedKey = 'inlanders-last-played-1'

export function markPlayed(id: ChapterId) {
  try {
    localStorage.setItem(lastPlayedKey, JSON.stringify({ id, at: Date.now() }))
  } catch {
    /* ignore disabled or private storage */
  }
}

export function lastPlayed(): ChapterId | null {
  try {
    const raw = localStorage.getItem(lastPlayedKey)
    if (!raw) return null
    const parsed = JSON.parse(raw) as { id?: unknown } | null
    const candidate = parsed?.id
    if (isChapterId(candidate)) return candidate
  } catch {
    /* ignore corrupt or unavailable storage */
  }
  return null
}

export function chapterUrl(target: ChapterId | 'map') {
  const link = new URL(location.href)
  if (target === 'map') {
    if (link.searchParams.has('test')) link.searchParams.set('level', 'map')
    else link.searchParams.delete('level')
  } else {
    link.searchParams.set('level', String(target))
  }
  return link
}

export function riverMapButton(button: Button, leave: (url: URL) => void, canSave: boolean) {
  return button('St. Lawrence map', canSave ? 'Route, unlocks & progress' : 'Local save unavailable', () => {
    leave(chapterUrl('map'))
  })
}
