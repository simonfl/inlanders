import assert from 'node:assert/strict'
import {
  barnSite,
  centerDrift,
  eastDrift,
  forgeSite,
  freshRoad,
  hasBarn,
  iceSite,
  ironRunners,
  millSite,
  openOutpostCount,
  passSite,
  roadAdvance,
  roadApply,
  roadAvailable,
  roadConvoyPreview,
  roadConvoyReady,
  roadIssue,
  roadNextStep,
  roadOptions,
  roadPrice,
  roadReplay,
  roadSites,
  roadTick,
  spruceSite,
  tetheredCount,
  timberSite,
  totalPopulation,
  warmOutpostCount,
  westDrift,
} from './client/src/year/winterRoad.ts'

// 1. Test all 3 distinct opening outpost orders (Mill first, Timber first, Forge first)
// all the way to Convoy Homecoming, verifying exact replay determinism!
for (const first of ['mill', 'timber', 'forge']) {
  const g = freshRoad()
  const trace = { version: 1, base: freshRoad(), orders: [] }
  const send = (at, action) => {
    const end = g.time + 600
    while (roadIssue(g, { at, action })) {
      roadTick(g)
      assert(g.stock.food >= 0 && g.stock.logs >= 0)
      if (g.time >= end) {
        throw Error('Stalled on ' + first + ' -> ' + action + ' at ' + at + ': ' + roadIssue(g, { at, action }) + ' ' + JSON.stringify(g.stock))
      }
    }
    assert(roadApply(g, { at, action }))
    trace.orders.push({ time: g.time, at, action })
  }

  // Opening choice: break chosen drift first and carry the first load on foot!
  if (first === 'mill') {
    send(westDrift, 'break')
    send(spruceSite, 'cut')
    send(millSite, 'reopen')
    assert(!hasBarn(g))
    send(spruceSite, 'cut')
    send(spruceSite, 'shed')
    send(iceSite, 'shanty')
    send(barnSite, 'barn')
    send(centerDrift, 'break')
    send(timberSite, 'reopen')
    send(eastDrift, 'break')
    send(forgeSite, 'reopen')
  } else if (first === 'timber') {
    send(centerDrift, 'break')
    send(iceSite, 'fish')
    send(timberSite, 'reopen')
    send(spruceSite, 'shed')
    send(iceSite, 'shanty')
    send(barnSite, 'barn')
    send(westDrift, 'break')
    send(millSite, 'reopen')
    send(eastDrift, 'break')
    send(forgeSite, 'reopen')
  } else {
    send(eastDrift, 'break')
    send(spruceSite, 'cut')
    send(iceSite, 'fish')
    send(forgeSite, 'reopen')
    // Wait until Forge reopens so Sled barn gets the 4-log Iron Runners discount!
    while (!g.outposts.forge.open) roadTick(g)
    assert.equal(roadPrice(g, barnSite, 'barn').logs, 4)
    send(barnSite, 'barn')
    send(spruceSite, 'cut')
    send(spruceSite, 'cut')
    send(spruceSite, 'shed')
    send(iceSite, 'shanty')
    send(westDrift, 'break')
    send(millSite, 'reopen')
    send(centerDrift, 'break')
    send(timberSite, 'reopen')
  }

  // Clear High Pass with 4 hands, then lead Convoy home!
  send(passSite, 'clearPass')
  while (!g.passCleared) roadTick(g)
  // Top up any outpost if needed, wait until convoy ready.
  while (!roadConvoyReady(g) && g.time < 900) {
    if (g.stock.food < 12 && !roadIssue(g, { at: iceSite, action: 'fish' })) send(iceSite, 'fish')
    if (g.stock.logs < 8 && !roadIssue(g, { at: spruceSite, action: 'cut' })) send(spruceSite, 'cut')
    roadTick(g)
  }
  const preview = roadConvoyPreview(g)
  assert(preview, 'Expected valid convoy preview for ' + first)
  send(passSite, 'convoy')
  assert.equal(g.firstOutpost, first)
  assert.equal(openOutpostCount(g), 3)
  assert.equal(warmOutpostCount(g), 3)
  assert.equal(totalPopulation(g), 10)
  assert(g.celebrated > 0)
  assert.deepEqual(roadReplay(trace, g.time), g)
  console.log('PASS route', first, 'first -> convoy home at', g.celebrated, 's, stores left:', g.stock)
}

// 2. Verify Missed Delivery -> Visible Cold Predicament -> Hand Tethered -> Relief Recovery!
{
  const g = freshRoad()
  assert(roadApply(g, { at: westDrift, action: 'break' }))
  roadAdvance(g, 45)
  assert(g.plots[westDrift].cleared)
  assert(roadApply(g, { at: millSite, action: 'reopen' }))
  while (!g.outposts.mill.open) roadTick(g)
  assert.equal(g.outposts.mill.warmth, 3)
  assert.equal(totalPopulation(g), 6)
  assert.equal(tetheredCount(g), 0)
  assert.equal(roadAvailable(g), 6)

  // Let 3 cold turns pass without relieving Creek mill (keep Relay Post fed so only outpost cools).
  g.stock.food = 40
  g.stock.logs = 40
  while (!g.outposts.mill.tethered && g.time < 300) roadTick(g)
  assert.equal(g.outposts.mill.warmth, 0)
  assert.equal(g.outposts.mill.tethered, true)
  assert.equal(tetheredCount(g), 1)
  assert.equal(g.coldEvents, 1)
  // 1 hand stays home tending the cold stove -> 5 free hands instead of 6!
  assert.equal(roadAvailable(g), 5)
  assert.match(roadNextStep(g).label, /Relieve cold outpost · Creek mill/)

  // Now relieve the cold outpost and verify full recovery!
  assert(roadApply(g, { at: millSite, action: 'resupply' }))
  while (g.outposts.mill.tethered) roadTick(g)
  assert.equal(g.outposts.mill.warmth, 3)
  assert.equal(tetheredCount(g), 0)
  assert.equal(g.coldRecoveries, 1)
  assert.equal(roadAvailable(g), 6)
  console.log('PASS missed delivery -> cold outpost predicament (tethered hand) -> relief recovery')
}

