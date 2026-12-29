import assert from 'node:assert/strict'
import {
  barnSite,
  centerDrift,
  convoySafe,
  eastDrift,
  forgeSite,
  freshRoad,
  hasBarn,
  hauledCount,
  iceSite,
  ironRunners,
  maxBreakCrews,
  millSite,
  openOutpostCount,
  outpostRisks,
  passSite,
  roadActionDuration,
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
  sledCommitWarning,
  sledStatus,
  spruceSite,
  tetheredCount,
  timberSite,
  totalPopulation,
  warmOutpostCount,
  westDrift,
} from './client/src/year/winterRoad.ts'

// 0. Castor's Round 33 Challenger: Aggressive parallel opening at t=0 CANNOT bypass the 3-way choice!
{
  const g = freshRoad()
  // Concurrent gathering stays allowed alongside 1 trail crew!
  assert(roadApply(g, { at: westDrift, action: 'break' }))
  assert(roadApply(g, { at: spruceSite, action: 'cut' }))
  assert(roadApply(g, { at: iceSite, action: 'fish' }))
  // Breaking a second drift simultaneously at t=0 is blocked until Timber camp opens!
  assert.equal(roadIssue(g, { at: centerDrift, action: 'break' }), 'Trail gear in use · open Timber camp for 2')
  assert.equal(roadIssue(g, { at: eastDrift, action: 'break' }), 'Trail gear in use · open Timber camp for 2')
  // Full round-trip duration matches actual job ticks!
  const breakJob = g.jobs.find(j => j.at === westDrift)
  assert.equal(roadActionDuration(freshRoad(), westDrift, 'break'), 2 * breakJob.walk + breakJob.work)

  // Aggressive parallel rush challenger (no sheds/shanties, optimal Timber-first parallel race):
  // Proves even aggressive optimal play MUST earn the sled early, run all 3 sled hauls, and navigate cold turns!
  const rush = freshRoad()
  const rushOrder = (at, action) => {
    while (roadIssue(rush, { at, action }) && rush.time < 500) {
      if (rush.stock.food < 10 && !roadIssue(rush, { at: iceSite, action: 'fish' })) roadApply(rush, { at: iceSite, action: 'fish' })
      if (rush.stock.logs < 10 && !roadIssue(rush, { at: spruceSite, action: 'cut' })) roadApply(rush, { at: spruceSite, action: 'cut' })
      roadTick(rush)
    }
    assert(roadApply(rush, { at, action }), 'rush failed on ' + action + ' at ' + at)
  }
  rushOrder(centerDrift, 'break')
  rushOrder(spruceSite, 'cut')
  rushOrder(iceSite, 'fish')
  rushOrder(timberSite, 'reopen')
  while (!rush.outposts.timber.open) roadTick(rush)
  rushOrder(westDrift, 'break')
  rushOrder(eastDrift, 'break')
  rushOrder(barnSite, 'barn')
  rushOrder(millSite, 'reopen')
  rushOrder(forgeSite, 'reopen')
  rushOrder(timberSite, 'haul')
  rushOrder(millSite, 'haul')
  rushOrder(forgeSite, 'haul')
  rushOrder(passSite, 'clearPass')
  while (!rush.passCleared) roadTick(rush)
  while (!roadConvoyReady(rush) && rush.time < 500) {
    for (const s of [millSite, timberSite, forgeSite]) {
      const k = roadSites[s].outpost
      if (rush.outposts[k].warmth === 0 && !roadIssue(rush, { at: s, action: 'resupply' })) roadApply(rush, { at: s, action: 'resupply' })
    }
    if (rush.stock.food < 10 && !roadIssue(rush, { at: iceSite, action: 'fish' })) roadApply(rush, { at: iceSite, action: 'fish' })
    if (rush.stock.logs < 6 && !roadIssue(rush, { at: spruceSite, action: 'cut' })) roadApply(rush, { at: spruceSite, action: 'cut' })
    roadTick(rush)
  }
  const rushPreview = roadConvoyPreview(rush)
  assert(rushPreview)
  assert(roadApply(rush, { at: passSite, action: 'convoy' }))
  assert.equal(hauledCount(rush), 3)
  assert.equal(openOutpostCount(rush), 3)
  assert(rush.passCleared && hasBarn(rush))
  console.log('PASS Round 33 parallel-bypass challenger blocked; earned aggressive rush finishes at', rush.celebrated, 's across', rush.turns, 'cold turns, safe:', convoySafe(rushPreview))
}

