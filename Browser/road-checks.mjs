import assert from 'node:assert/strict'
import {
  activeWorkerIds,
  autoSledPlan,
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
  heatAdvice,
  nextCold,
  requiredPosts,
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
  roadGatherRest,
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

  assert(!roadApply(g,{at:passSite, action:'ride'}))
  assert(!roadApply(g,{at:passSite, action:'convoy'}))
}

// Verify the work rates players compare before upgrading either gathering site.
for (const [at, action, plan] of [[iceSite, 'fish', 'shanty'], [spruceSite, 'cut', 'shed']]) {
  const g = freshRoad()
  assert(roadApply(g, { at: iceSite, action: 'fish' }))
  assert(roadApply(g, { at: spruceSite, action: 'cut' }))
  const trip = roadActionDuration(g, at, action)
  roadAdvance(g, trip)
  assert(roadOptions(g, at).includes(action))
  assert(roadApply(g, { at, action: plan }))
  roadAdvance(g, roadActionDuration(g, at, plan))
  const deliveries = []
  for (let i = 0; i < 2 * trip + roadGatherRest; i++) {
    const job = g.jobs.find(j => j.at === at && j.kind === 'auto')
    roadTick(g)
    if (job && !g.jobs.includes(job)) deliveries.push(g.time)
  }
  assert.equal(deliveries.length, 2)
  assert.equal(deliveries[1] - deliveries[0], trip + roadGatherRest)
}

// The same guides and opening can sustain two different rescues.
// Use only ordinary orders. Never visit the third family.
for (const plan of ['walk', 'ride']) {
  const g = freshRoad()
  const trace = {version:1, base:freshRoad(), orders:[]}
  const send = (at, action) => {
    assert(roadApply(g, {at,action}), [g.time, action, roadIssue(g,{at,action}),JSON.stringify(g.stock)].join(' '))
    trace.orders.push({time:g.time, at, action})
  }
  const walk = plan === 'walk'
  const partner = walk ? millSite : forgeSite
  const kind = walk ? 'mill' : 'forge'
  const other = walk ? 'ride' : 'walk'
  const drift = walk ? westDrift : eastDrift
  let sent = false
  for (let t=0;t<650 && !g.celebrated;t++) {
    const attempt = (at, action) => {
      if (!roadIssue(g,{at,action})) { send(at,action); return true }
      return false
    }
    if (!g.outposts.timber.open) {
      attempt(centerDrift,'break')
      attempt(timberSite,'reopen')
    } else {
      if (!g.plan) {
        send(passSite,other)
        send(passSite,plan)
        assert(!attempt(passSite,'clearPass'))
        assert.equal(maxBreakCrews(g),2)
      }
      attempt(drift,'break')
      attempt(partner,'reopen')
      if (!walk && g.outposts.forge.open) {
        assert.equal(roadPrice(g,barnSite,'barn').logs,4)
        if (!hasBarn(g)) assert(!attempt(partner,'haul'))
        attempt(barnSite,'barn')
      }
      for(const o of requiredPosts(g)) {
        if (o.open && o.warmth<=1) attempt(o.kind==='timber'?timberSite:partner,'resupply')
      }
      attempt(partner,'haul')
      if (!sent && attempt(passSite,'clearPass')) {
        sent=true
        assert(!attempt(passSite,other))
        const crew=g.jobs.filter(j=>j.at===passSite)
        assert.equal(crew.length,walk?6:2)
        assert.equal(crew.filter(j=>j.sled).length,walk?0:1)
        assert(!attempt(passSite,'convoy'))
      }
      if (roadConvoyReady(g)) {
        const preview=roadConvoyPreview(g)
        send(passSite,'convoy')
        assert.deepEqual(preview,g.convoyStores)
        const night=structuredClone(g)
        roadAdvance(night,50-night.time%50)
        assert.equal(convoySafe(preview),!night.hunger && !night.cold && !tetheredCount(night))
        break
      }
    }
    if(g.stock.food<14) attempt(iceSite,'fish')
    if(g.stock.logs<14) attempt(spruceSite,'cut')
    if (g.time % 50 === 49) {
      const f=nextCold(g)
      roadTick(g)
      assert.deepEqual(f.stock,g.stock)
      assert.deepEqual(f.aid,g.lastAid)
    } else roadTick(g)
    assert(g.jobs.filter(j=>j.sled).length<=1)
  }
  assert(g.celebrated,JSON.stringify(g))
  assert.equal(g.plan,plan)
  assert.equal(g.plots[walk?eastDrift:westDrift].cleared,undefined)
  assert.equal(hasBarn(g),!walk)
  assert(g.outposts[kind].hauled && g.passCleared && sent)
  assert.equal(totalPopulation(g),8)
  assert.deepEqual(roadReplay(trace,g.time),g)
  const arrival=structuredClone(g.arrival)
  if (!walk) send(barnSite,'stopSled')
  roadAdvance(g,200)
  assert(g.coldEvents>arrival.freezes)
  assert.deepEqual(g.arrival,arrival)
  assert.deepEqual(roadReplay(trace,g.time),g)
  console.log('PASS',plan,'rescued at',g.celebrated,'without the other trail, replay and stable arrival')
}

