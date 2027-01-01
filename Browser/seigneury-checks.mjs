import assert from 'node:assert/strict'
import {
  crossingSite,
  eastCoveSite,
  eastWoodsSite,
  farStoneSite,
  farWoodsSite,
  freshSeigneury,
  hearthSite,
  millFlatSite,
  pinePointSite,
  seigApply,
  seigClearImpact,
  seigCrossingBuilt,
  seigDay,
  seigHasBonus,
  seigIssue,
  seigNightFuel,
  seigReplay,
  seigSledInfo,
  seigTick,
  seigWishSource,
  southLoamSite,
  sunTerraceSite,
  westPineSite,
} from './client/src/year/seigneury.ts'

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
  }
  return { g, order, tick, verifyReplay }
}

// 1. Pine Point contention & clear non-overlapping site wishes
{
  const g = freshSeigneury()
  assert.equal(seigWishSource(g, 'carpenters', pinePointSite), westPineSite, 'Pine Point matches Carpenters via West Pine')
  assert.equal(seigWishSource(g, 'voyageurs', pinePointSite), pinePointSite, 'Pine Point matches Voyageurs via waterfront')
  assert.equal(seigWishSource(g, 'millers', millFlatSite) >= 0, true, 'Mill Flat matches Millers')
  assert.equal(seigWishSource(g, 'bakers', sunTerraceSite), southLoamSite, 'Sun Terrace matches Bakers via South Loam')
  assert.equal(seigWishSource(g, 'millers', pinePointSite), -1, 'Pine Point should not match Millers')
  assert.equal(seigWishSource(g, 'bakers', pinePointSite), -1, 'Pine Point should not match Bakers')
}

// 2. Route A — Carpenters (Pine Point) + Bakers (Sun Terrace), NO Voyageurs!
// Founders hand-pull stone & cedar sleds across the winter ice highway.
{
  const { g, order, tick, verifyReplay } = runWithTrace()
  order(pinePointSite, 'inviteCarpenters') // 4 logs + 4 food -> Pine Point!
  tick(25)
  assert.equal(g.families.includes('carpenters'), true)
  assert.equal(seigHasBonus(g, 'carpenters'), true)

  // Verify clearing West Pine explicitly warns about Carpenters bonus + windbreak BEFORE cutting!
  const imp = seigClearImpact(g, westPineSite)
  assert.equal(imp.affected.some(s => s.includes('Benoît & Luce')), true)
  assert.equal(imp.fuelDelta, 1)

  // Cut boosted timber (6 logs!) & plant wheat on fertile South Loam & fish
  order(westPineSite, 'cut')
  order(eastCoveSite, 'fish')
  order(southLoamSite, 'field') // 2 logs with Carpenters discount!
  tick(35)
  order(westPineSite, 'cut')
  order(eastCoveSite, 'fish')
  tick(35)
  order(sunTerraceSite, 'inviteBakers') // 6 logs + 6 food -> Sun Terrace (beside South Loam!)
  tick(30)
  assert.equal(g.families.includes('bakers'), true)
  assert.equal(seigHasBonus(g, 'bakers'), true)
  assert.equal(seigNightFuel(g), 4, 'Hearth (2) + sheltered Carpenters (1) + Bakers (2) - Bakers bonus (1) = 4 logs/night')

  // Pure Bakery + Wood Yard route (NO Fishing Pier needed!) — Carpenters auto-saw planks, Bakers auto-bake 0-log bread!
  order(westPineSite, 'yard')
  tick(240 - g.time)
  assert.equal(seigDay(g), 240, 'Reached Winter freeze')
  assert.equal(g.stock.planks >= 4, true, 'Carpenters auto-sawn at least 4 planks before freeze')

  // Winter Ice Highway WITHOUT Voyageurs: Founders hand-pull two 4-stone sleds + one 6-log cedar sled!
  const info = seigSledInfo(g, farStoneSite)
  assert.equal(info.duration, 26, 'Founders sled takes 26s')
  assert.equal(info.stoneGain, 4, 'Founders sled carries 4 stone')
  assert.equal(info.fitsBeforeThaw, true)

  order(farStoneSite, 'sledStone')
  order(farWoodsSite, 'sledLogs')
  tick(28)
  assert.equal(g.stock.stone, 4)
  order(farStoneSite, 'sledStone')
  order(farWoodsSite, 'sledLogs')
  tick(28)
  assert.equal(g.stock.stone, 8)

  // Raise permanent Stone Crossing before thaw!
  order(crossingSite, 'crossing')
  tick(30)
  assert.equal(seigCrossingBuilt(g), true)

  // Resolve remaining winter nights through First Thaw (day 400)
  tick(400 - g.time)
  assert.equal(g.celebrated, 400, 'Celebrated cleanly at First Thaw')
  assert.equal(g.lastHard, 0, 'All four winter nights warm & fed')
  assert.equal(g.stoneTrips, 2)
  assert.equal(g.woodTrips >= 1, true)
  verifyReplay()
  console.log('PASS Route A (Carpenters Pine Point + Bakers Sun Terrace, Founders sleds, 0 hard nights)')
}

