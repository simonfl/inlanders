import assert from 'node:assert/strict'
import {
  cedarKnollSite,
  crossingSite,
  eastCoveSite,
  eastWoodsSite,
  farStoneSite,
  farWoodsSite,
  freshSeigneury,
  hearthSite,
  inviteActionFor,
  millFlatSite,
  pinePointSite,
  ridgeClearingSite,
  seigApply,
  seigBookedCount,
  seigCanOpenCrossing,
  seigClearImpact,
  seigCrossingBuilt,
  seigDay,
  seigFreezeDay,
  seigHasBonus,
  seigIssue,
  seigNeeds,
  seigNightFuel,
  seigOpening,
  seigOptions,
  seigPendingInvites,
  seigPrice,
  seigQty,
  seigRepeatOffer,
  seigReplay,
  seigSledInfo,
  seigTick,
  seigWalk,
  seigWishSource,
  seigYearLength,
  southLoamSite,
  sunTerraceSite,
  westPineSite,
} from './client/src/year/seigneury.ts'

// No workplaces or new arrivals. Every forecast up to and including freeze
// should agree with actual food spent at that population, even in year two.
for (const families of [[], ['millers'], ['millers', 'bakers']]) {
  const g = freshSeigneury()
  g.families = families
  g.stock.food = g.stock.logs = 200
  for (let year = 0; year < 2; year++) {
    const expected = g.stock.food - 6 * (1 + families.length)
    while (seigDay(g) < seigFreezeDay) {
      assert.equal(g.stock.food - seigNeeds(g).preMeals, expected, 'Meal budget at ' + g.time)
      seigTick(g)
    }
    assert.equal(g.stock.food, expected)
    while (g.time < (year + 1) * seigYearLength) {
      assert.equal(seigNeeds(g).preMeals, 0)
      seigTick(g)
    }
  }
}

// A family finishing its cottage at freeze eats that meal. Arriving one
// second later means waiting for the first cold night.
for (const offset of [0, 1]) {
  const g = freshSeigneury()
  g.time = seigFreezeDay - (2 * seigWalk(pinePointSite) + 10) + offset
  assert(seigApply(g, { at: pinePointSite, action: 'inviteVoyageurs' }))
  const expected = g.stock.food - seigNeeds(g).preMeals
  assert.equal(seigNeeds(g).preMeals, 2 - offset)
  while (g.time < seigFreezeDay) seigTick(g)
  assert.equal(g.stock.food, expected)
}

function runWithTrace() {
  const base = freshSeigneury()
  const g = structuredClone(base)
  const orders = []
  const order = (at, action) => {
    const why = seigIssue(g, { at, action })
    assert.equal(why, null, `Expected legal order (${at}, ${action}) at t=${g.time}, got: ${why}`)
    assert.equal(seigApply(g, { at, action }), true)
    orders.push({ at, action, time: g.time })
  }
  const tick = n => {
    for (let i = 0; i < n; i++) seigTick(g)
  }
  const verifyReplay = () => {
    const replayed = seigReplay({ version: 1, base, orders }, g.time)
    assert.deepEqual(replayed, g, 'Exact deterministic replay parity failed')
    assert.deepEqual(JSON.parse(JSON.stringify(g.plots)), g.plots, 'Plot fields must survive a JSON checkpoint')
  }
  return { g, order, tick, verifyReplay }
}

// Manual departure is immediate. Repeat needs one tick unless the sled is out.
{
  const { g, tick, order, verifyReplay } = runWithTrace()
  const stone = () => seigRepeatOffer(g, 'autoSledStone')
  tick(260)
  assert.match(stone().text, /3 trips/)
  tick(1)
  assert.match(stone().text, /2 trips/)
  assert.equal(seigSledInfo(g, farStoneSite).maxRunsLeft, 3)
  order(farStoneSite, 'sledStone')
  assert.match(stone().text, /2 trips/)
  order(farStoneSite, 'autoSledStone')
  tick(84)
  assert.equal(g.stock.stone, 12)
  assert.equal(seigRepeatOffer(g, 'autoSledOff'), null)
  verifyReplay()
}
{
  const { g, tick } = runWithTrace()
  tick(316)
  for (const a of ['autoSledLogs', 'autoSledStone']) assert.match(seigRepeatOffer(g, a).text, /1 trip on ice/)
  tick(1)
  assert.equal(seigIssue(g, { at: farStoneSite, action: 'sledStone' }), null)
  assert.equal(seigRepeatOffer(g, 'autoSledStone').blocked, true)
  tick(1)
  for (const a of ['autoSledLogs', 'autoSledStone']) assert.equal(seigRepeatOffer(g, a).blocked, true)
}

