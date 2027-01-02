// Exercise the same two local departures as the campaign save checks. Only
// the starting stock is synthetic. No player journal or desktop save needed.
import assert from 'node:assert/strict'
import { freshLots, lotReplay } from './client/src/year/longLots.ts'
import { stopMeta } from './client/src/year/levels.ts'
import { stateChecksum } from './client/src/year/villageSave.ts'
import { rapidsRoute } from './rapids-routes.mjs'

export function reliefFixture(complete) {
  const base = freshLots('headland')
  Object.assign(base.stock, { planks: 40, stone: 30, food: 80 })
  const orders = [3, 4, 5, 8].map(at => ({ at, action: 'house', time: 0 }))
  const send = action => orders.push({ time: 40, at: 0, action })
  send('invite')
  send('sendRepairs')
  if (complete) {
    send('invite')
    send('invite')
    send('sendRepairs')
  }
  const trace = { version: 1, base, orders }
  return JSON.stringify({
    trace, time: 40, sum: stateChecksum(lotReplay(trace, 40)), id: 'test-pointe',
    revision: 1, marks: [], events: [], gathering: complete,
  })
}

export async function checkJourney({ url, call, value, wait, click, menuItem }) {
  assert(url.searchParams.has('test'), 'Use ?test&level=map in a fresh render profile')
  await wait('!!window.inlandersMap')
  assert.equal(await value('localStorage.length'), 0, 'Journey checks need a disposable empty profile')
  assert.deepEqual(await value('inlandersMap.summary().map(s => s.id)'), [1, 4, 5, 6, 3, 'seigneury', 2])
  assert.equal(await value('inlandersMap.heroTarget()'), 1)
  const hero = 'document.querySelector(".hero-btn").innerText'
  assert.match(await value(hero), /hand fishing/)

  // A direct start must not let even a fully stocked settlement order the visit.
  const orders = rapidsRoute('watermill_raft', { islandDeal: 'islandPlanks' }).orders
  const i = orders.findIndex(o => o.action === 'islandPlanks')
  assert(i > 0)
  await click('[data-map-level="6"]')
  await wait('!!window.inlandersYear && !!document.querySelector("dialog[open]")')
  const prepare = orders => {
    const api = window.inlandersYear
    document.querySelector('#sheet button').click()
    api.advance(0)
    for (const { at, action, time } of orders) {
      api.advance(time - api.observe().time)
      if (api.observe().time !== time) return false
      if (action === 'islandPlanks') return !!api.preview({ at, action }) && !api.order({ at, action })
      if (!api.order({ at, action })) return false
    }
    return false
  }
  assert.equal(await value('(' + prepare.toString() + ')(' + JSON.stringify(orders.slice(0, i + 1)) + ')'), true)
  const stock = await value('inlandersYear.observe().stock')
  assert(stock.planks >= 6)
  // Compare the two uses of the six planks. Inspecting the bridge before
  // we have stone and planning a quarry must leave the island payment intact.
  await click('[data-site="7"]')
  await click('#actions [data-action="bridge"]')
  const plan = 'document.querySelector("#actions [data-confirm-plan]")'
  assert.equal(await value(plan + '.disabled'), true)
  assert.match(await value(plan + '.innerText'), /6 planks \+ 4 stone · Short 4 stone/)
  await click('[data-site="12"]')
  await click('#actions [data-action="quarry"]')
  assert.equal(await value(plan + '.disabled'), false)
  assert.match(await value('document.getElementById("title").innerText'), /3 stone/)
  await click('#actions button:last-child')
  assert.equal(await value('!!' + plan), false)
  assert.deepEqual(await value('inlandersYear.observe().stock'), stock)
  await click('#menu')
  await menuItem('St. Lawrence map')
  await wait('!!window.inlandersMap')
  assert.equal(await value('inlandersMap.heroTarget()'), 6)
  assert.doesNotMatch(await value(hero), /Island trade/)

  // Read a valid backup even with a damaged primary. Then exercise the
  // actual celebration, including a failed write on the way out.
  const key = JSON.stringify(stopMeta(5).storage)
  await value(`localStorage.setItem(${key}+"-old",${JSON.stringify(reliefFixture(true))});localStorage.setItem(${key},"bad")`)
  await call('Page.reload')
  await wait('window.inlandersMap?.summary().find(s => s.id === 5)?.state === "done"')
  assert.match(await value('inlandersMap.summary().find(s => s.id === 5).stamp'), /quay/)
  assert.match(await value(hero), /Continue Sault-au-Moulin[\s\S]*Island trade at Basin landing/)
  const history = await call('Page.getNavigationHistory')
  const mapEntry = history.entries[history.currentIndex]
  await click('[data-map-level="5"]')
  await wait('!!document.querySelector(".gathering #onward")')
  assert.match(await value('document.querySelector("#onward").innerText'), /^Continue Sault-au-Moulin/)
  await value(`window.originalWrite = Storage.prototype.setItem
    Storage.prototype.setItem = function(k,v){
      if(k===${key}) throw new DOMException('Quota test','QuotaExceededError')
      window.originalWrite.call(this,k,v)
    }`)
  await click('#onward')
  await wait('document.querySelector("dialog[open]")?.innerText.includes("Leave without saving")')
  assert.equal(await value('inlandersYear.trace().events.filter(e=>e.view==="tap onward · Continue Sault-au-Moulin").length'), 1)
  await click('#sheet button')
  await value('Storage.prototype.setItem = window.originalWrite')
  await click('#onward')
  await wait('window.inlandersYear?.observe().map === "rapids"')
  // Both taps count, although only the second one could save and leave.
  assert.equal(await value(`JSON.parse(localStorage.getItem(${key})).events.filter(e=>e.view==="tap onward · Continue Sault-au-Moulin").length`), 2)
  await wait('document.querySelector("#news")?.textContent.includes("Island boat at Basin landing")')
  assert.deepEqual(await value('inlandersYear.observe().stock'), stock)
  await click('#actions button:first-child')
  await click('#sheet [data-exchange="island"]')
  const projects = await value('document.getElementById("sheet").innerText')
  assert.match(projects, /Bridge · 6 planks \+ 4 stone/)
  assert.match(projects, /House · 4 planks/)
  assert.ok(await value('inlandersYear.trace().events.some(e=>e.view==="sheet A return favor")'))
  await click('#sheet [data-exchange="islandPlanks"]')
  await click('#sheet [data-action="islandPlanks"]')
  assert.equal(await value('inlandersYear.observe().stock.planks'), stock.planks - 6)

  // Removing the source village cannot orphan cargo in flight.
  await value(`localStorage.removeItem(${key});localStorage.removeItem(${key}+"-old");window.oldPage=true`)
  await call('Page.reload')
  await wait('!window.oldPage && window.inlandersYear?.observe().map === "rapids"')
  const finish = orders[i].time + 18
  for (let pass = 0; pass < 2; pass++) {
    if (await value('!!document.querySelector("dialog[open]")')) await click('#sheet button')
    await value(`inlandersYear.advance(${finish}-inlandersYear.observe().time)`)
  }
  const result = await value('inlandersYear.observe()')
  assert.equal(result.islandVisit, 'islandPlanks')
  assert.equal(result.tradesDone, 0)
  assert.equal(result.stock.stone, stock.stone + 4)

  // Browser Back may revive a frozen map with the old completion and offer.
  await call('Page.navigateToHistoryEntry', { entryId: mapEntry.id })
  await wait('window.inlandersMap?.summary().find(s => s.id === 5)?.state === "unsettled"')
  assert.match(await value('inlandersMap.summary().find(s => s.id === 6).hint'), /stone delivered/)
  assert.doesNotMatch(await value(hero), /Island trade/)
  assert.equal(await value('document.querySelector(".map-tally b").textContent'), '0/6')

  // A winter bookmark restores an unused offer while its skiff is hidden.
  const trace = { version: 1, base: freshLots('rapids'), orders: orders.slice(0, i) }
  const winter = JSON.stringify({
    trace, time: 282, sum: stateChecksum(lotReplay(trace, 282)), id: 'test-falls',
    revision: 1, marks: [], events: [],
  })
  await value(`localStorage.setItem(${key},${JSON.stringify(reliefFixture(true))})
    localStorage.setItem(${JSON.stringify(stopMeta(6).storage)},${JSON.stringify(winter)})`)
  await call('Page.reload')
  await wait('window.inlandersMap?.summary().find(s => s.id === 6)?.islandTradeWindow === "thaw"')
  assert.match(await value(hero), /Island trade at thaw/)
  await click('.hero-btn')
  await wait('window.inlandersYear?.observe().time === 282')
  await wait('document.querySelector("#title")?.textContent.includes("Island boat at thaw")')
  await click('#actions button:first-child')
  await click('#sheet [data-exchange="island"]')
  assert.equal(await value('document.querySelectorAll("#sheet [data-exchange]:disabled").length'), 2)

  // A player can keep tending Sault before completing Pointe. Follow the
  // invitation back to the still-intact convoy, then cancel the new start.
  const launched = rapidsRoute('watermill_raft')
  const time = launched.orders.at(-1).time
  const sum = stateChecksum(lotReplay(launched, time))
  const tended = JSON.stringify({
    trace: launched, time, sum, id: 'test-tending', gathering: false,
    revision: 1, marks: [], events: [],
  })
  await value(`localStorage.setItem(${JSON.stringify(stopMeta(6).storage)},${JSON.stringify(tended)})`)
  const direct = new URL(url)
  direct.searchParams.set('level', '5')
  await call('Page.navigate', { url: direct.href })
  await wait('document.querySelector(".gathering #onward")?.innerText.includes("Revisit Sault")')
  assert.match(await value('document.querySelector("#onward").innerText'), /Story & replay/)
  await click('#onward')
  await wait('window.inlandersYear?.observe().map === "rapids"')
  assert.match(await value('document.querySelector("#title").innerText'), /Revisit convoy → Story & replay/)
  assert.equal(await value('inlandersYear.trace().gathering'), false)
  await click('#goal')
  await click('#recap')
  assert.match(await value('document.querySelector("#sheet").innerText'), /Try the island trade/)
  await menuItem('Begin a new settlement')
  await menuItem('Back to our story')
  assert.equal(await value('inlandersYear.trace().sum'), sum)
  assert.equal(await value('JSON.parse(localStorage.getItem(' + key + ')).sum'), JSON.parse(reliefFixture(true)).sum)
  console.log('PASS direct start, map, backup, failed exit, restored destination, island boat, browser Back, winter and convoy replay')
}
