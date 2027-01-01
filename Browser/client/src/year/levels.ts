export const chapters = [
  [1, 'Two shores', 'Settle both banks before the ice.', 'inlanders-year-11'],
  [2, 'Cap aux Pins', 'Clear a place for the bell tower.', 'inlanders-cap-3'],
  [3, 'Winter road', 'Bring the stranded travelers home.', 'inlanders-road-3'],
  [4, 'The long lots', 'Build and charter a parish.', 'inlanders-lots-2'],
  [5, 'Pointe-aux-Roches', 'Send two boats to the island.', 'inlanders-headland-2'],
  [6, 'Sault-au-Moulin', 'Harness the falls and send a convoy.', 'inlanders-rapids-1'],
] as const

export type ChapterLevel = (typeof chapters)[number][0]
type Button = (name: string, detail: string, click: () => void) => HTMLButtonElement

export function chapterUrl(target: ChapterLevel | 'map' | 'seigneury') {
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
  return button('St. Lawrence map', canSave ? 'All six settlements & progress' : 'Local save unavailable', () => {
    leave(chapterUrl('map'))
  })
}

// Hand the destination back to the active page so its own save and stale-tab
// checks always run. Keep query flags such as ?test through every transition.
export function otherChapters(current: ChapterLevel, button: Button, leave: (url: URL) => void, canSave: boolean) {
  return [
    riverMapButton(button, leave, canSave),
    ...chapters
      .filter(([level]) => level !== current)
      .map(([level, title, detail]) =>
        button('Level ' + level + ' · ' + title, canSave ? detail : 'Local save unavailable', () => {
          leave(chapterUrl(level))
        })
      ),
  ]
}