// 1. Pine Point contention, site wishes, and pluralization
{
  const g = freshSeigneury()
  assert.equal(seigWishSource(g, 'carpenters', pinePointSite), westPineSite)
  assert.equal(seigWishSource(g, 'voyageurs', pinePointSite), pinePointSite)
  assert.equal(seigWishSource(g, 'carpenters', cedarKnollSite), -1, 'Cedar Knoll is exposed, not a wood-wish match')
  assert.equal(seigWishSource(g, 'carpenters', ridgeClearingSite), eastWoodsSite)
  assert.equal(seigWishSource(g, 'millers', millFlatSite) >= 0, true)
  assert.equal(seigWishSource(g, 'bakers', sunTerraceSite), southLoamSite)
  assert.equal(seigQty(1, 'cedar sleds'), '1 cedar sled')
  assert.equal(seigQty(2, 'stone sleds'), '2 stone sleds')
}

// 2. Regression: 3/2 concurrent invites bug + concurrent t=0 pricing + cancel frees slot & price
{
  const { g, order, tick, verifyReplay } = runWithTrace()
  // Real legal trace reproducing Castor's exact 3/2 sequence (zero stock cheating!)
  assert.deepEqual(seigPrice(g, 'inviteBakers'), { logs: 4, food: 4 })
  order(southLoamSite, 'inviteBakers')
  assert.equal(seigBookedCount(g), 1)
  assert.deepEqual(seigPendingInvites(g), ['bakers'])
  // Concurrent second invite MUST charge second-family price (6 logs + 6 food), NOT 4+4!
  assert.deepEqual(seigPrice(g, 'inviteCarpenters'), { logs: 6, food: 6 })
  order(eastCoveSite, 'fish')
  tick(24) // Bakers settled! Gather enough logs & food for two simultaneous invites
  order(westPineSite, 'cut')
  order(eastWoodsSite, 'cut')
  order(eastCoveSite, 'fish')
  order(pinePointSite, 'fish')
  tick(26)
  // Now confirm Carpenters (pending #2) -> third invite (Millers) MUST be blocked immediately!
  order(pinePointSite, 'inviteCarpenters')
  assert.equal(seigBookedCount(g), 2)
  assert.equal(seigIssue(g, { at: millFlatSite, action: 'inviteMillers' }), 'Two families already chosen')
  // Cancel Carpenters -> frees slot & refunds 6 logs + 6 food -> Millers now legal at 6+6!
  order(pinePointSite, 'cancel')
  assert.equal(seigBookedCount(g), 1)
  assert.deepEqual(seigPrice(g, 'inviteMillers'), { logs: 6, food: 6 })
  order(millFlatSite, 'inviteMillers')
  tick(25)
  assert.equal(g.families.length, 2)
  assert.equal(seigIssue(g, { at: pinePointSite, action: 'inviteCarpenters' }), 'Two families already chosen')
  verifyReplay()
  console.log('PASS Pending invite cap (blocks 3/2), concurrent pricing, and cancel refund')
}

