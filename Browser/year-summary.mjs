// Read-only review of the current seasonal checkpoint on the laptop.
// A mark has second precision, so include all orders at that second.
import {readFile} from 'node:fs/promises'
import {join} from 'node:path'
import {departureReview,islandReview} from './rapids-review.mjs'
import {chapterLabel} from './client/src/year/levels.ts'
import {stateChecksum} from './client/src/year/villageSave.ts'
import {roadReplay} from './client/src/year/winterRoad.ts'
import {lotPillars,lotReplay,lotYear,lotBridgeBuilt,lotWaterMillType,isRapids} from './client/src/year/longLots.ts'
import {seigCrossingBuilt,seigHasBonus,seigReplay,seigYear} from './client/src/year/seigneury.ts'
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
  const isSeig=trace.base.seigneury===true
  const isRoad=trace.base.road===true
  const isLots=trace.base.lots===true
  const restore=isSeig?seigReplay:isRoad?roadReplay:isLots?lotReplay:replay
  const end=restore(trace,time)
  if(stateChecksum(end)!==run.sum)throw Error('Replay mismatch for '+id+'. Check the game version and recording.')
  // Report only deliberate ending controls. A tap doesn't confirm navigation.
  const endingTaps=(run.events??[]).filter(e=>e.view==='keep tending'||e.view==='tap onward'||e.view?.startsWith('tap onward · '))
    .map(({time,view})=>({time,view}))
  const header=level=>({id,level,chapter:chapterLabel(level),revision:run.revision,from:trace.base.time,through:time,endingTaps})
  if(isSeig){
    const describe=g=>({
      year:seigYear(g),pair:g.families,wishes:g.families.filter(f=>seigHasBonus(g,f)),
      crossing:seigCrossingBuilt(g),stock:g.stock,owed:{food:g.hunger,logs:g.cold},
      trips:{total:g.sledTrips,stone:g.stoneTrips,wood:g.woodTrips},moves:g.moves,
      rescues:g.rescues,firstShortage:g.firstShortage??null,jobs:g.jobs.map(j=>j.what),
    })
    const moments=marks.map(t=>{
      if(t<trace.base.time)return {time:t,detail:'Before the retained checkpoint'}
      return {time:t,afterSameSecondOrders:true,...describe(restore(trace,t))}
    })
    console.log(JSON.stringify({...header('seigneury'),
      celebrated:end.celebrated||null,arrival:end.arrival??null,...describe(end),retainedOrders:trace.orders,moments},null,2))
    return
  }
  if(isLots){
    const describe=g=>({
      year:lotYear(g),population:g.population,stock:g.stock,owed:{food:g.hunger,logs:g.cold},
      winters:g.winters,warmWinters:g.warmWinters,bread:g.totalBread,trades:g.tradesDone,
      ...(isRapids(g) ? {mill:lotWaterMillType(g),bridge:lotBridgeBuilt(g),convoy:g.convoy??null} :
        g.boats ? {boats:g.boats} : {pillars:lotPillars(g).filter(p=>p.done).map(p=>p.key)}),
      jobs:g.jobs.map(j=>j.what),
    })
    const moments=marks.map(t=>{
      if(t<trace.base.time)return {time:t,detail:'Before the retained checkpoint'}
      return {time:t,afterSameSecondOrders:true,...describe(restore(trace,t))}
    })
    console.log(JSON.stringify({...header(isRapids(end)?6:end.map==='headland'?5:4),
      ...(isRapids(end) ? {
        launched:end.celebrated||null,departure:departureReview(run),islandExchange:islandReview(trace,end),
        islandOfferOpenedAt:run.events?.find(e=>e.view==='sheet A return favor')?.time??null,
      } : end.boats ? {reliefComplete:end.celebrated||null} : {chartered:end.celebrated||null}),arrival:end.arrival,
      ...describe(end),retainedOrders:trace.orders,moments},null,2))
    return
  }
  if(isRoad){
    const describe=g=>({
      plan:g.plan,stock:g.stock,owed:{food:g.hunger,logs:g.cold},shortages:g.hard,
      freezes:g.coldEvents,relit:g.coldRecoveries,pass:g.passCleared,
      families:Object.values(g.outposts).filter(o=>o.open).map(o=>({name:o.kind,heat:o.warmth,delivered:o.hauled})),
      jobs:g.jobs.map(j=>j.what)
    })
    const moments=marks.map(t=>{
      if(t<trace.base.time)return {time:t,detail:'Before the retained checkpoint'}
      return {time:t,afterSameSecondOrders:true,...describe(restore(trace,t))}
    })
    console.log(JSON.stringify({...header(3),
      rescue:end.celebrated||null,arrival:end.arrival,forecast:end.convoyStores,
      ...describe(end),retainedOrders:trace.orders,moments},null,2))
    return
  }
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
  console.log(JSON.stringify({...header(end.upriver?2:1),
    served:end.celebrated||null,menu:end.meal,hall:end.hallAt,forecast:end.supperStores,
    retainedThroughSupper:counts(orders),retainedAfterFirstThaw:counts(orders.filter(o=>o.time>=540)),moments},null,2))
}