// 3. Verify Sled Barn Auto-sled patrol & Relay Post reserve protection!
{
  const g = freshRoad()
  g.plots[westDrift].cleared = true
  g.plots[barnSite].building = 'barn'
  g.plots[barnSite].autoSled = true
  g.outposts.mill = { kind: 'mill', open: true, warmth: 1, tethered: false }

  // When stock is right at Relay Post reserve (5 food, 2 logs), Auto-sled does NOT starve Relay Post for warmth=1.
  g.stock = { food: 5, logs: 2 }
  roadTick(g)
  assert(!g.jobs.some(j => j.sled), 'Auto-sled must protect Relay Post reserve for warmth=1')

  // With spare stock above reserve, Auto-sled immediately dispatches!
  g.stock = { food: 10, logs: 6 }
  roadTick(g)
  const sledJob = g.jobs.find(j => j.sled)
  assert(sledJob && sledJob.at === millSite)
  roadAdvance(g, 2 * sledJob.walk + sledJob.work)
  assert.equal(g.outposts.mill.warmth, 3)

  // Toggle Auto-sled off -> no auto dispatch.
  assert(roadApply(g, { at: barnSite, action: 'stopSled' }))
  g.outposts.mill.warmth = 1
  roadTick(g)
  assert(!g.jobs.some(j => j.sled))
  console.log('PASS Auto-sled patrol, Relay Post reserve protection, and manual toggle')
}

// 4. Verify 4-hand High Pass booking, cancellation & full refund!
{
  const g = freshRoad()
  g.plots[centerDrift].cleared = true
  g.stock = { food: 20, logs: 10 }
  // Tie up 2 of 4 hands so High Pass books (2 free < 4 needed).
  assert(roadApply(g, { at: spruceSite, action: 'cut' }))
  assert(roadApply(g, { at: iceSite, action: 'fish' }))
  assert.equal(roadAvailable(g), 2)
  assert(roadApply(g, { at: passSite, action: 'clearPass' }))
  assert.equal(g.passBooked, true)
  assert.equal(g.stock.logs, 4)

  // Cancel while booked -> full 6-log refund!
  const canceled = structuredClone(g)
  assert(roadApply(canceled, { at: passSite, action: 'cancel' }))
  assert(!canceled.passBooked)
  assert.equal(canceled.stock.logs, 10)

  // Let the 2 workers return -> all 4 launch on High Pass automatically!
  roadAdvance(g, 40)
  assert(!g.passBooked)
  assert.equal(g.jobs.filter(j => j.at === passSite).length, 4)
  // Cancel mid-work -> full 6-log refund and zero pass jobs left!
  const midway = structuredClone(g)
  assert(roadApply(midway, { at: passSite, action: 'cancel' }))
  assert.equal(midway.stock.logs, g.stock.logs + 6)
  assert.equal(midway.jobs.filter(j => j.at === passSite).length, 0)
  console.log('PASS 4-hand High Pass booking, auto-launch, and full refund on cancel')
}

// 5. Verify Forge Iron Runners speed & relief discount!
{
  const g = freshRoad()
  g.plots[eastDrift].cleared = true
  g.plots[barnSite].building = 'barn'
  assert.deepEqual(roadPrice(g, millSite, 'resupply'), { food: 2, logs: 2 })
  g.outposts.forge = { kind: 'forge', open: true, warmth: 3, tethered: false }
  assert(ironRunners(g))
  assert.deepEqual(roadPrice(g, millSite, 'resupply'), { food: 2, logs: 1 })
  console.log('PASS Forge iron runners relief discount')
}

// 6. 30 exploratory randomized runs verifying invariants (no negative stock, no duplicate worker IDs, valid replay)!
for (let seed = 1; seed <= 30; seed++) {
  let n = seed
  const pick = size => ((n = (Math.imul(1664525, n) + 1013904223) >>> 0) % size)
  const g = freshRoad()
  const trace = { version: 1, base: freshRoad(), orders: [] }
  for (let t = 0; t < 480; t++) {
    if (t % 5 === 0) {
      const legal = roadSites
        .flatMap((_, at) => roadOptions(g, at).map(action => ({ at, action })))
        .filter(o => !roadIssue(g, o) && o.action !== 'cancel')
      if (legal.length) {
        const move = legal[pick(legal.length)]
        assert(roadApply(g, move))
        trace.orders.push({ time: g.time, ...move })
      }
    }
    roadTick(g)
    assert.equal(new Set(g.jobs.map(j => j.id)).size, g.jobs.length)
    assert(g.stock.food >= 0 && g.stock.logs >= 0)
    assert(Number.isInteger(g.stock.food) && Number.isInteger(g.stock.logs))
  }
  assert.deepEqual(roadReplay(trace, g.time), g)
}
console.log('PASS 30 exploratory winter-road runs & exact replay determinism')
