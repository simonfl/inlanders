import { chapterUrl, nextChapter, stopMeta, type ChapterId } from './levels.ts'
import { uiButton } from './shell.ts'

// A question about the next village, not a promise to carry inventory into it.
const invitation: Record<ChapterId, string> = {
  1: 'Can both shores share a supper after thaw?',
  2: 'Which trees will you spare for the bell tower?',
  3: 'Bring four travelers home on foot or by sled.',
  4: 'Clear woods for a bakery or quarry stone for a wharf?',
  5: 'Spend the salvaged planks on a house or a wharf?',
  6: 'One wheel at the falls. Saw logs or grind grain?',
  seigneury: 'Which two families will settle beside the ice?',
}

// Always leave through the controller. It owns the last write, quota warning
// and stale-tab check, including when revisiting a completed settlement.
export function installOnward(current: ChapterId, leave: (link: URL) => void, record: (label: string) => void) {
  const target = nextChapter(current)
  const onward = uiButton(
    target === 'map' ? 'Return to the river map' : 'Travel to ' + stopMeta(target).title.replace(/^The /, 'the '),
    target === 'map' ? 'Revisit your settlements' : invitation[target],
    () => {
      // A stale tab or a failed save can still stop the trip after this tap.
      record('tap onward')
      leave(chapterUrl(target))
    }
  )
  onward.id = 'onward'
  document.getElementById('tend')!.after(onward)
}

export function openingLabel(id: ChapterId) {
  const { routeStep } = stopMeta(id)
  return 'LES HABITANTS   /   ' + (routeStep ? 'CHAPTER ' + routeStep : 'SIDE CHARTER')
}
