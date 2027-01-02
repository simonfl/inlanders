export const chapters = [
  [1, 'Two shores', 'Settle both banks before the ice.', 'inlanders-year-11'],
  [2, 'Cap aux Pins', 'Clear a place for the bell tower.', 'inlanders-cap-3'],
  [3, 'Winter road', 'Bring the stranded travelers home.', 'inlanders-road-3'],
  [4, 'The long lots', 'Build and charter a parish.', 'inlanders-lots-2'],
  [5, 'Pointe-aux-Roches', 'Send two boats to the island.', 'inlanders-headland-2'],
  [6, 'Sault-au-Moulin', 'Harness the falls and send a convoy.', 'inlanders-rapids-1'],
] as const

export type ChapterLevel = (typeof chapters)[number][0]
export type ChapterId = ChapterLevel | 'seigneury'
type Button = (name: string, detail: string, click: () => void) => HTMLButtonElement

export type StopMeta = {
  id: ChapterId
  routeStep?: number
  kind: 'route' | 'side'
  title: string
  short: string
  detail: string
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
    detail: 'Settle both banks before the ice.',
    storage: 'inlanders-year-11',
    unlocks: 'Seasons · Clay oven · Sawmill · Timber bridge',
  },
  {
    id: 4,
    routeStep: 2,
    kind: 'route',
    title: 'The long lots',
    short: 'Long lots',
    detail: 'Build and charter a river parish.',
    storage: 'inlanders-lots-2',
    unlocks: 'Stone quarry · Granary · Windbreak woods · Trade wharf',
  },
  {
    id: 5,
    routeStep: 3,
    kind: 'route',
    title: 'Pointe-aux-Roches',
    short: 'Pointe-aux-Roches',
    detail: 'Send two relief boats to Île aux Pommiers.',
    storage: 'inlanders-headland-2',
    unlocks: 'Contested coves · Shared fishing shoal · Staged relief',
  },
  {
    id: 6,
    routeStep: 4,
    kind: 'route',
    title: 'Sault-au-Moulin',
    short: 'Sault-au-Moulin',
    detail: 'Harness the falls and launch a convoy.',
    storage: 'inlanders-rapids-1',
    unlocks: 'Waterfall mill (saw or grist) · Gorge portage bridge',
  },
  {
    id: 3,
    routeStep: 5,
    kind: 'route',
    title: 'The winter road',
    short: 'Winter road',
    detail: 'Break snowdrifts and bring four travelers home.',
    storage: 'inlanders-road-3',
    unlocks: 'Freight sleds · Drift clearing · Outpost heat relief',
    ruleNote: 'All-winter interlude · food & logs only, no summer building',
  },
  {
    id: 'seigneury',
    routeStep: 6,
    kind: 'route',
    title: 'La Seigneurie',
    short: 'La Seigneurie',
    detail: 'Choose two craft households and cross the winter ice.',
    storage: 'inlanders-seigneury-2',
    unlocks: 'Named craft families (4 choose 2) · Site wishes · Ice-sled highway',
  },
  {
    id: 2,
    kind: 'side',
    title: 'Cap aux Pins',
    short: 'Cap aux Pins',
    detail: 'Clear a wooded cape for the bell tower.',
    storage: 'inlanders-cap-3',
    unlocks: 'Quarry shoring · Woodlot clearing · Ten-person bell hoist',
    ruleNote: 'Optional bell charter · recommended after Two shores',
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

export function nextChapterButton(current: ChapterId, button: Button, leave: (url: URL) => void, canSave: boolean) {
  const target = nextChapter(current)
  if (target === 'map') return riverMapButton(button, leave, canSave)
  const meta = stopMeta(target)
  return button('Next · ' + chapterLabel(target), canSave ? meta.unlocks : 'Local save unavailable', () => {
    leave(chapterUrl(target))
  })
}

// Hand the destination back to the active page so its own save and stale-tab
// checks always run. Keep query flags such as ?test through every transition.
export function otherChapters(current: ChapterId, button: Button, leave: (url: URL) => void, canSave: boolean) {
  return [
    riverMapButton(button, leave, canSave),
    ...campaignStops
      .filter(stop => stop.id !== current)
      .map(stop =>
        button(chapterLabel(stop.id), canSave ? stop.detail : 'Local save unavailable', () => {
          leave(chapterUrl(stop.id))
        })
      ),
  ]
}
