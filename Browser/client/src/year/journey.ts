import { chapterUrl, stopMeta, type ChapterId } from './levels.ts'
import { nextDestination, type ChapterSummary } from './campaignProgress.ts'
import { uiButton } from './shell.ts'

function travelDetail(stop: ChapterSummary | undefined, saved: boolean) {
  if (!stop) return 'Choose a settlement'
  if (stop.id === 6 && saved) {
    if (stop.state === 'done') return 'Island trade · Start anew in Story & replay'
    if (stop.islandTradeWindow === 'thaw') return 'Island trade at thaw · See offers at Basin landing'
    return stop.hint ?? 'The islanders return the favor. Trade food or planks for stone.'
  }
  return stop.state === 'active' ? stop.badge + ' · ' + stop.stamp : stopMeta(stop.id).invitation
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
