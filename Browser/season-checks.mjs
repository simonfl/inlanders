import assert from 'node:assert/strict'
import {fresh,apply,advance,replay,tick,needs,accessible,beds,options,sites,issue} from './client/src/year/game.ts'

const order=(game,at,action)=>apply(game,{at,action})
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
const opening=[[1,'cut'],[3,'cut'],[2,'fish'],[1,'yard'],[3,'cut']]
const baking=[[4,'field'],[2,'fish'],[2,'fish'],[5,'oven'],[2,'dock']]
const housing=[[6,'mill'],[6,'saw'],[7,'house'],[6,'saw'],[8,'house']]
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
        plan.push([0,'share'],[0,'share'],[0,'share'],[0,'share'],[2,'ice'])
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
  assert(!order(g,0,'share'))
  g.stock[resource]=4*cost
  for(let i=0;i<4;i++){
    assert(order(g,0,'share'))
    assert(!order(g,0,'share'))
    assert.equal(g.helped,i)
    advance(g,19)
    assert.equal(g.helped,i+1)
    assert.equal(g.stock[resource],cost*(3-i))
  }
  assert(!order(g,0,'share'))
}
const late=fresh()
late.time=521;late.stock.logs=20
assert(!order(late,0,'share'))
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
