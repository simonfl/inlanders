// Run with node --experimental-strip-types Browser/campaign-checks.mjs.
import assert from 'node:assert/strict'
import { coastalPacing, reviewRun } from './campaign-review.mjs'
import { fresh } from './client/src/year/game.ts'
import { freshRoad } from './client/src/year/winterRoad.ts'
import { reliefFixture } from './campaign-render.mjs'
import { freshLots, lotReplay } from './client/src/year/longLots.ts'
import { nextDestination, readStop } from './client/src/year/campaignProgress.ts'
import { attempt } from './coast-review.mjs'
import { rapidsRoute } from './rapids-routes.mjs'
import { freshSeigneury, hearthSite, seigReplay, westPineSite } from './client/src/year/seigneury.ts'
import {
  campaignStops, chapterUrl, lastPlayed, markPlayed, nextChapter, routeStops, stopMeta,
} from './client/src/year/levels.ts'
import {
  openLotsSave, openRoadSave, openSeigneurySave, openShoresSave, relievedIsland, stateChecksum,
} from './client/src/year/villageSave.ts'

const data = new Map()
Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
  getItem: k => data.get(k) ?? null,
  setItem: (k, v) => data.set(k, v),
  removeItem: k => data.delete(k),
} })
globalThis.location = new URL('http://localhost/seasons/?test&level=1')

const ids = [1, 4, 5, 6, 3, 'seigneury']
assert.deepEqual(routeStops.map(s => s.id), ids)
assert.equal(new Set(campaignStops.map(s => s.storage)).size, 7)
for (const [i, id] of ids.entries()) {
  assert.equal(stopMeta(id).routeStep, i + 1)
  assert.equal(nextChapter(id), ids[i + 1] ?? 'map')
}
assert.equal(nextChapter(2), 4)

// An optional detour or a replay should not walk the player through a
// succession of old celebrations. Active villages are still destinations.
for (const current of [...ids, 2]) {
  const onward = ids.slice(current === 2 ? 1 : ids.indexOf(current) + 1)
  for (let mask = 0; mask < 2 ** onward.length; mask++) {
    const settled = new Set(onward.filter((_, index) => mask & (1 << index)))
    const read = id => ({ id, state: settled.has(id) ? 'done' : 'active' })
    assert.equal(nextDestination(current, { read })?.id, onward.find(id => !settled.has(id)))
  }
}
const spent = id => ({ id, state: id === 6 ? 'done' : 'unsettled' })
const unspent = id => ({ ...spent(id), islandTradeWindow: id === 6 ? 'replay' : undefined })
assert.equal(nextDestination(5, { read: unspent, offerReturn: true }).id, 6)
assert.equal(nextDestination(5, { read: spent, offerReturn: true }).id, 3)
assert.equal(nextDestination(5, { read: unspent }).id, 3)
assert.equal(chapterUrl('map').searchParams.get('level'), 'map')
location.search = '?level=seigneury'
assert.equal(chapterUrl('map').search, '')

function record(trace, game) {
  return JSON.stringify({
    trace, time: game.time, sum: stateChecksum(game), id: 'test', revision: 1, marks: [], events: [],
  })
}
const stops = [
  [1, fresh(), () => openShoresSave(1)],
  [2, fresh(true), () => openShoresSave(2)],
  [3, freshRoad(), openRoadSave],
  [4, freshLots(false), () => openLotsSave(4)],
  [5, freshLots('headland'), () => openLotsSave(5)],
  [6, freshLots('rapids'), () => openLotsSave(6)],
  ['seigneury', freshSeigneury(), openSeigneurySave],
]
for (const [id, game, open] of stops) {
  const key = stopMeta(id).storage
  const raw = record({ version: 1, base: game, orders: [] }, game)
  data.set(key, raw)
  assert.deepEqual(open().value.candidate, game)
  markPlayed(id)
  assert.equal(lastPlayed(), id)
  for (const [other, , read] of stops) {
    if (other === id) continue
    const wrong = stopMeta(other).storage
    data.set(wrong, raw)
    assert.equal(read().value, undefined, 'wrong map ' + id + ' in ' + other)
    data.delete(wrong)
  }
  data.clear()
}

// A charter records the pillars at the celebration. Tending can change the
// buildings and the number of qualifying pillars afterwards.
{
  const { trace, finish } = attempt('parish', 'shared', 8, true)
  const game = lotReplay(trace, finish)
  assert.deepEqual(game.arrival.pillars, ['wharf', 'parish'])
  delete game.plots[2].building
  data.set(stopMeta(4).storage, record({ version: 1, base: game, orders: [] }, game))
  assert.equal(readStop(stopMeta(4)).stamp, 'River Trade Wharf · Warm Parish')
  data.clear()
}

