import { chapterUrl, stopMeta, type ChapterId } from './levels.ts'
import { nextDestination, type ChapterSummary } from './campaignProgress.ts'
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

function travelDetail(stop: ChapterSummary | undefined, saved: boolean) {
  if (!stop) return 'Choose a settlement'
  if (stop.id === 6 && saved) {
    if (stop.state === 'done') return 'Island trade · Start anew in Story & replay'
    return stop.hint ?? 'The islanders return the favor. Trade food or planks for stone.'
  }
  return stop.state === 'active' ? stop.badge + ' · ' + stop.stamp : invitation[stop.id]
}

// Read the destination when the celebration opens, including on a revisit.
// Leave through the controller so a stale tab or failed write can stop travel.
export function installOnward(current: ChapterId, leave: (link: URL) => void, record: (label: string) => void, saved = true) {
  const next = nextDestination(current, { offerReturn: saved })
  const verb = next?.state === 'done' ? 'Revisit ' : next?.state === 'active' ? 'Continue ' : 'Travel to '
  const label = next ? verb + next.title.replace(/^The /, 'the ') : 'Return to the river map'
  const onward = uiButton(label, travelDetail(next, saved), () => {
    record('tap onward · ' + label)
    leave(chapterUrl(next?.id ?? 'map'))
  })
  document.getElementById('onward')?.remove()
  onward.id = 'onward'
  document.getElementById('tend')!.after(onward)
}

export function openingLabel(id: ChapterId) {
  const { routeStep } = stopMeta(id)
  return 'LES HABITANTS   /   ' + (routeStep ? 'CHAPTER ' + routeStep : 'SIDE CHARTER')
}
