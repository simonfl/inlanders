import assert from 'node:assert/strict'
import {nextStep} from './client/src/year/upriver.ts'
import {yardLogs,fresh,apply,advance,replay,tick,options,issue,needs,sitesFor,available,winterForecast,stoneTarget,plankTarget,canShoreUp,isQuarryTrip,crewSize} from './client/src/year/game.ts'
import {buildVillage} from './upriver-route.mjs'

const {g,trace}=buildVillage()
const fast=buildVillage(true)
console.log('Final bell, ordinary vs braced',g.time,fast.g.time,fast.g.supperStores)
assert(fast.g.time<g.time)
assert.equal(trace.orders.filter(o=>o.action==='supply').length,1)
assert(!trace.orders.some(o=>o.action==='saw'))

// The two saves can be simulated in either order. No index on one map
// can issue orders in the other, even with a forged trace.
const camp=fresh()
assert.equal(camp.plots.length,17)
assert.equal(sitesFor(g).length,27)
assert(!apply(camp,{at:19,action:'clear'}))
assert(!apply(fresh(true),{at:16,action:'frame'}))
// The mainland bluff can open immediately. The canoe serves the island
// households, so a mainland cedar cut never has to wait for a boat.
const cape=fresh(true)
assert(!cape.plots.some((_,i)=>options(cape,i).includes('bridge')))
assert(options(camp,9).includes('bridge'))
Object.assign(cape.stock,{logs:6,planks:8})
assert(apply(cape,{at:17,action:'quarry'}))
assert(apply(cape,{at:13,action:'pair'}))
assert(apply(cape,{at:10,action:'cut'}))
assert.equal(cape.jobs.find(j=>j.at===10).route,undefined)
assert.equal(cape.jobs.find(j=>j.at===10).gain.logs,3)
assert.equal(yardLogs(camp,1),4)
assert.equal(yardLogs(camp,10),7)
for(const at of [1,3,10]){
  const woods=fresh(true)
  const plots=sitesFor(woods).flatMap((s,i)=>s.grove===at?[i]:[])
  assert.equal(plots.length,4)
  for(const i of plots)assert(apply(woods,{at:i,action:'clear'}))
  assert.equal(yardLogs(woods,at,true),1)
  assert.equal(yardLogs(woods,at),5)
  assert(apply(woods,{at:plots[0],action:'cancel'}))
  assert.equal(yardLogs(woods,at,true),2)
  advance(woods,46)
  assert.equal(yardLogs(woods,at),2)
  assert.equal(woods.stock.logs,9)
  assert(apply(woods,{at,action:'yard'}))
  advance(woods,34)
  const trip=woods.jobs.find(j=>j.at===at)
  assert.equal(trip.gain.logs,2)
  assert(apply(woods,{at:plots[0],action:'clear'}))
  advance(woods,48)
  assert.equal(yardLogs(woods,at),1)
  assert.equal(trip.gain.logs,2)
  assert.equal(yardLogs(woods,at===1?3:1),5)
  advance(woods,14)
  assert.equal(woods.jobs.find(j=>j.at===at)?.gain.logs,1)
}
console.log('PASS mainland routes, local clearing, queued forecasts, cancellation, in-flight and future yard loads')
const grove=fresh(true)
assert(apply(grove,{at:19,action:'clear'}))
advance(grove,12)
assert(apply(grove,{at:19,action:'cancel'}))
assert.equal(grove.stock.logs,0)
assert.deepEqual(options(grove,19),['clear'])
assert(apply(grove,{at:19,action:'clear'}))
advance(grove,40)
assert.equal(grove.stock.logs,3)
assert(options(grove,19).includes('field'))
assert(!apply(grove,{at:19,action:'clear'}))
const mill=fresh(true)
mill.plots[5].building='mill'
mill.stock.logs=20
for(const at of [19,20,21,22])assert(apply(mill,{at,action:'clear'}))
assert.equal(available(mill),0)
assert(apply(mill,{at:5,action:'supply'}))
advance(mill,150)
assert.equal(mill.stock.planks,12)
assert(apply(mill,{at:7,action:'house'}))
tick(mill)
assert(mill.jobs.some(j=>j.gain.planks))
assert(apply(mill,{at:5,action:'cancel'}))
advance(mill,40)
assert.equal(mill.stock.planks,8)
mill.time=300
mill.stock.logs=needs(mill).logs+1
assert(apply(mill,{at:5,action:'supply'}))
tick(mill)
assert(!mill.jobs.some(j=>j.gain.planks))
mill.stock.logs++
tick(mill)
assert.equal(mill.stock.logs,needs(mill).logs)
assert(mill.jobs.some(j=>j.gain.planks))
console.log('PASS both upriver routes, map isolation, clearing, saw policy, refunds and heating reserve')

