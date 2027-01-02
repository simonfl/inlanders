// Run with node --experimental-strip-types Browser/seigneury-review.mjs.
// Compare the same two lots both ways round. Keep invitation order, pier,
// sawmill site, cutting schedule and winter orders fixed within each swap.
import assert from 'node:assert/strict'
import {
  crossingSite, eastCoveSite, eastWoodsSite, familyOrder, farStoneSite, farWoodsSite,
  freshSeigneury, inviteActionFor, millFlatSite, ridgeClearingSite, seigFreezeDay,
  seigHasBonus, seigReplay, seigSites, seigYearLength, sunTerraceSite, westPineSite,
} from './client/src/year/seigneury.ts'

const lots = seigSites.filter(site => site.terrain === 'land').map(site => site.id)

function settle(pair, sites, { invite, fish, cedar }) {
  const orders = []
  const send = (time, at, action) => orders.push({ time, at, action })
  send(0, eastCoveSite, 'pier')
  for (const t of [0, 25, 50, 75]) send(t, westPineSite, 'cut')
  send(invite, sites[0], inviteActionFor(pair[0]))
  send(130, sites[1], inviteActionFor(pair[1]))
  send(130, eastWoodsSite, 'cut')
  if (!pair.includes('carpenters') && !pair.includes('millers')) {
    const mill = [sunTerraceSite, ridgeClearingSite, millFlatSite].find(i => !sites.includes(i))
    send(160, mill, 'sawmill')
  }
  for (const t of [160, 190]) send(t, eastWoodsSite, 'cut')
  send(200, westPineSite, 'cut')
  if (!pair.includes('carpenters')) send(218, eastWoodsSite, 'cut')
  send(seigFreezeDay, farStoneSite, 'autoSledStone')
  send(326, crossingSite, 'crossing')
  if (fish) send(326, eastCoveSite, 'ice')
  if (cedar) send(350, farWoodsSite, 'sledLogs')

  // A rejected order is a broken comparison. Never count it as a loss.
  const g = seigReplay({ version: 1, base: freshSeigneury(), orders }, seigYearLength)
  assert.deepEqual(g.families, pair)
  return {
    wishes: pair.filter(f => seigHasBonus(g, f)).length,
    warm: !!g.arrival?.warmWinter,
    shortage: g.firstShortage?.kind,
  }
}

export function compareSites(plan) {
  const starts = []
  let differing = 0, helped = 0, hurt = 0
  for (const first of familyOrder) for (const second of familyOrder) {
    if (first === second) continue
    for (const i of lots) for (const j of lots) {
      if (i >= j) continue
      const swap = [[i, j], [j, i]].map(sites => {
        try { return settle([first, second], sites, plan) }
        catch (cause) { throw Error(`Cannot compare ${first}, ${second} at ${sites} with ${JSON.stringify(plan)}`, { cause }) }
      })
      starts.push(...swap)
      const [high, low] = swap.sort((a, b) => b.wishes - a.wishes)
      if (high.wishes === low.wishes) continue
      differing++
      if (high.warm && !low.warm) helped++
      if (low.warm && !high.warm) hurt++
    }
  }
  return {
    ...plan, starts: starts.length,
    warm: starts.filter(s => s.warm).length,
    foodFirst: starts.filter(s => s.shortage === 'food').length,
    logsFirst: starts.filter(s => s.shortage === 'logs').length,
    differing, helped, hurt,
  }
}

if (import.meta.main) {
  console.log('Warm first thaws by plan. Among swaps with differing wish counts, did matching more help or hurt?')
  console.table([
    { invite: 100, fish: false, cedar: true },
    { invite: 105, fish: false, cedar: true },
    { invite: 100, fish: true, cedar: true },
    { invite: 100, fish: true, cedar: false },
  ].map(compareSites))
}