// 0b. Castor's Round 34 Exact 290s / 298s Repro: Endangered hearths & late sleds MUST be warned!
{
  const g = freshRoad()
  const orders = [
    [1, eastDrift, 'break'],
    [1, spruceSite, 'cut'],
    [1, iceSite, 'fish'],
    [33, forgeSite, 'reopen'],
    [33, centerDrift, 'break'],
    [33, spruceSite, 'cut'],
    [33, iceSite, 'fish'],
    [65, barnSite, 'barn'],
    [150, iceSite, 'fish'],
    [150, spruceSite, 'cut'],
    [150, westDrift, 'break'],
    [176, iceSite, 'fish'],
    [176, spruceSite, 'cut'],
    [194, forgeSite, 'haul'],
    [200, spruceSite, 'cut'],
    [200, iceSite, 'fish'],
    [212, millSite, 'reopen'],
    [226, timberSite, 'reopen'],
    [226, iceSite, 'shanty'],
    [238, timberSite, 'haul'],
    [254, passSite, 'clearPass'],
    [254, millSite, 'haul'],
  ]
  for (const [t, at, action] of orders) {
    if (g.time < t) roadAdvance(g, t - g.time)
    assert(roadApply(g, { at, action }), 'Repro order failed at ' + t + ' ' + action + ' ' + roadIssue(g, { at, action }))
  }
  roadAdvance(g, 290 - g.time)
  // At 290s: Forge is at warmth 1 with NO sled arriving before 300s (Timber auto-sled is busy).
  assert.equal(g.outposts.forge.warmth, 1)
  assert(roadConvoyReady(g))
  const p290 = roadConvoyPreview(g)
  assert(p290, 'Expected convoy preview at 290s')
  assert.deepEqual(p290.coldOutposts, ['Forge bend'])
  assert.equal(p290.coldIn, 10)
  assert.equal(convoySafe(p290), false, 'Departure at 290s MUST NOT report green/safe when Forge freezes in 10s!')
  // Launching at 290s is still allowed (player may accept risk), and forecast matches reality 10s later.
  const launched = structuredClone(g)
  assert(roadApply(launched, { at: passSite, action: 'convoy' }))
  assert.deepEqual(launched.convoyStores.coldOutposts, ['Forge bend'])
  roadAdvance(launched, 10)
  assert.equal(launched.outposts.forge.warmth, 0)

  // Advance to 298s: Auto-sled has departed for Forge, but arrives AFTER 300s -> flagged as LATE!
  roadAdvance(g, 8)
  const sled298 = sledStatus(g)
  assert(sled298.busy && sled298.target === 'Forge bend' && sled298.isRelief)
  assert.equal(sled298.landsBeforeCold, false)
  const forgeRisk = outpostRisks(g).find(r => r.kind === 'forge')
  assert.equal(forgeRisk?.status, 'late')
  const p298 = roadConvoyPreview(g)
  assert(p298 && p298.shortage === 'food' && p298.coldOutposts?.includes('Forge bend'))
  assert.equal(convoySafe(p298), false)

  // Verify pre-dispatch sled warning when committing the lone sled leaves another warmth=1 outpost uncovered!
  const warnCase = freshRoad()
  warnCase.time = 40 // 10s until cold!
  warnCase.plots[barnSite].building = 'barn'
  warnCase.plots[westDrift].cleared = true
  warnCase.plots[eastDrift].cleared = true
  warnCase.outposts.mill = { kind: 'mill', open: true, hauled: false, warmth: 2, tethered: false }
  warnCase.outposts.forge = { kind: 'forge', open: true, hauled: true, warmth: 1, tethered: false }
  assert.match(sledCommitWarning(warnCase, millSite, 'haul') || '', /Forge bend cold in 10s/)
  assert.match(sledCommitWarning(warnCase, forgeSite, 'resupply') || '', /Late for cold/)
  console.log('PASS Castor 290s/298s repro: Forge cold warning, late sled detection, and pre-dispatch commit warning')
}

