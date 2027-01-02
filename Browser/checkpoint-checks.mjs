import assert from 'node:assert/strict'
import {fresh} from './client/src/year/game.ts'
import {remember,previousGatherings,describe} from './client/src/year/gatherings.ts'
import {openCheckpoint,preference} from './client/src/year/checkpoint.ts'

// Deliberately fail the primary write after loading a backup. Use an isolated
// storage double so this script cannot touch a real browser's saves.
const data=new Map()
let failKey='',blockedRemoval='',denied=false
Object.defineProperty(globalThis,'localStorage',{configurable:true,get(){
  if(denied)throw new Error('storage denied')
  return {
    getItem:k=>data.get(k)??null,
    setItem(k,v){if(k===failKey)throw Error('quota');data.set(k,v)},
    removeItem:k=>{if(k===blockedRemoval)throw Error('denied');data.delete(k)}
  }
}})
const load=()=>openCheckpoint('camp',JSON.parse)
const started=performance.now()
for(let i=0;i<20;i++){
  data.clear()
  const a=load(),b=load()
  const finished=JSON.stringify({time:674+i,celebrated:674,marks:[200,209]})
  assert.equal(a.write(finished),'ok')
  assert.equal(b.write('{"time":2}'),'stale')
  assert.equal(b.write(null),'stale')
  const before=load()
  assert.equal(before.write('{"time":700}'),'ok')
  data.set('camp','{')
  const recovered=load()
  assert(recovered.recovered)
  assert.deepEqual(recovered.value,JSON.parse(finished))
  failKey='camp'
  assert.equal(recovered.write(finished),'unavailable')
  assert.equal(data.get('camp-old'),finished)
  assert.deepEqual(load().value,recovered.value)
  failKey=''
  assert.equal(recovered.write(finished),'ok')
  assert(!load().recovered)
  assert.equal(load().write(null),'ok')
  assert.equal(recovered.write(finished),'stale')
  assert.equal(data.size,0)
}
// Both tabs load the only remaining copy and neither has space to repair
// the primary. Once one resets, the other must not restore the old village.
data.clear()
data.set('camp-old','{"time":900}')
const former=load(), current=load()
failKey='camp'
for(const tab of [former,current]){
  assert(tab.recovered && tab.watches('camp-old') && tab.watches(null))
  assert.equal(tab.write(JSON.stringify(tab.value)),'unavailable')
}
assert.equal(current.write(null),'ok')
failKey=''
assert.equal(current.changed(),false)
assert(former.changed())
assert.equal(former.write(JSON.stringify(former.value)),'stale')
assert.equal(former.write(null),'stale')
assert.equal(data.size,0)
assert.equal(current.write('{"time":1}'),'ok')
assert(!current.watches('camp-old') && current.watches('camp'))
data.clear()
for(const key of ['camp','camp-old']){
  data.set('camp','{')
  data.set('camp-old','{"time":900}')
  const recovering=load()
  blockedRemoval=key
  assert.equal(recovering.write(null),'unavailable')
  assert.equal(load().value.time,900)
  blockedRemoval=''
  assert.equal(recovering.write(null),'ok')
  assert.equal(load().value,undefined)
}
// Only distinct tables belong to this device. Starting another camp
// can clear a save without clearing the dinners it has hosted.
const key='inlanders-veillees-1'
data.clear()
const g=fresh()
assert(!remember(g))
assert.deepEqual(previousGatherings(g),[])
g.celebrated=620
for(const hallAt of [15,16])for(const meal of ['shared','loaves','feast']){
  Object.assign(g,{hallAt,meal})
  assert(remember(g))
  assert(remember(g))
}
assert.equal(previousGatherings(g).length,5)
assert.equal(previousGatherings(fresh()).length,6)
assert.equal(describe(previousGatherings(fresh())[0]),'Island hall · Harvest supper')
g.hallAt=15;g.meal='loaves'
const before=data.get(key)
failKey=key
assert(!remember(g))
assert.equal(data.get(key),before)
failKey=''
assert(remember(g))
assert.equal(previousGatherings(fresh()).length,6)
assert.equal(describe(previousGatherings(fresh())[0]),'Hearth hall · Fresh bread')
data.set(key,'[{"site":15,"meal":"<invalid>"}]')
assert.deepEqual(previousGatherings(fresh()),JSON.parse(before))
data.delete(key+'-old')
assert.deepEqual(previousGatherings(fresh()),[])
data.set(key,JSON.stringify(Array(6).fill({site:15,meal:'shared'})))
assert.equal(previousGatherings(fresh()).length,1)
denied=true
assert(!remember(g))
assert.deepEqual(previousGatherings(fresh()),[])
console.log('PASS distinct gatherings, rejected and corrupt writes, backup, denied storage')
assert.equal(load().write('payload'),'unavailable')
assert.equal(preference('sound'),true)
assert.equal(preference('sound',false),false)
console.log('PASS 20 stale writer, reset, fallback, failed-write recovery trials and denied preferences in',Math.ceil(performance.now()-started),'ms')
