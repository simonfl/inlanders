const chapters = [
  [1, 'Two shores', 'Settle both banks before the ice.'],
  [2, 'Cap aux Pins', 'Clear a place for the bell tower.'],
  [3, 'Winter road', 'Bring the stranded travelers home.'],
  [4, 'The long lots', 'Build and charter a parish.'],
  [5, 'Pointe-aux-Roches', 'Send two boats to the island.'],
  [6, 'Sault-au-Moulin', 'Harness the falls and send a convoy.'],
] as const

type Level = (typeof chapters)[number][0]
type Button = (name: string, detail: string, click: () => void) => HTMLButtonElement

// Hand the destination back to the active page so its own save and stale-tab
// checks always run. Keep query flags such as ?test through every transition.
export function otherChapters(current: Level, button: Button, leave: (url: URL) => void, canSave: boolean) {
  return chapters.filter(([level]) => level !== current).map(([level, title, detail]) =>
    button('Level ' + level + ' · ' + title, canSave ? detail : 'Local save unavailable', () => {
      const link = new URL(location.href)
      if (level === 1) link.searchParams.delete('level')
      else link.searchParams.set('level', String(level))
      leave(link)
    })
  )
}