// 1. Test all 3 distinct opening outpost orders (Mill first, Timber first, Forge first)
// all the way through sled hauls, High pass, and Convoy Homecoming with exact replay!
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

  // Concurrent early gathering + chosen first drift!
  if (first === 'mill') {
    send(westDrift, 'break')
    send(spruceSite, 'cut')
    send(iceSite, 'fish')
    send(millSite, 'reopen')
    assert(!hasBarn(g))
    assert.equal(roadIssue(g, { at: millSite, action: 'haul' }), 'Choose another site.') // still opening
    while (!g.outposts.mill.open) roadTick(g)
    // Sled barn is required to haul Mill's flour crates!
    assert.equal(roadIssue(g, { at: millSite, action: 'haul' }), 'Build the sled barn first')
    send(spruceSite, 'cut')
    send(spruceSite, 'shed')
    send(iceSite, 'shanty')
    send(barnSite, 'barn')
    send(millSite, 'haul')
    send(centerDrift, 'break')
    send(timberSite, 'reopen')
    send(timberSite, 'haul')
    send(eastDrift, 'break')
    send(forgeSite, 'reopen')
    send(forgeSite, 'haul')
  } else if (first === 'timber') {
    send(centerDrift, 'break')
    send(spruceSite, 'cut')
    send(iceSite, 'fish')
    send(timberSite, 'reopen')
    while (!g.outposts.timber.open) roadTick(g)
    // Timber camp unlocks 2 concurrent trail crews!
    assert.equal(maxBreakCrews(g), 2)
    send(westDrift, 'break')
    send(eastDrift, 'break')
    send(spruceSite, 'shed')
    send(iceSite, 'shanty')
    send(barnSite, 'barn')
    send(timberSite, 'haul')
    send(millSite, 'reopen')
    send(forgeSite, 'reopen')
    send(millSite, 'haul')
    send(forgeSite, 'haul')
  } else {
    send(eastDrift, 'break')
    send(spruceSite, 'cut')
    send(iceSite, 'fish')
    send(forgeSite, 'reopen')
    while (!g.outposts.forge.open) roadTick(g)
    // Forge grants the 4-log Iron Runners barn discount + 2 sled logs!
    assert.equal(roadPrice(g, barnSite, 'barn').logs, 4)
    send(spruceSite, 'cut')
    send(barnSite, 'barn')
    send(spruceSite, 'cut')
    send(spruceSite, 'shed')
    send(iceSite, 'shanty')
    send(forgeSite, 'haul')
    send(westDrift, 'break')
    send(millSite, 'reopen')
    send(centerDrift, 'break')
    send(timberSite, 'reopen')
    send(millSite, 'haul')
    send(timberSite, 'haul')
  }

  // Pass stakes from Timber camp are required before High pass!
  send(passSite, 'clearPass')
  while (!g.passCleared) roadTick(g)
  while (!roadConvoyReady(g) && g.time < 900) {
    if (g.stock.food < 10 && !roadIssue(g, { at: iceSite, action: 'fish' })) send(iceSite, 'fish')
    if (g.stock.logs < 6 && !roadIssue(g, { at: spruceSite, action: 'cut' })) send(spruceSite, 'cut')
    for (const s of [millSite, timberSite, forgeSite]) {
      const k = roadSites[s].outpost
      if (g.outposts[k].warmth === 0 && !roadIssue(g, { at: s, action: 'resupply' })) send(s, 'resupply')
    }
    roadTick(g)
  }
  const preview = roadConvoyPreview(g)
  assert(preview, 'Expected valid convoy preview for ' + first)
  send(passSite, 'convoy')
  assert.equal(g.firstOutpost, first)
  assert.equal(openOutpostCount(g), 3)
  assert.equal(hauledCount(g), 3)
  assert.equal(warmOutpostCount(g), 3)
  assert.equal(totalPopulation(g), 10)
  assert(g.celebrated > 0)
  assert.deepEqual(roadReplay(trace, g.time), g)
  console.log('PASS route', first, 'first -> convoy home at', g.celebrated, 's, cold snaps:', g.coldEvents, 'stores:', g.stock)
}

// 2. Verify First-Dispatched Credit + Cancel Reset!
{
  const g = freshRoad()
  g.plots[westDrift].cleared = true
  g.plots[centerDrift].cleared = true
  g.stock = { food: 10, logs: 10 }
  // Dispatch West first, then Center (which is closer!) — West keeps credit!
  assert(roadApply(g, { at: millSite, action: 'reopen' }))
  assert.equal(g.firstOutpost, 'mill')
  const canceled = structuredClone(g)
  assert(roadApply(canceled, { at: millSite, action: 'cancel' }))
  assert.equal(canceled.firstOutpost, undefined)
  assert(roadApply(g, { at: timberSite, action: 'reopen' }))
  roadAdvance(g, 45)
  assert.equal(g.firstOutpost, 'mill')
  console.log('PASS first-dispatched outpost credit & cancel reset')
}

