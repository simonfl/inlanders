import assert from 'node:assert/strict'
import {openCheckpoint,preference} from './client/src/year/checkpoint.ts'

// Deliberately fail the primary write after loading a backup. Use an isolated
// storage double so this script cannot touch a real browser's saves.
const data=new Map()
let failKey='',denied=false
Object.defineProperty(globalThis,'localStorage',{configurable:true,get(){
  if(denied)throw new Error('storage denied')
  return {
    getItem:k=>data.get(k)??null,
    setItem(k,v){if(k===failKey)throw Error('quota');data.set(k,v)},
    removeItem:k=>data.delete(k)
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
denied=true
assert.equal(load().write('payload'),'unavailable')
assert.equal(preference('sound'),true)
assert.equal(preference('sound',false),false)
console.log('PASS 20 stale writer, reset, fallback, failed-write recovery trials and denied preferences in',Math.ceil(performance.now()-started),'ms')