// One legal run where a new family supplies food before the next meal.
{
  const g=freshRoad()
  for (const [at,action] of [[westDrift,'break'],[spruceSite,'cut'],[iceSite,'fish']]) assert(roadApply(g,{at,action}))
  roadAdvance(g,51)
  assert(roadApply(g,{at:millSite,action:'reopen'}))
  const f=nextCold(g)
  assert.equal(f.need.turnFood,5)
  assert.equal(f.aid.food,4)
  roadAdvance(g,49)
  assert.deepEqual(f.stock,g.stock)
  assert.equal(g.stock.food,10)
}

// One sled is already on its way to a household when departure is considered.
{
  const g=freshRoad()
  g.time=40
  g.stock={food:12,logs:15}
  g.plan='walk'
  g.passCleared=true
  g.plots[centerDrift].cleared=g.plots[westDrift].cleared=g.plots[eastDrift].cleared=true
  g.plots[barnSite].building='barn'
  for (const o of Object.values(g.outposts)) Object.assign(o,{open:true, warmth:o.kind==='forge'?1:3,hauled:o.kind!=='forge'})
  assert.match(sledCommitWarning(g,forgeSite,'resupply'),/Late for cold/)
  assert(roadApply(g,{at:forgeSite,action:'resupply'}))
  assert.equal(sledStatus(g).landsBeforeCold,false)
  assert.equal(outpostRisks(g)[0].status,'late')
  const before=structuredClone(g)
  const preview=roadConvoyPreview(g)
  assert.deepEqual(before,g)
  assert(!convoySafe(preview))
  assert.deepEqual(preview.coldOutposts,['Forge bend'])
  assert.equal(heatAdvice(g).target,undefined)
  assert.match(heatAdvice(g).warning,/Forge bend · relief in .*late/)
  assert(roadApply(g,{at:passSite,action:'convoy'}))
  roadAdvance(g,10)
  assert.equal(g.outposts.forge.warmth,0)
  assert.equal(heatAdvice(g).target,undefined)
  assert.match(heatAdvice(g).warning,/Forge bend · relief in/)
  g.outposts.mill.warmth=1
  assert.equal(heatAdvice(g).target.site,millSite)
  assert.match(heatAdvice(g).warning,/Creek mill cold in 50s · Forge bend · relief in/)
  console.log('PASS late sled, departure warning and optional cold household')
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
  assert.equal(roadNextStep(g).at, centerDrift)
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
  assert.deepEqual(autoSledPlan(g)?.wait, { reason: 'reserve', site: millSite, name: 'Creek mill', food: 7, logs: 4 })
  roadTick(g)
  assert(!g.jobs.some(j => j.sled), 'Auto-sled must protect Relay Post reserve for warmth=1')

  // Cold outpost (warmth=0) drops the Relay reserve and reports direct resupply cost when short.
  g.outposts.mill.warmth = 0
  g.stock = { food: 1, logs: 2 }
  assert.deepEqual(autoSledPlan(g)?.wait, { reason: 'cost', site: millSite, name: 'Creek mill', food: 2, logs: 2 })
  g.outposts.mill.warmth = 1

  // Relay relief and booked High pass crew take priority over auto-sled.
  g.hunger = 1
  assert.equal(autoSledPlan(g)?.wait?.reason, 'relay')
  g.hunger = 0
  g.passBooked = true
  assert.equal(autoSledPlan(g)?.wait?.reason, 'pass')
  delete g.passBooked

  g.stock = { food: 10, logs: 6 }
  assert.equal(autoSledPlan(g)?.wait, undefined)
  roadTick(g)
  const sledJob = g.jobs.find(j => j.sled)
  assert(sledJob && sledJob.at === millSite)
  roadAdvance(g, 2 * sledJob.walk + sledJob.work)
  assert.equal(g.outposts.mill.warmth, 3)
  assert.equal(autoSledPlan(g), undefined)

  assert(roadApply(g, { at: barnSite, action: 'stopSled' }))
  g.outposts.mill.warmth = 1
  roadTick(g)
  assert(!g.jobs.some(j => j.sled))
  console.log('PASS Auto-sled patrol, Relay Post reserve protection, and manual toggle')
}