// 3. Regression: Wood yard never stalls at stock === 1 (harvests last log & regrows across thaw!)
{
  const { g, order, tick, verifyReplay } = runWithTrace()
  order(westPineSite, 'yard') // stock 14 -> four 3-log runs leave stock 2 -> 5th run harvests 2 -> stock 0 -> regrows!
  tick(220)
  assert.equal(g.plots[westPineSite].stock === 0 || g.plots[westPineSite].stock >= 2, true)
  // Verify regrowth works cleanly across winter thaw too
  tick(260) // into Year 2 Spring/Summer
  assert.equal(g.plots[westPineSite].stock >= 1 || g.plots[westPineSite].next > 0, true, 'Wood yard regrew cleanly across thaw')
  assert.equal(g.stock.logs >= 10, true, 'Yard kept producing across regrowth')
  verifyReplay()
  console.log('PASS Wood yard finishes last 1-log load and regrows cleanly across thaw')
}

// 4. Regression: Hungry / unattended rescue village NEVER auto-wins; explicit Open Crossing resolves recovery!
{
  const { g, order, tick, verifyReplay } = runWithTrace()
  order(pinePointSite, 'inviteCarpenters')
  order(westPineSite, 'cut')
  tick(26)
  order(sunTerraceSite, 'inviteBakers')
  order(eastWoodsSite, 'cut')
  tick(34)
  order(westPineSite, 'cut')
  tick(180) // day 240 — no food orders, enters winter starving!
  order(farStoneSite, 'sledStone')
  tick(30)
  order(farStoneSite, 'sledStone')
  tick(30)
  order(farStoneSite, 'sledStone')
  tick(28)
  order(crossingSite, 'crossing')
  tick(92) // past thaw
  assert.equal(g.celebrated, 0, 'Hungry/hard-winter village MUST NOT auto-celebrate on rescue ticks!')
  assert.equal(g.lastHard >= 1, true)
  assert.equal(g.rescues >= 1, true)
  // Now recover deliberately & open the Crossing with 4 food + 2 logs!
  tick(40)
  order(pinePointSite, 'fish')
  if (!seigIssue(g, { at: eastCoveSite, action: 'fish' })) order(eastCoveSite, 'fish')
  if (!seigIssue(g, { at: westPineSite, action: 'cut' })) order(westPineSite, 'cut')
  tick(30)
  if (!seigIssue(g, { at: eastCoveSite, action: 'fish' })) order(eastCoveSite, 'fish')
  tick(25)
  assert.equal(seigCanOpenCrossing(g), true)
  order(crossingSite, 'openCrossing')
  assert.equal(g.celebrated > 0, true)
  assert.equal(g.arrival.warmWinter, false)
  verifyReplay()
  console.log('PASS Hungry village blocked from auto-win; deliberate Open Crossing resolves recovery')
}

// A bridge is usable after thaw even if the opening supper is short.
// Rescue hands settle the debt, but bringing in cedar still takes an order.
{
  const { g, order, tick, verifyReplay } = runWithTrace()
  const schedule = [
    [0, eastCoveSite, 'pier'],
    ...[0, 25, 50, 75].map(t => [t, westPineSite, 'cut']),
    [100, southLoamSite, 'inviteCarpenters'],
    [130, pinePointSite, 'inviteMillers'],
    ...[130, 160, 190].map(t => [t, eastWoodsSite, 'cut']),
    [200, westPineSite, 'cut'],
    [240, farStoneSite, 'autoSledStone'],
    [326, crossingSite, 'crossing'],
    [326, eastCoveSite, 'ice'],
  ]
  for (const [time, site, action] of schedule) {
    tick(time - g.time)
    order(site, action)
  }
  tick(399 - g.time)
  assert.equal(seigOpening(g), null)
  tick(1)
  assert.equal(g.cold, 3)
  assert.equal(seigOpening(g).missing, '2 food + 5 logs')
  tick(20)
  assert.equal(g.cold, 0)
  assert.equal(seigOpening(g).missing, '2 logs')
  assert.deepEqual(seigOptions(g, crossingSite), ['openCrossing'])
  assert.equal(seigCanOpenCrossing(g), false)
  assert.ok(seigIssue(g, {at: crossingSite, action: 'openCrossing'}))
  order(farWoodsSite, 'sledLogs')
  tick(27)
  assert.equal(seigOpening(g).ready, false)
  tick(1)
  assert.equal(seigOpening(g).ready, true)
  order(crossingSite, 'openCrossing')
  assert.equal(seigOpening(g), null)
  assert.equal(g.arrival.warmWinter, false)
  verifyReplay()
  console.log('PASS Far-bank cedar pays for the opening after winter rescue clears the debt')
}