// 3. Verify Missed Delivery -> Visible Cold Predicament (after 2 cold turns from 2/3) -> Tethered Hand -> Recovery!
{
  const g = freshRoad()
  g.stock = { food: 20, logs: 20 }
  assert(roadApply(g, { at: westDrift, action: 'break' }))
  roadAdvance(g, 45)
  assert(roadApply(g, { at: millSite, action: 'reopen' }))
  while (!g.outposts.mill.open) roadTick(g)
  assert.equal(g.outposts.mill.warmth, 2) // Opens at 2/3 so warmth cycle hits mid-run!
  assert.equal(totalPopulation(g), 6)
  assert.equal(tetheredCount(g), 0)
  assert.equal(roadAvailable(g), 6)

  g.stock.food = 40
  g.stock.logs = 40
  while (!g.outposts.mill.tethered && g.time < 220) roadTick(g)
  assert.equal(g.outposts.mill.warmth, 0)
  assert.equal(g.outposts.mill.tethered, true)
  assert.equal(tetheredCount(g), 1)
  assert.equal(g.coldEvents, 1)
  assert.equal(roadAvailable(g), 5)
  assert.match(roadNextStep(g).label, /Relieve cold outpost · Creek mill/)
  // Cannot haul cargo while outpost is cold!
  g.plots[barnSite].building = 'barn'
  assert.equal(roadIssue(g, { at: millSite, action: 'haul' }), 'Relieve cold outpost first')

  assert(roadApply(g, { at: millSite, action: 'resupply' }))
  while (g.outposts.mill.tethered) roadTick(g)
  assert.equal(g.outposts.mill.warmth, 3)
  assert.equal(tetheredCount(g), 0)
  assert.equal(g.coldRecoveries, 1)
  assert.equal(roadAvailable(g), 6)
  console.log('PASS 2-turn warmth decay -> cold outpost blocks haul & tethers hand -> relief recovery')
}

// 4. Verify Sled Barn Auto-sled patrol & Relay Post reserve protection!
{
  const g = freshRoad()
  g.plots[westDrift].cleared = true
  g.plots[barnSite].building = 'barn'
  g.plots[barnSite].autoSled = true
  g.outposts.mill = { kind: 'mill', open: true, hauled: false, warmth: 1, tethered: false }

  g.stock = { food: 5, logs: 2 }
  roadTick(g)
  assert(!g.jobs.some(j => j.sled), 'Auto-sled must protect Relay Post reserve for warmth=1')

  g.stock = { food: 10, logs: 6 }
  roadTick(g)
  const sledJob = g.jobs.find(j => j.sled)
  assert(sledJob && sledJob.at === millSite)
  roadAdvance(g, 2 * sledJob.walk + sledJob.work)
  assert.equal(g.outposts.mill.warmth, 3)

  assert(roadApply(g, { at: barnSite, action: 'stopSled' }))
  g.outposts.mill.warmth = 1
  roadTick(g)
  assert(!g.jobs.some(j => j.sled))
  console.log('PASS Auto-sled patrol, Relay Post reserve protection, and manual toggle')
}

// 5. Verify 4-hand High Pass booking, cancellation & full refund (and pass stakes prerequisite)!
{
  const g = freshRoad()
  g.plots[centerDrift].cleared = true
  g.stock = { food: 20, logs: 10 }
  assert.equal(roadIssue(g, { at: passSite, action: 'clearPass' }), 'Haul pass stakes from Timber camp first')
  g.outposts.timber.hauled = true
  assert(roadApply(g, { at: spruceSite, action: 'cut' }))
  assert(roadApply(g, { at: iceSite, action: 'fish' }))
  assert.equal(roadAvailable(g), 2)
  assert(roadApply(g, { at: passSite, action: 'clearPass' }))
  assert.equal(g.passBooked, true)
  assert.equal(g.stock.logs, 6)

  const canceled = structuredClone(g)
  assert(roadApply(canceled, { at: passSite, action: 'cancel' }))
  assert(!canceled.passBooked)
  assert.equal(canceled.stock.logs, 10)

  roadAdvance(g, 40)
  assert(!g.passBooked)
  assert.equal(g.jobs.filter(j => j.at === passSite).length, 4)
  const midway = structuredClone(g)
  assert(roadApply(midway, { at: passSite, action: 'cancel' }))
  assert.equal(midway.stock.logs, g.stock.logs + 4)
  assert.equal(midway.jobs.filter(j => j.at === passSite).length, 0)
  console.log('PASS High pass stakes gate, 4-hand booking, auto-launch, and full refund on cancel')
}

// 6. Verify Forge Iron Runners relief discount!
{
  const g = freshRoad()
  g.plots[eastDrift].cleared = true
  g.plots[barnSite].building = 'barn'
  assert.deepEqual(roadPrice(g, millSite, 'resupply'), { food: 2, logs: 2 })
  g.outposts.forge = { kind: 'forge', open: true, hauled: false, warmth: 2, tethered: false }
  assert(ironRunners(g))
  assert.deepEqual(roadPrice(g, millSite, 'resupply'), { food: 2, logs: 1 })
  console.log('PASS Forge iron runners relief discount')
}

// 7. 30 exploratory randomized runs verifying invariants & exact replay!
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