// 3. Route B — Voyageurs (Pine Point) + Millers (Mill Flat): different lot, auto-sleds, higher fuel!
{
  const { g, order, tick, verifyReplay } = runWithTrace()
  order(pinePointSite, 'inviteVoyageurs') // Claims Pine Point for waterfront sleds!
  tick(25)
  assert.equal(seigHasBonus(g, 'voyageurs'), true)
  assert.equal(seigSledInfo(g, farStoneSite).duration, 18, 'Waterfront Voyageurs sled takes 18s')
  assert.equal(seigSledInfo(g, farStoneSite).stoneGain, 6, 'Voyageurs carry 6 stone')

  order(westPineSite, 'cut')
  order(eastCoveSite, 'fish')
  tick(30)
  order(westPineSite, 'cut')
  order(eastCoveSite, 'fish')
  tick(30)
  order(millFlatSite, 'inviteMillers') // Claims Mill Flat beside Stream Chute!
  tick(25)
  assert.equal(seigHasBonus(g, 'millers'), true)
  assert.equal(seigNightFuel(g), 5, 'Higher winter fuel (5 logs/night) without Bakers!')

  // Keep East Cove open for a Fishing Pier + plant wheat for Millers' switchable Flour mode!
  order(westPineSite, 'cut')
  order(eastWoodsSite, 'cut')
  tick(28)
  order(eastCoveSite, 'pier')
  order(southLoamSite, 'field')
  order(westPineSite, 'cut')
  tick(35)
  // Millers have already sawn 6 planks on the waterwheel -> flip them to Flour mode (2 grain -> 8 food, 0 fuel)!
  order(millFlatSite, 'modeFlour')
  order(pinePointSite, 'autoSledStone')
  tick(240 - g.time)
  // Let Auto-sled haul 2×6 = 12 stone automatically in 36s!
  tick(42)
  assert.equal(g.stock.stone >= 12, true, 'Voyageurs Auto-sled hauled 12 stone automatically')

  // Flip Auto-sled to Cedar firewood for higher 5-log/night heating demand!
  order(pinePointSite, 'autoSledLogs')
  order(crossingSite, 'crossing')
  tick(400 - g.time)
  assert.equal(g.celebrated, 400, 'Route B celebrated cleanly at First Thaw')
  assert.equal(g.woodTrips >= 2, true, 'Voyageurs hauled multiple cedar loads for winter warmth')
  verifyReplay()
  console.log('PASS Route B (Voyageurs Pine Point + Millers Mill Flat, Auto-sled stone -> cedar)')
}

// 4. Cottage Relocation + Cancel Refund + Thaw Cutoff Guard
{
  const { g, order, tick, verifyReplay } = runWithTrace()
  order(eastCoveSite, 'inviteCarpenters') // Baseline (not beside woods!)
  tick(25)
  assert.equal(seigHasBonus(g, 'carpenters'), false)

  // Cancel test: start moving to Pine Point, cancel, verify 3 logs refunded cleanly
  const logsBefore = g.stock.logs
  order(pinePointSite, 'moveCarpenters')
  assert.equal(g.stock.logs, logsBefore - 3)
  order(pinePointSite, 'cancel')
  assert.equal(g.stock.logs, logsBefore, 'Cancel refunded move logs cleanly')

  // Now actually relocate Carpenters from East Cove -> Pine Point!
  order(pinePointSite, 'moveCarpenters')
  tick(20)
  assert.equal(g.moves, 1)
  assert.equal(seigHasBonus(g, 'carpenters'), true, 'Relocating to Pine Point unlocked woods bonus!')

  // Advance to late Winter (day 385) without a permanent crossing -> 26s sled must be blocked!
  tick(385 - g.time)
  assert.equal(seigIssue(g, { at: farStoneSite, action: 'sledStone' }), 'Ice thaws before return')
  verifyReplay()
  console.log('PASS Cottage relocation, cancel refund, and ice-thaw safety cutoff')
}

// 5. Hard Winter Recovery (zero soft-lock if you misjudge!)
{
  const { g, order, tick, verifyReplay } = runWithTrace()
  // Spend starting stores on a household, then neglect supplies into Night 1 -> suffer real hunger & cold, then recover cleanly!
  order(pinePointSite, 'inviteCarpenters')
  tick(282)
  assert.equal(g.hardNights >= 1, true, 'Neglected village suffered hard night')
  order(farWoodsSite, 'sledLogs') // pull cedar over winter ice to erase cold!
  if (!seigIssue(g, { at: pinePointSite, action: 'ice' })) order(pinePointSite, 'ice')
  tick(32) // resolves before Night 2 at day 320!
  assert.equal(g.hunger, 0, 'Recovered from hunger')
  assert.equal(g.cold, 0, 'Recovered from cold')
  verifyReplay()
  console.log('PASS Hard-winter shortage recovery without soft-lock')
}

// 6. 20 Exploratory Deterministic Replay Checks across varied pairs
for (let runIdx = 0; runIdx < 20; runIdx++) {
  const { g, order, tick, verifyReplay } = runWithTrace()
  const fams = ['inviteCarpenters', 'inviteMillers', 'inviteBakers', 'inviteVoyageurs']
  const lots = [pinePointSite, millFlatSite, sunTerraceSite, eastCoveSite]
  const pick = fams[runIdx % 4]
  const lot = lots[runIdx % 4]
  order(lot, pick)
  tick(30 + (runIdx % 5) * 10)
  if (!seigIssue(g, { at: westPineSite, action: 'cut' })) order(westPineSite, 'cut')
  if (!seigIssue(g, { at: eastWoodsSite, action: 'cut' })) order(eastWoodsSite, 'cut')
  tick(60)
  verifyReplay()
}
console.log('PASS 20 exploratory La Seigneurie replay checks')