// 5. Compare the same pier, two lots and sled orders with and without
// adapting the workshop and wood supply to each of the 12 invitation orders.
{
  const fams = ['carpenters', 'millers', 'bakers', 'voyageurs']
  let blindWins = 0
  for (const first of fams) for (const second of fams) {
    if (first === second) continue
    const pair = [first, second]
    for (const adapt of [false, true]) {
      const { g, order, tick, verifyReplay } = runWithTrace()
      const to = time => tick(time - g.time)
      order(eastCoveSite, 'pier')
      for (const time of [0, 25, 50, 75]) {
        to(time)
        order(westPineSite, 'cut')
      }
      to(100)
      order(cedarKnollSite, inviteActionFor(first))
      to(130)
      order(ridgeClearingSite, inviteActionFor(second))
      order(eastWoodsSite, 'cut')
      to(160)
      if (!adapt || !pair.some(id => id === 'millers' || id === 'carpenters')) order(sunTerraceSite, 'sawmill')
      order(eastWoodsSite, 'cut')
      to(190)
      order(eastWoodsSite, 'cut')
      if (adapt) {
        to(200)
        order(westPineSite, 'cut')
        if (!pair.includes('carpenters')) {
          to(218)
          order(eastWoodsSite, 'cut')
        }
      }
      to(240)
      order(farStoneSite, 'autoSledStone')
      to(326)
      order(crossingSite, 'crossing')
      to(350)
      order(farWoodsSite, 'sledLogs')
      to(400)
      verifyReplay()
      if (adapt) assert.equal(g.arrival?.warmWinter, true, pair.join(' then '))
      else if (g.arrival?.warmWinter) blindWins++
    }
  }
  assert.ok(blindWins < 12, 'One unmodified opening wins with every pair')
  console.log('PASS household plans: 12/12 warm, fixed opening ' + blindWins + '/12')
}

// 6. No-Voyageur Plan A: Carpenters (Pine Point) + Bakers (Sun Terrace) — 3 Founder sleds (3 stone loads), Warm First Thaw!
{
  const { g, order, tick, verifyReplay } = runWithTrace()
  order(pinePointSite, 'inviteCarpenters')
  tick(25)
  assert.equal(seigHasBonus(g, 'carpenters'), true)
  const imp = seigClearImpact(g, westPineSite)
  assert.equal(imp.affected.some(s => s.includes('Benoît & Luce')), true)
  assert.equal(imp.fuelDelta, 1)

  order(westPineSite, 'cut')
  order(eastCoveSite, 'fish')
  order(southLoamSite, 'field')
  tick(35)
  order(westPineSite, 'cut')
  order(eastCoveSite, 'fish')
  tick(35)
  order(sunTerraceSite, 'inviteBakers')
  tick(28)
  assert.equal(seigHasBonus(g, 'bakers'), true)
  assert.equal(seigNightFuel(g), 4)

  order(westPineSite, 'yard')
  order(eastWoodsSite, 'cut')
  tick(28)
  order(eastWoodsSite, 'cut')
  tick(28)
  order(eastWoodsSite, 'cut')
  tick(240 - g.time)
  assert.equal(g.stock.logs, 4 * seigNightFuel(g))
  // Founders' lone sled (28s): fits 3 departures in 105s thick ice (3 stone loads)!
  assert.equal(seigSledInfo(g, farStoneSite).maxRunsLeft, 3)
  order(farStoneSite, 'sledStone')
  // Verify simultaneous second sled is blocked!
  assert.equal(seigIssue(g, { at: farWoodsSite, action: 'sledLogs' }), 'Lone sled is already on the ice')
  tick(28)
  order(farStoneSite, 'sledStone')
  tick(28)
  order(farStoneSite, 'sledStone')
  tick(28)
  // 4th departure at day 324 must be blocked by thinning ice (324 + 28 > 345)!
  assert.equal(seigIssue(g, { at: farWoodsSite, action: 'sledLogs' }), 'Ice thins before return')

  order(crossingSite, 'crossing')
  tick(400 - g.time)
  assert.equal(g.celebrated, 400)
  assert.equal(g.arrival.warmWinter, true)
  assert.equal(g.stoneTrips, 3)
  assert.equal(g.woodTrips, 0)
  verifyReplay()
  console.log('PASS No-Voyageur Plan A (Carpenters Pine Point + Bakers Sun Terrace, 3 Founder sleds, warm)')
}