// The two work sites can spend each other's products during winter.
// The actual four-night replay is the oracle for the skip, including
// a partially complete last trip that won't land until spring.
const both=replay(fast.trace,450)
assert(both.jobs.some(j=>j.gain.planks)&&both.jobs.some(j=>j.gain.stone))
let runs=0,skips=0
for(const n of [420,450,480,510]){
  const state=replay(fast.trace,n)
  for(const logs of [0,1,3,4,6,8,15])for(const food of [0,6,12,18,24])for(const grain of [0,2,8]){
    const ice=structuredClone(state)
    Object.assign(ice.stock,{logs,food,grain})
    const forecast=winterForecast(ice)
    const after=structuredClone(ice)
    advance(after,540-n)
    assert.equal(!!forecast?.nights,after.lastHard===0)
    if(forecast?.nights){
      assert.deepEqual(after.stock,forecast.stock)
      skips++
    }
    runs++
  }
}
for(const [at,action] of [[2,'ice'],[19,'house']]){
  const manual=structuredClone(both)
  assert(apply(manual,{at,action}))
  assert.equal(winterForecast(manual),undefined)
}
const loaded=replay(fast.trace,510)
assert.equal(loaded.stock.stone,8)
assert.equal(loaded.jobs.find(j=>j.gain.stone).gain.stone,6)
advance(loaded,60)
assert.equal(loaded.stock.stone,14)
assert(!loaded.jobs.some(j=>j.gain.stone))
const stand=fresh(true)
assert.equal(sitesFor(stand).filter(s=>s.terrain==='land'&&!s.far).length,4)
assert.equal(sitesFor(camp).filter(s=>s.terrain==='land'&&!s.far).length,6)
assert(!apply(stand,{at:4,action:'field'}))
for(const at of [20,24,19])assert(apply(stand,{at,action:'clear'}))
advance(stand,50)
for(const at of [20,24,19])assert(apply(stand,{at,action:'field'}))
advance(stand,160)
assert.equal(stand.stock.grain,32)
console.log('PASS winter replay comparisons',runs,'safe skips',skips,'and fertile terrace')

// Take a long look at a payable bell order. Neither the quarry nor
// Auto-saw may revoke it on the next shift.
const roofOrder=fast.trace.orders.find(o=>o.action==='roof')
const beforeBell=replay({...fast.trace,orders:fast.trace.orders.filter(o=>o.time<roofOrder.time)},roofOrder.time)
assert.equal(beforeBell.stock.stone,8)
assert.equal(beforeBell.stock.planks,12)
assert.equal(stoneTarget(beforeBell),8)
assert.match(nextStep(beforeBell,-1).label,/✓ stone · ✓ planks/)
for(let delay=0;delay<160;delay++){
  const held=structuredClone(beforeBell)
  advance(held,delay)
  assert.equal(issue(held,roofOrder),null)
  assert(apply(held,roofOrder))
  assert.equal(stoneTarget(held),0)
  assert.equal(plankTarget(held),0)
  const withdrawn=structuredClone(held)
  assert(apply(withdrawn,{at:15,action:'cancel'}))
  assert.equal(stoneTarget(withdrawn),8)
  assert.equal(plankTarget(withdrawn),12)
  assert.deepEqual(withdrawn.stock,{...held.stock,stone:8,planks:12})
  advance(held,100)
  assert.equal(held.hall,2)
  assert.equal(held.stock.stone,0)
  assert.equal(held.stock.planks,0)
}
const afterBell=replay(fast.trace,fast.g.time)
assert(apply(afterBell,{at:17,action:'remove'}))
assert.equal(stoneTarget(afterBell),0)
assert(!options(afterBell,17).includes('quarry'))
assert(apply(afterBell,{at:7,action:'remove'}))
assert.equal(plankTarget(afterBell),4)
assert(apply(afterBell,{at:7,action:'house'}))
assert.equal(plankTarget(afterBell),0)
assert(apply(afterBell,{at:7,action:'cancel'}))
assert.equal(plankTarget(afterBell),4)
const lateGuests=structuredClone(beforeBell)
lateGuests.shore[0].homes=0
assert(apply(lateGuests,roofOrder))
assert.equal(plankTarget(lateGuests),4)
advance(lateGuests,55)
assert.equal(lateGuests.stock.planks,4)
assert(apply(lateGuests,{at:13,action:'pair'}))
assert.equal(plankTarget(lateGuests),0)
assert(apply(lateGuests,{at:13,action:'cancel'}))
assert.equal(plankTarget(lateGuests),4)
const quay=structuredClone(both)
quay.jobs=[]
quay.stock.stone=6
for(const planks of [8,10,12]){
  quay.stock.planks=planks
  assert.equal(canShoreUp(quay),planks===12)
}
console.log('PASS 160 bell delays, cancellation, rebuilding, guest deliveries and quay priority')

