// Read-only review of the current seasonal checkpoint on the laptop.
// A mark has second precision, so include all orders at that second.
import {readFile} from 'node:fs/promises'
import {join} from 'node:path'
import {beds,homes,replay,year} from './client/src/year/game.ts'

const ids=process.argv.slice(2)
if(!ids.length)throw Error('Supply one or more seasonal recording IDs from artifacts/browser/years.')
for(const input of ids){
  try{await summarize(input)}
  catch(error){
    console.error(input,error.message)
    process.exitCode=1
  }
}

async function summarize(input){
  const id=input.toLowerCase().replaceAll('-','')
  if(!/^[a-f0-9]{32}$/.test(id))throw Error('Expected a seasonal recording ID.')
  const run=JSON.parse(await readFile(join('artifacts','browser','years',id+'.json'),'utf8'))
  const {trace,time,marks}=run
  const end=replay(trace,time)
  let sum=17
  for(const c of JSON.stringify(end))sum=(Math.imul(sum,31)+c.charCodeAt(0))>>>0
  if(sum.toString(16)!==run.sum)throw Error('Replay mismatch for '+id+'. Check the game version and recording.')
  const served=trace.orders.findIndex(o=>['feast','shared','loaves'].includes(o.action))
  const orders=trace.base.celebrated?[]:served<0?trace.orders:trace.orders.slice(0,served+1)
  const counts=list=>({
    orders:list.length,
    cuts:list.filter(o=>o.action==='cut').length,
    fishing:list.filter(o=>o.action==='fish'||o.action==='ice').length,
    saws:list.filter(o=>o.action==='saw').length,
    clearings:list.filter(o=>o.action==='clear').length,
    standingSawOrders:list.filter(o=>o.action==='supply').length,
    shoringOrders:list.filter(o=>o.action==='brace').length,
  })
  const moments=marks.map(t=>{
    if(t<trace.base.time)return {time:t,detail:'Before the retained checkpoint'}
    const g=replay(trace,t)
    const ambiguous=trace.orders.some(o=>o.time===t)||(t>0&&t===trace.base.time)
    return {time:t,detail:ambiguous?'Same-second order or checkpoint. State shown after all orders that second.':undefined,
      year:year(g),stock:g.stock,beds:beds(g),people:g.population,
      jobs:g.jobs.map(j=>j.what),guests:homes(g),hall:g.hall,owed:{food:g.hunger,logs:g.cold},
      nearby:trace.orders.filter(o=>Math.abs(o.time-t)<=10)}
  })
  console.log(JSON.stringify({id,level:end.upriver?2:1,revision:run.revision,from:trace.base.time,through:time,
    served:end.celebrated||null,menu:end.meal,hall:end.hallAt,forecast:end.supperStores,
    retainedThroughSupper:counts(orders),retainedAfterFirstThaw:counts(orders.filter(o=>o.time>=540)),moments},null,2))
}