// An earned offer must disappear as soon as the boat is paid for.
{
  const stop = stopMeta(6)
  assert.equal(readStop(stop).islandTradeWindow, 'open')
  const trace = rapidsRoute('watermill_raft', { islandDeal: 'islandPlanks' })
  const order = trace.orders.find(o => o.action === 'islandPlanks')
  for (const time of [order.time, order.time + 18]) {
    const trip = { ...trace, orders: trace.orders.filter(o => o.time <= time) }
    data.set(stop.storage, record(trip, lotReplay(trip, time)))
    const visit = readStop(stop)
    assert.equal(visit.islandTradeWindow, undefined)
    assert.match(visit.hint, time === order.time ? /on its way/ : /stone delivered/)
  }
  data.clear()
}

// Reuse the yard lot after the Year 5 checkpoint. The map and settlement
// reload a JSON copy of the base, not the in-memory object used at save time.
{
  const yard = (time, action) => ({ at: westPineSite, time, action })
  const base = seigReplay({
    version: 1, base: freshSeigneury(),
    orders: [yard(0, 'yard'), yard(22, 'pause'), yard(44, 'remove'), yard(44, 'clear')],
  }, 1600)
  const trace = {
    version: 1, base,
    orders: [
      { at: hearthSite, time: 1600, action: 'driftwood' },
      { at: hearthSite, time: 1620, action: 'driftwood' },
      yard(1640, 'field'),
    ],
  }
  const live = seigReplay(trace, 1662)
  assert.equal(live.plots[westPineSite].building, 'field')
  assert.equal(openSeigneurySave().write(record(trace, live)), 'ok')
  assert.equal(openSeigneurySave().value?.candidate.plots[westPineSite].building, 'field')
  data.clear()
}

// A bad final chapter must not stall the river map or displace its backup.
{
  const key = stopMeta('seigneury').storage
  const base = freshSeigneury()
  const trace = { version: 1, base, orders: [] }
  const saved = record(trace, base)
  data.set(key + '-old', saved)
  assert.throws(() => seigReplay(trace, 86401), /Invalid duration/)
  for (const bad of [
    { time: 86401 },
    { trace: { ...trace, version: 2 } },
    { trace: { ...trace, orders: [{ at: 0, action: 'crossing', time: 0 }] } },
  ]) {
    data.set(key, JSON.stringify({ ...JSON.parse(saved), ...bad }))
    const settlement = openSeigneurySave()
    assert(settlement.recovered)
    assert.deepEqual(settlement.value.candidate, base)
  }
  data.delete(key)
  data.delete(key + '-old')
}

// Start with building supplies so this fixture exercises only the two actual
// departures and recovery. Full economies are tested in headland-checks.
const key = stopMeta(5).storage
const first = reliefFixture(false)
data.set(key, first)
assert.equal(relievedIsland(), false)
const done = reliefFixture(true)
assert.deepEqual(reviewRun(JSON.parse(done)), {
  id: 5, finish: 40, orders: 9, longestGap: 40, sixBeds: 24, inviteWindow: 16, sixHoused: 40, tenHoused: 40,
  iceOrders: 0, alreadySafe: 0, firstBoat: 40, betweenBoats: 2,
})
// One second to invite before freeze, then four seconds after thaw.
// The closed river must not look like two minutes of player hesitation.
{
  const base = freshLots()
  base.time = 279
  base.plots[5].building = base.plots[6].building = 'house'
  Object.assign(base.stock, { food: 40, logs: 40 })
  const orders = [{ time: 404, at: 0, action: 'invite' }]
  assert.equal(coastalPacing({ base, orders }, 405).inviteWindow, 5)
  assert.equal(coastalPacing({ base, orders: [] }, 400).inviteWindow, 1)
  // Bread still makes the invitation possible when the stores cannot pay.
  base.stock.food = 0
  assert.equal(coastalPacing({ base, orders: [] }, 280).inviteWindow, 0)
  base.plots[7].building = 'oven'
  base.stock.grain = 2
  assert.equal(coastalPacing({ base, orders: [] }, 280).inviteWindow, 1)
  assert.equal(coastalPacing({ base, orders: [{ time: 279, at: 0, action: 'inviteBread' }] }, 280).inviteWindow, 0)
}
assert.deepEqual(reviewRun(JSON.parse(first)), { id: 5 })
assert.throws(() => reviewRun({ ...JSON.parse(done), sum: 'bad' }), /no longer matches/)
data.set(key, done)
assert.equal(relievedIsland(), true)
data.set(key, JSON.stringify({ ...JSON.parse(done), sum: 'bad' }))
assert.equal(relievedIsland(), false)
data.set(key + '-old', done)
assert.equal(relievedIsland(), true)
assert.equal(openLotsSave(5).recovered, true)
assert.equal(nextDestination(4).id, 6, 'Skip a victory recovered from backup')
data.set(key, first)
assert.equal(relievedIsland(), false, 'a valid new primary takes precedence over a completed backup')
assert.equal(nextDestination(4).id, 5)
assert.equal(nextDestination(4).state, 'active')
assert.equal(openLotsSave(5).write(null), 'ok')
assert.equal(relievedIsland(), false)
Object.defineProperty(globalThis, 'localStorage', { get() { throw Error('storage unavailable') } })
assert.equal(relievedIsland(), false)
assert.equal(lastPlayed(), null)
console.log('Campaign order, save isolation, both departures and backup recovery passed')
