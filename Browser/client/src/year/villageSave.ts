import { openCheckpoint } from './checkpoint.ts'
import { stopMeta, type ChapterId } from './levels.ts'
import { replay } from './game.ts'
import { lotReplay } from './longLots.ts'
import { roadReplay } from './winterRoad.ts'
import { seigReplay } from './seigneury.ts'

export type VillageRecord<T> = {
  id: string
  revision: number
  trace: T
  time: number
  events: { time: number; view: string; zoom: number; x: number; z: number }[]
  marks: number[]
  sum: string
  gathering?: boolean
}

export function stateChecksum(state: unknown) {
  let h = 17
  for (const c of JSON.stringify(state)) h = (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0
  return h.toString(16)
}

// The map, settlement and any benefit earned upriver must all see the same
// valid primary or recovered backup. Reading a checkpoint never repairs it.
function openVillage<T, G extends { time: number }>(
  id: ChapterId, play: (trace: T, time: number) => G, matches: (game: G) => boolean
) {
  const key = stopMeta(id).storage
  const checkpoint = openCheckpoint(key, raw => {
    const saved = JSON.parse(raw) as VillageRecord<T>
    if (!saved.trace || !Number.isSafeInteger(saved.time) || !Number.isSafeInteger(saved.revision) ||
        !Array.isArray(saved.marks) || !Array.isArray(saved.events) || typeof saved.id !== 'string') {
      throw Error('Invalid checkpoint')
    }
    const candidate = play(saved.trace, saved.time)
    if (candidate.time !== saved.time || !matches(candidate) || stateChecksum(candidate) !== saved.sum) {
      throw Error('Wrong chapter or stale checkpoint')
    }
    return { saved, candidate }
  })
  return { ...checkpoint, key }
}

export function openShoresSave(id: 1 | 2) {
  return openVillage(id, replay, g => Array.isArray(g.shore) && !!g.upriver === (id === 2))
}

export function openRoadSave() {
  return openVillage(3, roadReplay, g => !!g.road)
}

export function openLotsSave(id: 4 | 5 | 6) {
  const map = id === 6 ? 'rapids' : id === 5 ? 'headland' : undefined
  return openVillage(id, lotReplay, g => !!g.lots && g.map === map)
}

// Consult Pointe only when offering or accepting a new voyage. Sault's
// recorded orders must remain replayable independently of other villages.
export function relievedIsland() {
  const village = openLotsSave(5).value?.candidate
  return !!village?.celebrated && village.boats?.length === 2
}

export function openSeigneurySave() {
  return openVillage('seigneury', seigReplay, g => !!g.seigneury)
}