// 7. No-Voyageur Plan B: Millers (Mill Flat) + Bakers (Sun Terrace) — waterwheel planks -> flour, 3 Founder sleds, Warm First Thaw!
{
  const { g, order, tick, verifyReplay } = runWithTrace()
  order(millFlatSite, 'inviteMillers') // 4 logs + 4 food -> Mill Flat beside Stream Chute!
  order(southLoamSite, 'field') // 3 logs
  tick(28)
  assert.equal(seigHasBonus(g, 'millers'), true)
  order(westPineSite, 'cut')
  order(eastCoveSite, 'fish')
  tick(28)
  order(westPineSite, 'cut')
  order(eastCoveSite, 'fish')
  tick(28)
  order(eastWoodsSite, 'cut')
  order(eastCoveSite, 'fish')
  tick(28)
  order(sunTerraceSite, 'inviteBakers') // 6 logs + 6 food
  tick(28)
  assert.equal(seigHasBonus(g, 'bakers'), true)
  // The wheel made planks. Switch to flour and fell the remaining timber.
  order(millFlatSite, 'modeFlour')
  order(westPineSite, 'cut')
  order(eastWoodsSite, 'cut')
  tick(30)
  order(westPineSite, 'cut')
  order(eastWoodsSite, 'cut')
  tick(30)
  order(eastWoodsSite, 'cut')
  tick(240 - g.time)
  // 3 Founder sleds (3 stone loads) via Repeat-sled scheduling!
  order(farStoneSite, 'autoSledStone')
  tick(86)
  assert.equal(g.stock.stone, 12)
  assert.equal(g.autoSled, null, 'Auto-stone stops at the bridge price')
  order(crossingSite, 'crossing')
  tick(24)
  order(farWoodsSite, 'sledLogs')
  tick(400 - g.time)
  assert.equal(g.celebrated, 400)
  assert.equal(g.arrival.warmWinter, true)
  verifyReplay()
  console.log('PASS No-Voyageur Plan B (Millers Mill Flat + Bakers Sun Terrace, 3 Founder sleds, warm)')
}

