import { openShoresSave, openRoadSave, openLotsSave, openSeigneurySave } from './villageSave.ts'
import { nextChapter, stopMeta, type ChapterId, type StopMeta } from './levels.ts'
import { fresh, season, seasons, year } from './game.ts'
import { describe, previousGatherings } from './gatherings.ts'
import { roadDay, openOutpostCount } from './winterRoad.ts'
import { lotFrozen, lotHoused, lotPillars, lotSeason, lotSeasons, lotYear } from './longLots.ts'
import { islandStamp } from './headland.ts'
import { convoyName, islandVisitJob } from './rapids.ts'
import { familiesMeta, seigBookedCount, seigQty, seigSeason, seigSeasons, seigYear } from './seigneury.ts'

export type ChapterState = 'unsettled' | 'active' | 'done'

export type ChapterSummary = {
  id: ChapterId
  level: ChapterId
  routeStep?: number
  kind: 'route' | 'side'
  title: string
  detail: string
  unlocks: string
  ruleNote?: string
  state: ChapterState
  badge: string
  stamp: string
  hint?: string
  // When Sault can receive the visit, conditional on a completed Pointe save.
  islandTradeWindow?: 'open' | 'thaw' | 'replay'
  revision: number
}

export function readStop(stop: StopMeta): ChapterSummary {
  const base: ChapterSummary = {
    id: stop.id,
    level: stop.id,
    routeStep: stop.routeStep,
    kind: stop.kind,
    title: stop.title,
    detail: stop.detail,
    unlocks: stop.unlocks,
    ruleNote: stop.ruleNote,
    state: 'unsettled',
    badge: stop.kind === 'side' ? 'Optional' : 'Unsettled',
    stamp: '',
    revision: 0,
  }

  if (stop.id === 1 || stop.id === 2) {
    const restored = openShoresSave(stop.id).value
    const g = restored?.candidate, rev = restored?.saved.revision ?? 0
    if (g?.celebrated) {
      const meal = g.meal === 'loaves' ? 'Fresh loaves' : g.meal === 'shared' ? 'Shared catch' : 'Harvest supper'
      const shore = stop.id === 1 ? (g.hallAt === 16 ? 'Island hall' : 'Hearth hall') + ' · ' + meal : 'Bell rung · Year ' + year({ ...g, time: g.celebrated })
      return { ...base, state: 'done', badge: 'Settled', stamp: shore, revision: rev }
    }
    if (g && (g.time > 0 || rev > 0)) {
      return {
        ...base,
        state: 'active',
        badge: 'Year ' + year(g) + ' · ' + seasons[season(g)],
        stamp: g.population + ' neighbors',
        revision: rev,
      }
    }
    if (stop.id === 1) {
      const history = previousGatherings(fresh(false))
      if (history.length) {
        return {
          ...base,
          state: 'done',
          badge: 'Settled',
          stamp: 'Last table · ' + describe(history[0]),
          hint: history.length > 1 ? history.length + ' gatherings remembered' : undefined,
          revision: 0,
        }
      }
    }
    return base
  }

  if (stop.id === 3) {
    const restored = openRoadSave().value
    const g = restored?.candidate, rev = restored?.saved.revision ?? 0
    if (g?.celebrated) {
      const method = g.plan === 'ride' ? 'Sled rescue' : 'Walked home'
      return { ...base, state: 'done', badge: 'Homecoming', stamp: '4 travelers home · ' + method, revision: rev }
    }
    if (g && (g.time > 0 || rev > 0)) {
      return {
        ...base,
        state: 'active',
        badge: 'Day ' + roadDay(g),
        stamp: openOutpostCount(g) + '/3 outposts open',
        revision: rev,
      }
    }
    return base
  }

  if (stop.id === 'seigneury') {
    const restored = openSeigneurySave().value
    const g = restored?.candidate, rev = restored?.saved.revision ?? 0
    if (g?.celebrated && g.arrival) {
      const pair = g.arrival.families.map(id => familiesMeta[id].title).join(' & ')
      return {
        ...base,
        state: 'done',
        badge: g.arrival.warmWinter ? 'Warm Thaw' : 'Joined',
        stamp: pair + ' · ' + seigQty(g.arrival.sledTrips, 'ice sleds'),
        revision: rev,
      }
    }
    if (g && (g.time > 0 || rev > 0)) {
      return {
        ...base,
        state: 'active',
        badge: 'Year ' + seigYear(g) + ' · ' + seigSeasons[seigSeason(g)],
        stamp: seigBookedCount(g) + '/2 craft households',
        revision: rev,
      }
    }
    return base
  }

  // Levels 4, 5, 6 (longLots engine)
  const restored = openLotsSave(stop.id).value
  const g = restored?.candidate, rev = restored?.saved.revision ?? 0
  if (stop.id === 5 && !g?.celebrated) base.hint = 'Reward · One island trade at the falls.'
  if (stop.id === 6) {
    if (g?.islandVisit) base.hint = 'Bridge stone delivered by Île aux Pommiers.'
    else if (g && islandVisitJob(g)) base.hint = 'Island boat on its way.'
    else base.islandTradeWindow = g?.celebrated ? 'replay' : g && lotFrozen(g) ? 'thaw' : 'open'
  }
  if (g?.celebrated) {
    if (stop.id === 4) {
      const earned = lotPillars(g).filter(p => g.arrival ? g.arrival.pillars.includes(p.key) : p.done)
      return {
        ...base,
        state: 'done',
        badge: 'Chartered',
        stamp: earned.map(p => p.name).join(' · '),
        revision: rev,
      }
    }
    if (stop.id === 5) {
      return {
        ...base,
        state: 'done',
        badge: 'Relieved',
        stamp: g.boats?.length === 2 ? islandStamp(g) : 'Two sails sent',
        revision: rev,
      }
    }
    const mill = g.convoy?.mill === 'gristMill' ? 'Gristmill' : 'Water sawmill'
    const convoy = g.convoy ? convoyName(g.convoy.action) : 'Convoy launched'
    const other = g.convoy?.mill === 'gristMill' ? 'Try the water sawmill next' : 'Try the gristmill & log wharf next'
    return {
      ...base,
      state: 'done',
      badge: 'Launched',
      stamp: mill + ' · ' + convoy,
      hint: other,
      revision: rev,
    }
  }
  if (g && (g.time > 0 || rev > 0)) {
    const progress = stop.id === 5
      ? (g.boats?.length ?? 0) + '/2 boats · ' + lotHoused(g) + ' housed'
      : lotHoused(g) + '/10 housed'
    return {
      ...base,
      state: 'active',
      badge: 'Year ' + lotYear(g) + ' · ' + lotSeasons[lotSeason(g)],
      stamp: progress,
      revision: rev,
    }
  }
  return base
}

// On the map use the summaries already loaded. At a celebration only
// replay saves as far as the first stop that can still be played.
export function nextDestination(
  current: ChapterId,
  { read = id => readStop(stopMeta(id)), offerReturn = false }: {
    read?: (id: ChapterId) => ChapterSummary
    offerReturn?: boolean
  } = {},
) {
  let id = nextChapter(current)
  while (id !== 'map') {
    const stop = read(id)
    if (stop.state !== 'done') return stop
    // A new settlement at the falls can use the just-earned trade.
    if (offerReturn && current === 5 && id === 6 && stop.islandTradeWindow === 'replay') return stop
    id = nextChapter(id)
  }
}
