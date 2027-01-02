// Compare complete, replay-verified seasonal recordings, without printing
// player identifiers or assuming the recorder was a person. All times are
// simulation seconds. Use year-summary.mjs for a single session's details.
import { readFile, readdir, stat } from 'node:fs/promises'
import { join } from 'node:path'
import { campaignStops } from './client/src/year/levels.ts'
import { stateChecksum } from './client/src/year/villageSave.ts'
import { replay } from './client/src/year/game.ts'
import { roadReplay } from './client/src/year/winterRoad.ts'
import { seigReplay } from './client/src/year/seigneury.ts'
import { canWelcome } from './client/src/year/headland.ts'
import {
  lotApply, lotBeds, lotHoused, lotReplay, lotTick, lotWinterForecast,
} from './client/src/year/longLots.ts'

// Check the outlook BEFORE each ice order, including earlier orders on
// the same tick. A safe outlook doesn't imply surplus has no further use.
export function coastalPacing(trace, through) {
  const g = structuredClone(trace.base)
  const summary = { sixBeds: null, inviteWindow: 0, sixHoused: null, tenHoused: null, iceOrders: 0, alreadySafe: 0 }
  const observe = () => {
    if (lotBeds(g) >= 6) summary.sixBeds ??= g.time
    if (lotHoused(g) >= 6) summary.sixHoused ??= g.time
    if (lotHoused(g) >= 10) summary.tenHoused ??= g.time
  }
  observe()
  let i = 0
  while (g.time <= through) {
    while (trace.orders[i]?.time === g.time) {
      const order = trace.orders[i++]
      if (order.action === 'ice') {
        summary.iceOrders++
        if (!lotWinterForecast(g).hardNights) summary.alreadySafe++
      }
      if (!lotApply(g, order)) throw Error('Could not reproduce order at ' + g.time)
      observe()
    }
    if (g.time === through) break
    // Measure elapsed seconds only. A legal welcome followed by an invite
    // or spending its cost at the same instant adds no time to the window.
    if (g.population === 4 && canWelcome(g)) summary.inviteWindow++
    lotTick(g)
    observe()
  }
  return summary
}

export function reviewRun({ trace, time, sum }) {
  const b = trace.base
  const id = b.seigneury ? 'seigneury' : b.road ? 3 : b.lots
    ? b.map === 'rapids' ? 6 : b.map === 'headland' ? 5 : 4
    : b.upriver ? 2 : 1
  const restore = b.seigneury ? seigReplay : b.road ? roadReplay : b.lots ? lotReplay : replay
  const g = restore(trace, time)
  if (g.time !== time || stateChecksum(g) !== sum) throw Error('Recording no longer matches')
  if (b.time !== 0 || !g.celebrated) return { id }
  const finish = g.celebrated
  if (!Number.isSafeInteger(finish) || finish < 1 || finish > time) throw Error('Invalid finish time')
  const orders = trace.orders.filter(o => o.time <= finish)
  const times = [0, ...orders.map(o => o.time), finish]
  const boats = orders.flatMap((o, i) => o.action === 'sendRepairs' || o.action === 'sendProvisions' ? [i] : [])
  return {
    id, finish, orders: orders.length,
    longestGap: times.slice(1).reduce((n, t, i) => Math.max(n, t - times[i]), 0),
    ...(b.lots && coastalPacing(trace, finish)),
    ...(boats.length === 2 && { firstBoat: orders[boats[0]].time, betweenBoats: boats[1] - boats[0] - 1 }),
  }
}

if (import.meta.main) {
  const dir = join('artifacts', 'browser', 'years')
  const rows = new Map(campaignStops.map(s => [s.id, []]))
  let matched = 0, skipped = 0
  for (const file of await readdir(dir)) {
    if (!file.endsWith('.json')) continue
    const path = join(dir, file)
    const raw = await readFile(path, 'utf8')
    let run
    try { run = reviewRun(JSON.parse(raw)) }
    catch { skipped++; continue }
    matched++
    if (run.finish) rows.get(run.id).push({ ...run, modified: (await stat(path)).mtimeMs })
  }
  console.log({ matched, skipped, units: 'simulation seconds', sample: 'latest full completion per settlement' })
  console.table(campaignStops.map(stop => {
    const runs = rows.get(stop.id)
    const { modified, id, ...latest } = runs.sort((a, b) => b.modified - a.modified)[0] ?? {}
    return { village: stop.title, completions: runs.length, ...latest }
  }))
}
