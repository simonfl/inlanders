import assert from 'node:assert/strict'
import {fresh,tick,available,issue,apply,beds,built,replay} from './client/src/year/game.ts'

export function buildVillage(brace=false){
  const g=fresh(true)
  const trace={version:1,base:structuredClone(g),orders:[]}
  const wait=predicate=>{
    const end=g.time+1100
    while(!predicate()){
      tick(g)
      assert.ok(available(g)>=0&&Object.values(g.stock).every(n=>n>=0))
      if(g.time>=end)throw Error(JSON.stringify({last:trace.orders.slice(-4),g}))
    }
  }
  const order=(at,action)=>{
    wait(()=>!issue(g,{at,action}))
    trace.orders.push({time:g.time,at,action})
    assert(apply(g,{at,action}))
  }
  order(1,'cut');order(3,'cut');order(2,'fish');order(4,'clear')
  order(1,'yard');order(2,'dock');order(6,'clear')
  order(12,'clear');order(20,'clear');order(4,'field');order(5,'mill')
  order(5,'supply');order(3,'yard');order(12,'oven')
  order(6,'house');order(7,'house');order(8,'house')
  order(9,'bridge');order(13,'pair');order(14,'pair')
  order(0,'invite')
  order(19,'clear');order(17,'quarry');if(brace)order(17,'brace');order(11,'field');order(19,'house');order(20,'field')
  order(18,'quay');order(0,'inviteBread');order(24,'clear');order(24,'house')
  order(15,'frame');order(0,'invite');order(15,'roof')
  order(15,'shared')
  assert.equal(g.population,10)
  assert.equal(beds(g),10)
  assert.ok(built(g,'quay')&&g.celebrated)
  assert.deepEqual(replay(trace,g.time),g)
  return {trace,g}
}
