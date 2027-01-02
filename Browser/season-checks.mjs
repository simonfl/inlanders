import assert from 'node:assert/strict'
import {hallNeeds,openingHint} from './client/src/year/guidance.ts'
import {foodStop,foodTarget,supperPreview,fresh,apply,advance,replay,tick,needs,accessible,beds,options,sites,issue,quietNights,winterForecast,invitationReady} from './client/src/year/game.ts'

const order=(game,at,action)=>apply(game,{at,action})
const grammar=fresh()
grammar.stock.logs=4
assert.equal(issue(grammar,{at:2,action:'dock'}),'Need 1 more log')
grammar.time=539;grammar.stock.logs=0;grammar.stock.food=4
tick(grammar)
assert(grammar.log.some(s=>s==='The thaw · 1 difficult night'))
const cold=fresh()
advance(cold,540)
assert.equal(cold.lastHard,4)
assert(cold.hunger>0 && cold.cold>0)
assert(cold.jobs.some(j=>j.kind==='rescue'))
assert(!accessible(cold,10))
const cancel=fresh()
assert(order(cancel,1,'cut'))
assert(order(cancel,1,'cancel'))
assert.equal(cancel.plots[1].stock,6)
assert(order(cancel,1,'cut')&&order(cancel,3,'cut'))
advance(cancel,25)
assert(order(cancel,1,'yard'))
advance(cancel,3)
assert(order(cancel,1,'cancel'))
assert.equal(cancel.stock.logs,6)
assert(order(cancel,9,'bridge'))
advance(cancel,40)
assert(accessible(cancel,10))
assert(order(cancel,10,'cut'))
advance(cancel,45)
assert.equal(cancel.stock.logs,5)
const islandStart=fresh()
for(const [at,action] of [[1,'cut'],[3,'cut'],[2,'fish'],[10,'cut'],[9,'bridge'],[1,'cut'],[3,'cut'],[10,'yard'],[11,'field']]){
  while(islandStart.time<90&&issue(islandStart,{at,action}))tick(islandStart)
  if(action==='yard')assert.match(openingHint(islandStart),/Bridge open/)
  assert(order(islandStart,at,action))
}
advance(islandStart,90-islandStart.time)
assert.match(openingHint(islandStart),/Clay oven/)
// No bridge. The last canoe can return at freeze, and the last sled
// must land before thaw. One delivery can still leave a second guest.
const guests=fresh()
guests.population=6
guests.hall=2
guests.hallAt=15
guests.winters=1
guests.shore[0].homes=2
for(const i of [4,5,6])guests.plots[i].building='house'
Object.assign(guests.stock,{logs:12,food:50,planks:8})
guests.time=931
assert.equal(issue(guests,{at:14,action:'share'}),null)
tick(guests)
assert.equal(issue(guests,{at:14,action:'share'}),'Too close to freeze')
assert.match(hallNeeds(guests),/woodcutters on the ice/)
advance(guests,128)
assert(order(guests,14,'share'))
assert.match(hallNeeds(guests),/1 more to invite/)
advance(guests,19)
assert.match(hallNeeds(guests),/woodcutters at thaw/)
tick(guests)
assert.match(hallNeeds(guests),/Hall ready · help the woodcutters/)
const opening=[[1,'cut'],[3,'cut'],[2,'fish'],[1,'yard'],[3,'cut']]
const baking=[[4,'field'],[2,'fish'],[2,'fish'],[5,'oven'],[2,'dock']]
const housing=[[6,'mill'],[6,'saw'],[7,'house'],[6,'saw'],[8,'house']]
// A baker may use the surplus even when the old pause would have stranded
// the whole harvest. Keep the hold through a pause, but not a demolition.
const oven=fresh()
oven.plots[5].building='oven'
Object.assign(oven.stock,{grain:20,logs:18,food:0})
assert(!order(oven,4,'hold'))
assert(order(oven,5,'pause'))
advance(oven,3)
assert(!oven.jobs.length)
assert(order(oven,5,'hold'))
assert(!oven.plots[5].rest)
tick(oven)
assert.equal(oven.stock.grain,18)
assert(order(oven,5,'release'))
assert(order(oven,5,'hold'))
assert.equal(oven.stock.grain,18)
assert(order(oven,5,'pause'))
advance(oven,36)
assert.equal(oven.totalBread,6)
assert(oven.plots[5].hold)
assert(order(oven,5,'remove'))
assert(!oven.plots[5].hold)
const seed=fresh()
Object.assign(seed,{time:1080,winters:2})
seed.plots[5].building='oven'
Object.assign(seed.stock,{food:4,logs:9,grain:6})
assert(order(seed,5,'hold'))
advance(seed,60)
assert.equal(seed.totalBread,6)
assert.equal(seed.stock.grain,4)
assert(order(seed,13,'share'))
assert.equal(seed.stock.grain,1)
assert(order(seed,13,'cancel'))
assert.equal(seed.stock.grain,4)
assert(order(seed,5,'release'))
tick(seed)
assert.equal(seed.stock.grain,2)
// A full woodshed on paper is insufficient if the baker will burn a log.
const prepared=fresh()
prepared.time=420
Object.assign(prepared.stock,{grain:4,food:16,logs:20})
prepared.plots[5].building='oven'
assert.equal(quietNights(prepared),0)
assert(winterForecast(prepared).fuelRisk)
assert(order(prepared,5,'hold'))
const still=structuredClone(prepared)
const prediction=winterForecast(prepared)
assert.equal(quietNights(prepared),4)
assert.deepEqual(prepared,still)
assert(order(prepared,2,'ice'))
assert.equal(quietNights(prepared),0)
assert(order(prepared,2,'cancel'))
advance(prepared,120)
assert.equal(prepared.lastHard,0)
assert.deepEqual(prepared.stock,prediction.stock)
assert.equal(prepared.stock.food,0)
assert.equal(prepared.stock.logs,0)
assert.equal(quietNights(prepared),0)
// The last night happens before spring shipments. Never use a promised fish.
const lastNight=fresh()
lastNight.time=539
Object.assign(lastNight.stock,{food:3,logs:5})
lastNight.shore[0].served=1
assert.equal(quietNights(lastNight),0)
tick(lastNight)
assert.equal(lastNight.lastHard,1)
assert.equal(lastNight.hunger,0)
const ready=fresh()
Object.assign(ready,{time:960,winters:1,warmWinter:1,hall:2,hallAt:15,population:6})
for(const i of [4,7,8])ready.plots[i].building='house'
for(const s of ready.shore)s.homes=2
Object.assign(ready.stock,{food:30,logs:12})
assert.equal(issue(ready,{at:15,action:'feast'}),null)
assert.equal(quietNights(ready),0)
ready.plots[5].building='oven'
ready.stock.grain=4
assert(order(ready,5,'hold'))
assert(order(ready,15,'loaves'))
assert.equal(ready.stock.grain,0)
// Same ordinary orders up to the first autumn. Only the oven policy changes.
for(const policy of ['pause','hold','default']){
  const g=fresh(),trace={version:1,base:fresh(),orders:[]}
  for(const [at,action] of [...opening,...baking,...housing,[13,'pair'],[14,'pair'],...(policy==='default'?[]:[[5,policy]])]){
    while(issue(g,{at,action})&&g.time<420)tick(g)
    assert(order(g,at,action))
    trace.orders.push({at,action,time:g.time})
  }
  advance(g,1080-g.time)
  assert.deepEqual(replay(trace,g.time),g)
  const expected={pause:[4,10],hold:[13,4],default:[21,0]}
  assert.deepEqual([g.stock.food,g.stock.grain],expected[policy])
  console.log('Second thaw',policy,g.stock.food,'food',g.stock.grain,'grain')
}
for(const route of ['pier','bread','housing']){
  const g=fresh(),trace={version:1,base:fresh(),orders:[]}
  const plan=[...opening,...(route==='pier'?[[2,'dock']]:baking),...(route==='housing'?housing:[])]
  for(let t=0;t<1080;t++){
    if(t===420){
      assert.equal(plan.length,0)
      assert.equal(needs(g).logs,route==='housing'?4:20)
      if(route==='housing'){
        assert.equal(beds(g),4)
        assert(g.totalBread>=18)
        plan.push([13,'pair'],[14,'pair'],[2,'ice'])
      }
    }
    if(plan.length){
      const [at,action]=plan[0]
      if(order(g,at,action)){plan.shift();trace.orders.push({time:g.time,at,action})}
    }
    if(t===540){
      if(route==='pier')assert(g.lastHard>0)
      else assert.equal(g.lastHard,0)
      if(route==='housing')assert.equal(g.lastHelped,4)
      console.log(route,'difficult nights',g.lastHard,'households helped',g.lastHelped)
    }
    if(t===195||t===430||t===605){
      const resumed=replay(JSON.parse(JSON.stringify(trace)),t)
      assert.equal(JSON.stringify(resumed),JSON.stringify(g))
    }
    tick(g)
    assert(Object.values(g.stock).every(x=>x>=0&&Number.isInteger(x)))
  }
  assert.equal(g.winters,2)
  if(route==='housing')assert.equal(g.lastHard,0)
  assert.deepEqual(replay(trace,1080),g)
}
// Island support cannot be solved every year with four instant taps.
// Later appeals compete with housing and baking for their actual inputs.
for(const [winter,resource,cost] of [[1,'planks',2],[2,'grain',3]]){
  const g=fresh()
  g.time=winter*540+420
  g.stock={food:32,logs:24,grain:0,planks:0}
  assert(!order(g,13,'share'))
  g.stock[resource]=4*cost
  for(let i=0;i<4;i++){
    const site=13+Math.floor(i/2)
    assert(order(g,site,'share'))
    assert(!order(g,site,'share'))
    assert.equal(g.helped,i)
    advance(g,19)
    assert.equal(g.helped,i+1)
    assert.equal(g.stock[resource],cost*(3-i))
  }
  assert(!order(g,13,'share'))
  advance(g,44)
  assert.deepEqual(g.thawCargo,{food:5,logs:6})
  assert.equal(g.lastHelped,4)
  assert.equal(g.helped,0)
  assert.deepEqual(g.shore.map(s=>s.homes),[2,2])
}
const late=fresh()
late.time=521;late.stock.logs=20
assert(!order(late,13,'share'))
const boat=fresh()
assert(!order(boat,10,'yard')&&!order(boat,11,'field'))
assert(order(boat,10,'cut'))
assert.equal(boat.jobs[0].route,'canoe')
assert.equal(issue(boat,{at:13,action:'share'}),'Canoe in use')
advance(boat,15)
assert(order(boat,10,'cancel'))
assert.equal(boat.plots[10].stock,15)
assert(order(boat,10,'cut'))
advance(boat,36)
assert.equal(boat.stock.logs,5)
assert(order(boat,13,'share'))
assert(order(boat,13,'cancel'))
assert.equal(boat.stock.logs,5)
assert.equal(boat.stock.food,3)
const split=fresh()
split.time=382;split.stock.food=22;split.stock.logs=29
assert(order(split,13,'pair'))
assert(!order(split,14,'share'))
advance(split,38)
assert.equal(split.stock.food,25)
assert.equal(split.shore[0].returned,2)
assert(order(split,14,'pair'))
advance(split,120)
assert.equal(split.stock.food,3)
assert.equal(split.stock.logs,11)
assert.equal(split.lastHard,0)
assert.deepEqual(split.thawCargo,{logs:6})
assert.equal(split.jobs.length,0)
const ice=fresh()
ice.time=383;ice.stock.logs=10
assert(!order(ice,13,'pair'))
assert(order(ice,13,'share'))
advance(ice,29)
assert(!order(ice,13,'pair'))
assert(!order(ice,10,'cut'))
const single=fresh()
single.time=391;single.stock.food=25;single.stock.logs=26
assert(order(single,13,'share'))
advance(single,29)
assert.equal(single.stock.food,25) // ate 2, got 2 back
assert.equal(single.shore[0].returned,1)
assert(order(single,13,'share'))
advance(single,120)
assert.deepEqual(single.thawCargo,{food:3})
assert.equal(single.stock.food,12)
assert.equal(single.stock.logs,2)
assert.equal(single.lastHard,0)
assert.equal(single.lastHelped,2)
const bridged=fresh()
bridged.stock.logs=30;bridged.stock.food=30
assert(order(bridged,9,'bridge'))
assert(order(bridged,10,'cut'))
advance(bridged,28)
assert.equal(bridged.jobs[0].route,'canoe')
assert(order(bridged,13,'pair')&&order(bridged,14,'pair'))
assert.equal(bridged.jobs[1].route,'bridge')
advance(bridged,28)
assert.equal(bridged.helped,4)
assert.equal(bridged.stock.logs,25)
// A complete game using only issued orders. Early warmth and home improvements persist.
const succession=fresh()
succession.time=540;succession.winters=1
succession.stock.food=30
for(const i of [1,3,10]){
  succession.plots[i].stock=3
  assert(order(succession,i,'cut'))
}
advance(succession,105)
assert.equal(succession.plots[1].stock,6)
assert.equal(succession.plots[3].stock,0)
assert.equal(succession.plots[10].stock,0)
advance(succession,25)
assert.equal(succession.plots[3].stock,6)
advance(succession,46)
assert.equal(succession.plots[10].stock,15)
const village=fresh(),history={version:1,base:fresh(),orders:[]}
function send(at,action){
  const o={at,action}
  for(let t=0;issue(village,o)&&t<540;t++)tick(village)
  assert.equal(issue(village,o),null,action+' at '+village.time+' '+issue(village,o))
  history.orders.push({...o,time:village.time})
  assert(order(village,at,action))
}
assert(!order(village,15,'frame'))
for(const [i,a] of [...opening,...baking,...housing,[13,'pair'],[14,'pair']])send(i,a)
advance(village,540-village.time)
assert.equal(village.warmWinter,1)
assert.equal(village.lastHelped,4)
assert(!order(village,0,'invite'))
const thaw=structuredClone(village)
assert.equal(issue(thaw,{at:16,action:'frame'}),'Build the bridge first')
// Test the same well-supplied thaw with and without an existing crossing.
for(const bridge of [false,true])for(const at of [15,16])for(const meal of ['shared','loaves']){
  const g=structuredClone(thaw)
  if(bridge)g.plots[9].building='bridge'
  const trace={base:structuredClone(g),orders:[],version:1}
  function doJob(site,action){
    const o={at:site,action}
    while(issue(g,o)&&g.time<1080)tick(g)
    assert.equal(issue(g,o),null,action+' at '+g.time)
    trace.orders.push({...o,time:g.time})
    assert(apply(g,o))
  }
  doJob(6,'saw');doJob(12,'house')
  if(at===16&&!bridge)doJob(9,'bridge')
  if(at===15)doJob(6,'saw')
  doJob(0,'invite')
  doJob(at,'frame')
  assert(!order(g,31-at,'frame'))
  const stock={...g.stock}
  doJob(at,'cancel')
  assert.equal(g.hallAt,undefined)
  assert.equal(g.stock.logs,stock.logs+(at===16?4:6))
  assert.equal(g.stock.planks,stock.planks+(at===16?0:4))
  doJob(at,'frame')
  doJob(6,'saw');doJob(at,'roof')
  assert.equal(g.hallAt,at)
  assert(!order(g,31-at,'roof'))
  while(g.roofBooked&&g.time<1000)tick(g)
  assert.equal(g.jobs.filter(j=>j.at===at).length,4)
  const during=structuredClone(g)
  assert(order(during,at,'cancel'))
  assert.equal(during.stock.planks,g.stock.planks+4)
  assert.equal(during.stock.logs,g.stock.logs+4)
  assert.equal(during.hall,1)
  assert(!during.jobs.some(j=>j.at===at))
  assert(!order(during,31-at,'frame'))
  assert.deepEqual(replay(trace,g.time),g)
  doJob(at,meal)
  assert.equal(g.hall,2)
  assert(g.celebrated)
  assert.deepEqual(replay(trace,g.time),g)
  console.log(bridge?'Existing bridge':'Unbridged',sites[at].name,g.meal,g.time,'saw batches',trace.orders.filter(o=>o.action==='saw').length,'logs',g.stock.logs)
}
// A working four-person camp can reserve and cancel a roof. Ordinary
// production yields to the booked crew. With six people two keep working.
for(const population of [4,6]){
  const g=fresh()
  Object.assign(g,{winters:1,time:540,hall:1,hallAt:15,population})
  Object.assign(g.stock,{logs:10,planks:4,food:20})
  g.plots[1].building='yard';g.plots[2].building='dock'
  tick(g)
  assert.equal(g.jobs.length,2)
  assert(order(g,15,'roof'))
  if(population===4){
    assert(g.roofBooked)
    const canceled=structuredClone(g)
    assert(order(canceled,15,'cancel'))
    assert.equal(canceled.stock.planks,4)
    assert.equal(canceled.stock.logs,10)
    assert(!order(canceled,15,'cancel'))
    advance(g,32)
  }
  assert(!g.roofBooked)
  assert.equal(g.jobs.filter(j=>j.at===15).length,4)
  assert.equal(g.jobs.length,population)
  advance(g,60)
  assert.equal(g.hall,2)
  assert.equal(g.stock.planks,0)
}
send(6,'saw');send(12,'house');send(0,'invite')
assert.equal(village.population,6)
send(6,'saw');send(15,'frame')
assert.equal(village.jobs.filter(j=>j.at===15).length,2)
const paid={...village.stock}
send(15,'cancel')
assert.equal(village.stock.logs,paid.logs+6)
assert.equal(village.stock.planks,paid.planks+4)
assert(!village.jobs.some(j=>j.at===15))
send(15,'frame')
send(6,'saw');send(15,'roof')
assert(!order(village,15,'shared'))
send(15,'shared')
assert(village.celebrated>=540&&village.celebrated<1080)
assert(!order(village,15,'shared'))
assert.deepEqual(replay(history,village.time),village)
console.log('Veillée at',village.celebrated,'stock',village.stock)
advance(village,540)
assert.deepEqual(replay(history,village.time),village)
// Hold the opening fixed on each bank, vary only the welcome. These are
// earned starts, including every ice trip and the post-thaw seasonal runs.
for(const bakery of [true,false]){
  const openingPlan=[...opening,...baking,...housing].filter(([,a])=>bakery?a!=='dock':a!=='field'&&a!=='oven')
  const times=[]
  for(const welcome of ['invite',bakery?'inviteBread':'invitePier']){
    const g=fresh(),trace={version:1,base:fresh(),orders:[]}
    function send(at,action){
      const o={at,action}
      for(let t=0;t<540&&issue(g,o);t++)tick(g)
      assert(apply(g,o),action+' at '+g.time)
      trace.orders.push({...o,time:g.time})
    }
    for(const [at,a] of [...openingPlan,[13,'pair'],[14,'pair'],[6,'saw'],[12,'house']]){
      send(at,a)
      if(a==='oven')send(5,'hold')
    }
    if(bakery){send(2,'fish');send(2,'fish')}
    assert(!order(g,0,welcome))
    advance(g,420-g.time)
    for(let i=0;i<4;i++){send(2,'ice');advance(g,27)}
    advance(g,540-g.time)
    assert.equal(g.warmWinter,1)
    assert.equal(g.stock.food,bakery?4:3)
    assert(!order(g,0,bakery?'invitePier':'inviteBread'))
    assert.equal(invitationReady(g),bakery)
    send(0,welcome)
    const arrival=g.time
    if(welcome==='inviteBread')assert.deepEqual([g.stock.grain,g.stock.food,g.stock.logs],[2,4,18])
    if(welcome==='invitePier')assert.equal(g.stock.food,1)
    assert(!order(g,0,'invite'))
    assert.deepEqual(replay(trace,arrival),g)
    const meal=bakery?'loaves':welcome==='invitePier'?'feast':'shared'
    for(const [at,a] of [[6,'saw'],[15,'frame'],[6,'saw'],[15,'roof'],[15,meal]])send(at,a)
    assert.equal(g.meal,meal)
    assert(g.time<960)
    assert.deepEqual(replay(trace,g.time),g)
    times.push(arrival)
    console.log(bakery?'Bakery':'Pier',welcome,arrival,meal,g.time)
  }
  assert(times[1]<times[0])
}
// A third ice trip earns a memory. A missed meal must not disqualify
// the same six settled neighbors after they have paid off their debt.
for(const trips of [2,3]){
  const g=fresh(),trace={version:1,base:fresh(),orders:[]}
  function send(at,action){
    const o={at,action}
    for(let t=0;t<540&&issue(g,o);t++)tick(g)
    assert(apply(g,o),action+' at '+g.time)
    trace.orders.push({...o,time:g.time})
  }
  for(const [at,a] of [...opening,...baking,...housing,[13,'pair'],[14,'pair'],[6,'saw'],[12,'house']]){
    if(a!=='field'&&a!=='oven')send(at,a)
  }
  advance(g,420-g.time)
  for(let i=0;i<trips;i++)send(2,'ice')
  advance(g,540-g.time)
  assert.equal(g.hunger,trips===2?1:0)
  assert.equal(g.warmWinter,trips===2?0:1)
  send(0,'invitePier')
  assert.equal(g.time,601)
  for(const [at,a] of [[6,'saw'],[15,'frame'],[6,'saw'],[15,'roof']])send(at,a)
  while(g.time<843&&issue(g,{at:15,action:'feast'}))tick(g)
  assert.deepEqual([g.time,g.hall,g.stock.food,g.stock.logs],[843,2,15,20])
  for(const debt of ['hunger','cold']){
    const blocked=structuredClone(g)
    blocked[debt]=1
    assert.equal(issue(blocked,{at:15,action:'feast'}),'Meet urgent needs first')
    assert.equal(issue(blocked,{at:15,action:'loaves'}),'Meet urgent needs first')
  }
  const late=structuredClone(g)
  advance(late,960-late.time)
  assert.equal(quietNights(late),0)
  assert.equal(winterForecast(late)?.supperIn,0)
  assert(!issue(g,{at:15,action:'feast'}))
  send(15,'feast')
  assert.equal(g.celebrated,843)
  assert.equal(g.stock.food,3)
  assert.deepEqual(replay(JSON.parse(JSON.stringify(trace)),g.time),g)
  console.log(trips,'ice trips, supper at',g.time,'warm winter',g.warmWinter)
}
// The two invitations have different menus. Store the surplus with
// ordinary workers and preserve four grain for the bakery.
for(const welcome of ['invite','invitePier']){
  const g=fresh(),trace={version:1,base:fresh(),orders:[]}
  function send(at,action){
    const o={at,action}
    for(let t=0;t<540&&issue(g,o);t++)tick(g)
    assert(apply(g,o),action+' at '+g.time)
    trace.orders.push({...o,time:g.time})
  }
  for(const [at,a] of [...opening,...baking,...housing,[13,'pair'],[14,'pair'],[6,'saw'],[12,'house'],[5,'hold']])send(at,a)
  advance(g,420-g.time)
  for(let t=0;t<4;t++){send(2,'ice');advance(g,27)}
  advance(g,540-g.time)
  send(0,welcome)
  assert.equal(foodTarget(g),24)
  for(const [at,a] of [[6,'saw'],[15,'frame'],[6,'saw'],[15,'roof']])send(at,a)
  const pier=welcome==='invitePier'
  // Hold all later orders constant. The fishers can cook only once.
  // At the first table, spending their help on the welcome reverses
  // which menu gets this same settlement through winter unaided.
  const first=structuredClone(g)
  advance(first,653-first.time)
  for(const menu of [pier?'feast':'shared','loaves']){
    const prediction=supperPreview(first,menu)
    const short=pier?menu==='feast':menu==='loaves'
    assert.equal(prediction.shortage,short?'food':undefined)
    const branch=structuredClone(first)
    assert(order(branch,15,menu))
    advance(branch,1080-branch.time)
    assert.equal(branch.lastHard,short?1:0)
    assert.deepEqual(branch.supperStores,prediction)
  }
  if(pier){send(6,'saw');send(13,'pair')}
  advance(g,959-g.time)
  assert.equal(foodTarget(g),pier?36:32)
  if(pier)tick(g) // the island delivery is still outstanding until freeze
  const meal=pier?'feast':'shared'
  const before=structuredClone(g)
  const result=supperPreview(g,meal)
  assert.deepEqual(g,before)
  assert.deepEqual(result,{food:pier?28:24,logs:20})
  assert.equal(g.stock.grain,4)
  send(15,meal)
  assert.equal(foodTarget(g),24)
  advance(g,1080-g.time)
  assert.deepEqual([g.lastHard,g.hunger,g.cold],[0,0,0])
  assert.deepEqual(g.supperStores,result)
  assert.deepEqual(replay(JSON.parse(JSON.stringify(trace)),1080),g)
}
// A baker can make surplus with a spare log. Heating and held grain
// take precedence. No free supply appears on departure.
for(const [logs,grain,start,expectedWait] of [[8,6,false,'heat'],[9,4,false,'grain'],[9,6,true,undefined]]){
  const g=structuredClone(ready)
  g.time=900;g.celebrated=0;g.stock={food:24,grain,logs,planks:0}
  g.plots[5].hold=true
  assert.equal(foodStop(g,g.plots[5]),expectedWait)
  tick(g)
  assert.equal(g.jobs.some(j=>j.what==='Baking'),start)
  assert.equal(g.stock.logs,start?8:logs)
  assert.equal(g.stock.food,24)
}
// Shared foodStop() explains why early piers and ovens stop in both Two shores and Cap aux Pins.
for(const upriver of [false,true]){
  const g=fresh(upriver)
  g.plots[2].building='dock';g.plots[4].building='oven'
  Object.assign(g.stock,{food:24,logs:4,grain:4})
  assert.equal(foodStop(g,g.plots[2]),'food')
  assert.equal(foodStop(g,g.plots[4]),'food')
  g.plots[2].rest=true
  assert.equal(foodStop(g,g.plots[2]),'paused')
  g.plots[2].rest=false
  g.roofBooked=true
  assert.equal(foodStop(g,g.plots[2]),'crew')
  assert.equal(foodStop(g,g.plots[4]),'crew')
  delete g.roofBooked
  g.stock.food=20;g.catchLeft=0
  assert.equal(foodStop(g,g.plots[2]),'fishedOut')
  g.stock.grain=0
  assert.equal(foodStop(g,g.plots[4]),'grain')
  g.stock.grain=4;g.stock.logs=0
  assert.equal(foodStop(g,g.plots[4]),'logs')
}
// At freeze one menu spends food, the other fuel. A single meal
// before freeze or a working oven can change the answer.
for(const [time,food,logs] of [[960,24,10],[960,36,8],[959,36,10],[1079,6,4],[943,36,10]]){
  for(const action of ['feast','loaves']){
    const g=structuredClone(ready)
    g.celebrated=0;g.time=time;g.stock={food,logs,grain:4,planks:0}
    const outcome=supperPreview(g,action)
    if(!order(g,15,action)){assert(!outcome);continue}
    let first
    while(g.time<1080){
      tick(g)
      if(!first&&(g.hunger||g.cold))first=g.time-time
    }
    assert.equal(outcome.inSeconds,first)
    assert.deepEqual(g.supperStores,outcome)
  }
}
// One welcome cannot be claimed again by replacing the pier. A new run
// adds two ordinary loads to the shoal, never straight into stores.
const hosts=fresh()
Object.assign(hosts,{time:540,winters:1,warmWinter:1,hall:2,hallAt:15})
Object.assign(hosts.stock,{logs:20,food:18})
for(const i of [4,7,8])hosts.plots[i].building='house'
hosts.plots[2].building='dock';hosts.plots[2].rest=true
hosts.shore[0].homes=1
assert(!order(hosts,0,'invitePier'))
hosts.shore[0].homes=hosts.shore[1].homes=2
const saved=structuredClone(hosts)
assert(order(hosts,0,'invitePier'))
assert(order(hosts,2,'remove')&&order(hosts,2,'dock'))
advance(hosts,30)
assert(!order(hosts,15,'shared'))
assert.equal(hosts.stock.food,12)
assert(order(hosts,15,'feast'))
assert.equal(hosts.stock.food,0)
assert(order(saved,0,'invite'))
advance(saved,140)
assert.equal(saved.catchLeft,17)
assert.equal(saved.stock.food,1)
saved.stock.food=8;saved.time=960
assert.equal(winterForecast(saved).supperIn,0)
assert(order(saved,15,'shared'))
assert.equal(saved.stock.food,0)
assert(!order(saved,15,'shared'))
// A second fisher only leaves with the first. A partial last basket is
// legitimate, and fish in transit must never count as delivered food.
function fishingCamp(time=680){
  const g=fresh()
  Object.assign(g,{time,winters:1,population:6,catchLeft:17})
  g.plots[2].building='dock';g.shore[0].homes=2
  return g
}
const catchCrew=g=>g.jobs.filter(j=>j.at===2&&j.kind==='auto')
for(const [count,pantry,workers] of [[0,0,0],[1,5,1],[4,5,1],[5,5,2],[8,5,2],[17,19,2],[17,20,1],[17,24,0]]){
  const g=fishingCamp()
  g.catchLeft=count;g.stock.food=pantry
  tick(g)
  const fishing=catchCrew(g)
  assert.equal(fishing.length,workers)
  assert.equal(new Set(fishing.map(j=>j.id)).size,workers)
  assert.equal(g.stock.food,pantry)
  const amount=Math.min(count,workers*4)
  assert.equal(g.catchLeft,count-amount)
  if(workers){
    assert(!order(g,2,'cancel')&&!order(g,2,'remove'))
    assert(order(g,2,'pause'))
    const trace={version:1,base:structuredClone(g),orders:[]}
    advance(g,22)
    assert.equal(g.stock.food,pantry)
    advance(g,15)
    assert.equal(g.stock.food,pantry+amount)
    assert.equal(catchCrew(g).length,0)
    assert.deepEqual(replay(trace,g.time),g)
  }
}
for(const limit of ['four','one home','oven','roof','food coming']){
  const g=fishingCamp()
  g.stock.logs=20;g.stock.grain=4
  if(limit==='four')g.population=4
  if(limit==='one home')g.shore[0].homes=1
  if(limit==='oven'||limit==='food coming'){
    g.plots[5].building='oven'
    if(limit==='oven'){
      for(const [i,a] of [[1,'cut'],[3,'cut'],[10,'cut'],[4,'field']])assert(order(g,i,a))
    }else g.stock.food=14
  }
  if(limit==='roof'){
    g.stock.planks=4;g.hallAt=15;g.hall=1
    assert(order(g,15,'roof'))
    assert(order(g,1,'cut'))
  }
  tick(g)
  assert.equal(catchCrew(g).length,1,limit)
  if(limit==='oven')assert(g.jobs.some(j=>j.what==='Baking'))
}
for(const [start,lands] of [[941,true],[942,false]]){
  const g=fishingCamp(start)
  tick(g)
  assert.equal(catchCrew(g).length,2)
  advance(g,959-start)
  assert.equal(catchCrew(g).length,lands?2:0)
  assert.equal(order(g,2,'cancel'),false)
  assert.equal(options(g,2).includes('ice'),!lands)
  advance(g,6)
  assert.equal(g.stock.food,lands?10:2) // meal at 945, then both baskets or neither
  assert.equal(g.catchLeft,0)
  assert.equal(catchCrew(g).length,0)
}
// Deterministic exploratory agent uses the player's legal orders only.
for(let seed=1;seed<=10;seed++){
  let n=seed
  const pick=size=>((n=Math.imul(1664525,n)+1013904223>>>0)%size)
  const g=fresh()
  for(let t=0;t<1620;t++){
    if(t%7===0){
      const moves=sites.flatMap((_,at)=>options(g,at).map(action=>({at,action}))).filter(o=>!issue(g,o))
      if(moves.length)assert(apply(g,moves[pick(moves.length)]))
    }
    tick(g)
    assert.equal(new Set(g.jobs.map(j=>j.id)).size,g.jobs.length)
    assert(g.jobs.length<=g.population && g.catchLeft>=0)
    assert(Object.values(g.stock).every(x=>x>=0 && Number.isInteger(x)))
  }
}
console.log('PASS two-year routes, freeze, shortages, refunds, bridge, replay and 30 exploratory years')