// A reserved walking party must release the whole provision cost on cancellation.
{
  const g=freshRoad()
  g.plots[centerDrift].cleared=true
  g.stock={food:20,logs:10}
  for(const o of [g.outposts.timber,g.outposts.mill]) Object.assign(o,{open:true, warmth:3, hauled:true})
  assert(roadApply(g,{at:passSite,action:'walk'}))
  for (const [at,action] of [[spruceSite,'cut'],[iceSite,'fish'],[barnSite,'barn']]) assert(roadApply(g,{at,action}))
  const before=structuredClone(g.stock)
  assert(roadApply(g,{at:passSite,action:'clearPass'}))
  assert(g.passBooked)
  const canceled=structuredClone(g)
  assert(roadApply(canceled,{at:passSite,action:'cancel'}))
  assert.deepEqual(canceled.stock,before)
  roadAdvance(g,30)
  assert(!g.passBooked)
  assert.equal(g.jobs.filter(j=>j.at===passSite).length,6)
  const held=structuredClone(g.stock)
  assert(roadApply(g,{at:passSite,action:'cancel'}))
  assert.deepEqual(g.stock,{food:held.food+8,logs:held.logs+2})
  assert(roadApply(g,{at:passSite,action:'ride'}))
  console.log('PASS pass crew booking, refund and pivot')
}

// 5b. A booked 'ride' pass crew must wait if the lone sled was dispatched manually while booked!
{
  const g = freshRoad()
  g.plots[centerDrift].cleared = true
  g.plots[eastDrift].cleared = true
  g.plots[barnSite].building = 'barn'
  g.stock = { food: 20, logs: 20 }
  g.outposts.timber = { kind: 'timber', open: true, hauled: true, warmth: 3, tethered: false }
  g.outposts.forge = { kind: 'forge', open: true, hauled: true, warmth: 1, tethered: false }
  assert(roadApply(g, { at: passSite, action: 'ride' }))
  // Keep 7 of 8 active hands busy so only 1 hand is free (< 2 needed for ride pass).
  for (const id of activeWorkerIds(g).slice(0, 7)) {
    g.jobs.push({ id, at: spruceSite, kind: 'manual', what: 'Cutting firewood', cost: {}, gain: {}, walk: 4, work: 4, age: 0 })
  }
  assert.equal(roadAvailable(g), 1)
  assert(roadApply(g, { at: passSite, action: 'clearPass' }))
  assert.equal(g.passBooked, true)
  // Manually send the 1 free hand with the sled to relieve Forge while pass is booked!
  assert(roadApply(g, { at: forgeSite, action: 'resupply' }))
  assert.equal(g.jobs.filter(j => j.sled).length, 1)
  // Let the 7 short jobs finish while the sled is still en route: pass crew must NOT spawn a 2nd sled!
  roadAdvance(g, 13)
  assert.equal(g.passBooked, true)
  assert.equal(g.jobs.filter(j => j.sled).length, 1)
  // Once the sled returns from Forge, the booked pass crew launches cleanly with 1 sled and 2 hands!
  roadAdvance(g, 20)
  assert(!g.passBooked)
  assert.equal(g.jobs.filter(j => j.at === passSite).length, 2)
  assert.equal(g.jobs.filter(j => j.sled).length, 1)
  console.log('PASS booked ride pass waits for lone sled (no double-sled violation)')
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