// 8. Voyageurs Plan: Voyageurs (Pine Point) + Millers (Mill Flat) — 4 swift 20s sleds (2 stone + 2 cedar), auto-stone stops at 12!
{
  const { g, order, tick, verifyReplay } = runWithTrace()
  order(pinePointSite, 'inviteVoyageurs')
  tick(25)
  assert.equal(seigHasBonus(g, 'voyageurs'), true)
  assert.equal(seigSledInfo(g, farStoneSite).duration, 20)

  order(westPineSite, 'cut')
  order(eastCoveSite, 'fish')
  tick(28)
  order(westPineSite, 'cut')
  order(eastCoveSite, 'fish')
  tick(28)
  order(millFlatSite, 'inviteMillers')
  tick(25)
  assert.equal(seigHasBonus(g, 'millers'), true)

  order(westPineSite, 'cut')
  order(eastWoodsSite, 'cut')
  tick(28)
  order(eastCoveSite, 'pier')
  order(southLoamSite, 'field')
  order(westPineSite, 'cut')
  tick(35)
  order(millFlatSite, 'modeFlour')
  order(pinePointSite, 'autoSledStone')
  assert.equal(seigRepeatOffer(g, 'autoSledStone'), null, 'Waterfront Voyageurs can schedule before freeze')
  tick(240 - g.time)
  assert.equal(seigSledInfo(g, farStoneSite).maxRunsLeft, 5, 'Waterfront Voyageurs fit 5 sled runs in 105s thick ice!')
  tick(15)
  const inFlight = seigSledInfo(g, farStoneSite)
  assert.equal(inFlight.returnIn, 5)
  assert.equal(inFlight.maxRunsLeft, 5, 'One trip returning and four more departures still fit')
  tick(29) // 2 swift 20s stone runs = 12 stone -> auto-stone MUST stop!
  assert.equal(g.stoneTrips, 2, 'Auto-stone stopped after 2 runs (no wasted 3rd/4th stone load)')
  assert.equal(g.autoSled, null)
  order(pinePointSite, 'autoSledLogs')
  order(crossingSite, 'crossing')
  tick(30)
  assert.equal(seigCrossingBuilt(g), true)
  assert.equal(seigSledInfo(g, farStoneSite).maxRunsLeft, null, 'Finished crossing never leaks 99 sentinel')
  assert.equal(seigSledInfo(g, farWoodsSite).fitsBeforeThaw, true, 'Bridge haul remains open past day 345')
  tick(350 - g.time)
  assert.equal(seigSledInfo(g, farWoodsSite).fitsBeforeThaw, true, 'Bridge haul works at day 350 after thick ice')
  assert.equal(seigRepeatOffer(g, 'autoSledLogs'), null, 'Cedar can repeat across a finished crossing')
  tick(400 - g.time)
  assert.equal(g.celebrated, 400)
  assert.equal(g.arrival.warmWinter, true)
  assert.equal(g.woodTrips >= 2, true, 'Voyageurs ran 2+ cedar loads after stone')
  verifyReplay()
  console.log('PASS Voyageurs Plan (Voyageurs Pine Point + Millers Mill Flat, 5-run window, auto-stone stops cleanly)')
}

// 9. Cottage relocation + cancel refund + 20 exploratory deterministic replay checks
{
  const { g, order, tick, verifyReplay } = runWithTrace()
  order(eastCoveSite, 'inviteCarpenters')
  tick(25)
  assert.equal(seigHasBonus(g, 'carpenters'), false)
  const logsBefore = g.stock.logs
  order(pinePointSite, 'moveCarpenters')
  order(pinePointSite, 'cancel')
  assert.equal(g.stock.logs, logsBefore)
  order(pinePointSite, 'moveCarpenters')
  tick(20)
  assert.equal(g.moves, 1)
  assert.equal(seigHasBonus(g, 'carpenters'), true)
  verifyReplay()
  console.log('PASS Cottage relocation and cancel refund')
}
{
  const { g, order, tick, verifyReplay } = runWithTrace()
  order(pinePointSite, 'inviteMillers')
  tick(30)
  order(pinePointSite, 'modeFlour')
  order(millFlatSite, 'moveMillers')
  tick(30)
  assert.deepEqual(g.plots[pinePointSite], freshSeigneury().plots[pinePointSite])
  assert.equal(g.plots[millFlatSite].mode, 'flour')
  verifyReplay()
}

for (let runIdx = 0; runIdx < 20; runIdx++) {
  const { g, order, tick, verifyReplay } = runWithTrace()
  const fams = ['inviteCarpenters', 'inviteMillers', 'inviteBakers', 'inviteVoyageurs']
  const lots = [pinePointSite, millFlatSite, sunTerraceSite, eastCoveSite]
  order(lots[runIdx % 4], fams[runIdx % 4])
  tick(30 + (runIdx % 5) * 10)
  if (!seigIssue(g, { at: westPineSite, action: 'cut' })) order(westPineSite, 'cut')
  if (!seigIssue(g, { at: eastWoodsSite, action: 'cut' })) order(eastWoodsSite, 'cut')
  tick(60)
  verifyReplay()
}
console.log('PASS 20 exploratory La Seigneurie replay checks')