// At eight, pair only on departure and charge just one load of shoring.
// Jobs at the pier and the bluff can return simultaneously.
for(const population of [6,8,10])for(const brace of [false,true])for(const stone of [0,6,10]){
  const village=fresh(true)
  village.population=population
  village.plots[17].building='quarry'
  village.plots[17].brace=brace
  Object.assign(village.stock,{stone,planks:12,food:30})
  tick(village)
  const crew=village.jobs.filter(isQuarryTrip)
  const primary=brace?6:2
  const two=population>=8&&stone+primary<12
  assert.equal(crew.length,two?2:1)
  if(two)assert.deepEqual(crew.map(j=>j.id),[6,7])
  assert.equal(village.stock.planks,brace?8:12)
  assert(apply(village,{at:17,action:'pause'}))
  advance(village,50)
  assert.equal(village.stock.stone,stone+primary+(two?2:0))
  assert(!village.jobs.some(isQuarryTrip))
}
const slowPair=replay(trace,700)
assert.equal(slowPair.jobs.filter(isQuarryTrip).length,2)
assert.equal(crewSize(camp,'frame'),2)
assert.equal(crewSize(camp,'roof'),4)
const base=replay(fast.trace,fast.trace.orders.find(o=>o.action==='frame').time)
assert.equal(base.jobs.filter(j=>j.at===15).length,4)
assert(apply(base,{at:15,action:'cancel'}))
assert.equal(base.stock.planks,8)
assert.equal(base.stock.stone,16)
assert(!base.hallAt)
const booked=structuredClone(beforeBell)
for(const at of [21,22,23])assert(apply(booked,{at,action:'clear'}))
assert(available(booked)<8)
assert(apply(booked,roofOrder))
assert(booked.roofBooked)
assert.equal(booked.stock.stone,0)
const back=structuredClone(booked)
assert(apply(back,{at:15,action:'cancel'}))
assert.deepEqual(back.stock,beforeBell.stock)
while(booked.roofBooked&&booked.time<roofOrder.time+55)tick(booked)
const hoist=booked.jobs.filter(j=>j.at===15)
assert.equal(hoist.length,8)
assert.equal(new Set(booked.jobs.map(j=>j.id)).size,booked.jobs.length)
assert.deepEqual(hoist.slice(0,2).map(j=>j.id),[8,9])
assert.equal(hoist.filter(j=>j.cost.planks).length,1)
const midway=structuredClone(booked)
advance(midway,22)
assert(apply(midway,{at:15,action:'cancel'}))
assert.equal(midway.stock.stone,8)
assert.equal(midway.stock.planks,12)
assert(!midway.jobs.some(j=>j.at===15))
advance(booked,2*hoist[0].walk+hoist[0].work)
assert.equal(booked.hall,2)
console.log('PASS paired quarry, 4 builders, booked 8-person hoist, cancellation and payment')

// A full crew needs no shoring to bring the last four blocks. When only
// one hand remains, ordinary jobs (including fishing) retain first claim.
for(const free of [1,2,3])for(const pier of [false,true]){
  const short=structuredClone(beforeBell)
  short.jobs=[]
  short.stock.stone=4
  short.stock.food=15
  short.stock.logs=4
  short.catchLeft=pier?4:0
  for(const p of short.plots){p.next=0;p.rest=p.building!=='dock'&&p.building!=='quarry'}
  const busy=short.population-free
  for(let i=0;i<busy;i++)short.jobs.push({id:i,at:1,kind:'rescue',what:'Collecting deadwood',cost:{},gain:{logs:2},age:0,work:90,walk:5})
  tick(short)
  const haulers=short.jobs.filter(isQuarryTrip)
  const spare=free-Number(pier)
  assert.equal(haulers.length,Math.min(2,spare))
  assert.equal(short.stock.planks,spare===1?8:12)
  assert.equal(short.jobs.some(j=>j.at===2),pier)
  const restored=JSON.parse(JSON.stringify(short))
  advance(short,48)
  advance(restored,48)
  assert.equal(JSON.stringify(restored),JSON.stringify(short))
  if(spare>=2){
    assert.equal(short.stock.stone,8)
    assert.equal(issue(short,roofOrder),null)
  }else if(spare===1)assert.equal(short.stock.stone,10)
}
console.log('PASS final four blocks with 1–3 free hands, pier priority and save round trip')
for(const plan of ['mill','house']){
  const order=fast.trace.orders.find(o=>o.action===plan)
  const planned=replay(fast.trace,order.time)
  const goal=nextStep(planned,22)
  assert.equal(goal.at,order.at)
  assert.match(goal.label,/building/)
}
console.log('PASS project goal follows work already paid for')
