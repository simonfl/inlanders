import {openCheckpoint} from './checkpoint.ts'
import {hall,islandHall,hallSite,sites,type Game,type Meal} from './game.ts'

const dishes:Record<Meal,string>={loaves:'Fresh bread',shared:'Shared catch',feast:'Harvest supper'}
type Gathering={site:number,meal:Meal}
export const menuName=(g:Game)=>dishes[g.meal!]
export const describe=({site,meal}:Gathering)=>sites[site].name+' · '+dishes[meal]

// A local keepsake for each distinct table, newest first. No save IDs,
// play traces, scores or untrusted display text enter this record.
function book(){
  return openCheckpoint('inlanders-veillees-1',raw=>{
    const rows=JSON.parse(raw)
    if(!Array.isArray(rows)||rows.length>6)throw Error('Unknown gatherings')
    const tables:Gathering[]=rows.map(({site,meal}):Gathering=>{
      if((site!==hall&&site!==islandHall)||typeof meal!=='string'||!Object.hasOwn(dishes,meal))
        throw Error('Unknown table')
      return {site,meal:meal as Meal}
    })
    return tables.filter((row,i)=>tables.findIndex(t=>t.site===row.site&&t.meal===row.meal)===i)
  })
}
export function previousGatherings(g:Game){
  return (book().value??[]).filter(row=>row.site!==hallSite(g)||row.meal!==g.meal)
}
export function remember(g:Game){
  if(!g.celebrated||!g.meal)return false
  const record=book(),rows=record.value??[]
  const site=hallSite(g),meal=g.meal
  if(rows[0]?.site===site&&rows[0].meal===meal)return true
  const other=rows.filter(row=>row.site!==site||row.meal!==meal)
  return record.write(JSON.stringify([{site,meal},...other].slice(0,6)))==='ok'
}
