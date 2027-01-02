// Pure integer-clock rules. The phone and Node both use these exact commands.
export type Resource = 'food'|'logs'|'grain'|'planks'|'stone'
export type Goods = Partial<Record<Resource, number>>
export type Point = {x:number,z:number}
type Terrain = 'camp'|'trees'|'fish'|'land'|'water'|'shore'|'hall'|'brush'|'rock'|'quay'
export type Site = Point & {name:string, terrain:Terrain, far?:boolean, fertile?:boolean, grove?:number}
export const sites:Site[]=[
  {name:'Hearth',x:-2,z:0,terrain:'camp'},
  {name:'Birch grove',x:-7,z:-4.5,terrain:'trees'},
  {name:'Fishing bend',x:3.25,z:3.8,terrain:'fish'},
  {name:'Pine ridge',x:-7,z:4.2,terrain:'trees'},
  {name:'Meadow',x:-2.8,z:-4.7,terrain:'land'},
  {name:'Orchard lane',x:-6.5,z:0,terrain:'land'},
  {name:'Lower bank',x:-2.7,z:4.4,terrain:'land'},
  {name:'River field',x:.7,z:-2.5,terrain:'land'},
  {name:'Landing',x:.65,z:2,terrain:'land'},
  {name:'Narrows',x:4.4,z:0,terrain:'water'},
  {name:'Cedar island',x:7.6,z:-4.95,terrain:'trees',far:true},
  {name:'Rich alluvium',x:9.15,z:3.6,terrain:'land',far:true},
  {name:'Upper pasture',x:-10,z:.5,terrain:'land'},
  {name:'Fishers',x:7.4,z:.15,terrain:'shore'},
  {name:'Woodcutters',x:10.45,z:.05,terrain:'shore'},
  {name:'Hearth hall',x:.65,z:-5.85,terrain:'hall'},
  {name:'Island hall',x:10.1,z:-3.55,terrain:'hall',far:true},
]
// Commands keep the same landmark indices. Cap aux Pins has its own geography.
// Each woodlot belongs to one grove, so the cost of clearing is local.
export const quarrySite=17,quaySite=18
export const upriverSites:Site[]=[
  {name:'Hearth',x:-2,z:3,terrain:'camp'},
  {name:'Birch grove',x:-9.8,z:-.4,terrain:'trees'},
  {name:'Herring cove',x:4.15,z:2.8,terrain:'fish'},
  {name:'Pine ridge',x:-8.6,z:10,terrain:'trees'},
  {name:'Hazel slope',x:-9.7,z:-4.7,terrain:'brush',grove:1},
  {name:'Chapel lane',x:-5.6,z:2.7,terrain:'land'},
  {name:'Sun hollow',x:-6.1,z:-.8,terrain:'brush',grove:1,fertile:true},
  {name:'Boat meadow',x:-1.8,z:-.9,terrain:'land'},
  {name:'Windward',x:1.2,z:3.2,terrain:'land'},
  {name:'South point',x:-1.8,z:-5.2,terrain:'brush',grove:1},
  {name:'Cedar stand',x:2.2,z:10.6,terrain:'trees'},
  {name:'The saddle',x:-2,z:6.8,terrain:'land'},
  {name:'Birch hollow',x:-9.7,z:3.45,terrain:'brush',grove:1},
  {name:'Fishers',x:7.1,z:-2.6,terrain:'shore'},
  {name:'Woodcutters',x:10.25,z:-1.7,terrain:'shore'},
  {name:'Bell tower',x:-5.8,z:-5.1,terrain:'hall'},
  sites[16], // Reserved for the alternative hall in Two shores only.
  {name:'Slate bluff',x:6.2,z:11.8,terrain:'rock'},
  {name:'Cape landing',x:7.1,z:6.8,terrain:'quay'},
  {name:'Maple rise',x:-5.8,z:6.4,terrain:'brush',grove:3},
  {name:'Alder run',x:1.7,z:7,terrain:'brush',grove:10,fertile:true},
  {name:'Fox trail',x:-10.1,z:6.6,terrain:'brush',grove:3},
  {name:'High pines',x:-10,z:14.1,terrain:'brush',grove:3},
  {name:'Sugar bush',x:-6.1,z:14.4,terrain:'brush',grove:3},
  {name:'Upper terrace',x:-3.1,z:10.4,terrain:'brush',grove:10,fertile:true},
  {name:'North point',x:2.6,z:14.6,terrain:'brush',grove:10},
  {name:'Cedar hollow',x:-2,z:14.2,terrain:'brush',grove:10},
]
export const clearing={logs:3,work:22}
export const grainYield=(s:Site)=>s.far||s.fertile?12:8
// A yard always has its own renewable stand. Clearing finishes on return.
// Include pending orders in previews so several orders cannot promise the same yield.
export function yardLogs(g:Game,at:number,preview=false){
  if(!g.upriver)return sites[at].far?7:4
  return 1+upriverSites.filter((s,i)=>s.grove===at&&!g.plots[i].cleared&&(!preview||busy(g,i)?.what!=='Clearing')).length
}
export const sitesFor=(g:Game)=>g.upriver?upriverSites:sites
export const isWoodlot=(g:Game,i:number)=>sitesFor(g)[i].terrain==='brush'&&!g.plots[i].cleared
export const plans={
  quarry:{name:'Slate quarry',cost:8,terrain:'rock',info:'Cut stone for the quay and tower. Shore up for larger loads.'},
  quay:{name:'Stone quay',cost:8,terrain:'quay',info:'Welcome more families and land 4 extra fish per run.'},
  yard:{name:'Wood yard',cost:5,terrain:'trees',info:'Renew and cut 4 logs at a time. Stops at 18 in store.'},
  dock:{name:'Fishing pier',cost:5,terrain:'fish',info:'Land 4 food per trip until freeze-up. Room for supper once the hall opens.'},
  field:{name:'Wheat field',cost:2,terrain:'land',info:'Plant before autumn. Harvest grain for the oven.'},
  oven:{name:'Clay oven',cost:4,terrain:'land',info:'Bake 2 grain and 1 log into 6 food. Faster near wheat.'},
  mill:{name:'Sawmill',cost:5,terrain:'land',info:'Order 4 planks for 2 logs. Each house needs one batch.'},
  house:{name:'Stone-hearth house',cost:4,terrain:'land',info:'Shelter two. Save 2 logs every winter night.'},
  bridge:{name:'Timber bridge',cost:6,terrain:'water',info:'Skip the canoe. Open an island wood yard and fertile field.'}
} as const
export type Plan=keyof typeof plans
export type Welcome='invite'|'inviteBread'|'invitePier'
export type Action=Plan|Welcome|'clear'|'brace'|'conserve'|'supply'|'stopSaw'|'shared'|'cut'|'fish'|'cancel'|'pause'|'hold'|'release'|'remove'|'saw'|'share'|'pair'|'ice'|'frame'|'roof'|'feast'|'loaves'
export type Order={at:number,action:Action}
export const seasons=['Spring','Summer','Autumn','Winter']
export const yearLength=540
export const names=['Jeanne','Louis','Rose','Pierre','Anne','Jacques','Luc','Marie','Émile','Margot']
export type Plot={building?:Plan,cleared?:boolean,brace?:boolean,supply?:boolean,rest:boolean,hold?:boolean,stock:number,next:number,ripe:number}
export type Job={id:number,at:number,what:string,kind:'manual'|'build'|'auto'|'rescue',cost:Goods,gain:Goods,
  plan?:Plan,route?:'canoe'|'ice'|'bridge',load?:number,walk:number,work:number,age:number}
export type Meal='feast'|'loaves'|'shared'
type SupperStores={food:number,logs:number,shortage?:'food'|'logs'|'both'|'last night',inSeconds?:number}
export type Game={upriver?:true,time:number,stock:Record<Exclude<Resource,'stone'>,number>&{stone?:number},plots:Plot[],jobs:Job[],population:number,
  hall:number,hallAt?:number,roofBooked?:boolean,welcome?:'bread'|'pier',meal?:Meal,supperStores?:SupperStores,warmWinter:number,celebrated:number,
  thawCargo?:Goods,shore:{served:number,homes:number,returned:number}[],helped:number,lastHelped:number,hunger:number,cold:number,hard:number,lastHard:number,winters:number,catchLeft:number,totalBread:number,log:string[]}
export function fresh(upriver=false):Game{
  return {...(upriver?{upriver:true as const}:{}),time:0,stock:{food:5,logs:0,grain:0,planks:0,...(upriver?{stone:0}:{})},plots:(upriver?upriverSites:sites).map(p=>({rest:false,
    stock:p.terrain==='trees'?(p.far?15:6):0,next:0,ripe:0})),jobs:[],population:4,
    hall:0,warmWinter:0,celebrated:0,
    shore:[0,1].map(()=>({served:0,homes:0,returned:0})),helped:0,lastHelped:0,hunger:0,cold:0,hard:0,lastHard:0,winters:0,catchLeft:8,totalBread:0,log:[]}
}
export const quantity=(n:number,unit:string)=>n+' '+(n===1?unit.replace(/s$/,''):unit)
export const day=(g:Game)=>g.time%yearLength
export const season=(g:Game)=>Math.floor(day(g)/140)
export const year=(g:Game)=>Math.floor(g.time/yearLength)+1
export const frozen=(g:Game)=>day(g)>=420
export const beds=(g:Game)=>g.plots.filter(p=>p.building==='house').length*2
export const built=(g:Game,key:Plan)=>g.plots.some(p=>p.building===key)
export const accessible=(g:Game,i:number)=>!sitesFor(g)[i].far || built(g,'bridge')
export const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z)
const nightFuel=(g:Game,winter:number)=>1+Math.max(0,g.population-beds(g))+(winter%2===0?1:0)
export function needs(g:Game){
  const tonight=day(g)<420?4:Math.ceil((540-day(g))/30)
  const fuel=nightFuel(g,year(g))
  return {tonight,fuel,logs:fuel*tonight+g.cold,food:g.population*tonight+g.hunger,
    until:frozen(g)?30-day(g)%30:420-day(g)}
}
export const cedar=10,fishers=13,woodcutters=14,hall=15,islandHall=16
export const isHall=(i:number)=>i===hall||i===islandHall
export const hallSite=(g:Game)=>g.hallAt??hall
export const hallVisible=(g:Game,i:number)=>g.upriver?i!==islandHall:!isHall(i)||(g.hallAt!==undefined?i===g.hallAt:i===hall||g.winters>0)
export const homes=(g:Game)=>g.shore.reduce((n,s)=>n+s.homes,0)
// The fishers can cook for one occasion. Annual trade is independent.
// Remember the welcome on the village, so rebuilding a pier cannot reset it.
export const fishingPartners=(g:Game)=>g.shore[0].homes===2&&built(g,'dock')
export const sharedCatch=(g:Game)=>!g.celebrated&&g.welcome!=='pier'&&fishingPartners(g)
export const deepWater=(g:Game)=>g.population>=6&&fishingPartners(g)
export const supperOrder=(g:Game)=>sharedCatch(g)?'shared':'feast'
export const welcomeNames={invite:'From stores',inviteBread:'Bake bread',invitePier:'Pier welcome'}
export const isWelcome=(a:Action):a is Welcome=>Object.hasOwn(welcomeNames,a)
export function welcomes(g:Game):Welcome[]{
  if(g.population>=(g.upriver?10:6)||frozen(g))return []
  const choices:Welcome[]=['invite']
  if((!g.upriver&&!g.winters)||beds(g)<g.population+2)return choices
  if(built(g,'oven'))choices.push('inviteBread')
  if(sharedCatch(g))choices.push('invitePier')
  return choices
}
export const invitationReady=(g:Game)=>welcomes(g).some(action=>!issue(g,{at:0,action}))
export const hallNames={frame:'Raise frame',roof:'Fit roof',feast:'Serve supper',shared:'Shared catch',loaves:'Bake feast'}
export const crossing=(g:Game)=>built(g,'bridge')?'bridge':frozen(g)?'ice':'canoe'
// Each household contributes. The second fisher adds an extra smoked fish.
export const cargo=(i:number,homes:number,paid=0):Goods=>{
  if(homes<=paid)return {}
  return i===fishers?{food:Math.floor(homes*2.5)-Math.floor(paid*2.5)}:{logs:(homes-paid)*3}
}
const tripWalk=(route:Job['route'])=>route==='canoe'?13:8
const unloading=(load:number)=>load===2?12:3
export const tripTime=(g:Game,a:Action)=>2*tripWalk(crossing(g))+(a==='cut'?10:unloading(a==='pair'?2:1))
export function waitForCrossing(g:Game,a:'share'|'pair'|'cut'){
  const arrival=day(g)+tripTime(g,a)
  if(a!=='cut'&&arrival>=yearLength)return 'thaw'
  if(crossing(g)==='canoe'&&arrival>420)return 'ice'
}
export function path(i:number,route?:Job['route'],map:Site[]=sites):Point[]{
  const home=map[0],target=map[i]
  if(route==='canoe')return [home,{x:2,z:-1.8},{x:5.3,z:-1.8},target]
  if(route!=='ice'&&(route==='bridge'||target.far))return [home,{x:2.6,z:0},{x:6.2,z:0},target]
  return [home,target]
}
export function walk(i:number,g?:Game){
  const route=path(i,undefined,g?sitesFor(g):sites)
  return Math.ceil(route.slice(1).reduce((n,p,k)=>n+distance(route[k],p),0)/1.45)
}
export const busy=(g:Game,i:number)=>g.jobs.find(j=>j.at===i && j.kind!=='rescue')
export const available=(g:Game)=>g.population-g.jobs.length
export function options(g:Game,i:number):Action[]{
  const sites=sitesFor(g)
  if(!sites[i])return []
  if(isHall(i)){
    if(!hallVisible(g,i))return []
    if(busy(g,i)||g.roofBooked)return ['cancel']
    if(g.celebrated)return []
    if(!g.hall)return ['frame']
    if(g.hall===1)return ['roof']
    return [supperOrder(g),'loaves']
  }
  if(sites[i].terrain==='shore')return busy(g,i)?['cancel']:['share','pair']
  if(!accessible(g,i))return i===cedar?(busy(g,i)?['cancel']:['cut']):[]
  if(!i)return welcomes(g)
  if(i===2&&frozen(g)){
    const trip=busy(g,i)
    // A catch already on its return walk lands before ice fishing starts.
    return trip?trip.kind==='auto'?[]:['cancel']:['ice']
  }
  const p=g.plots[i],j=busy(g,i)
  if(p.building==='mill'&&g.upriver){
    const policy=p.supply?'stopSaw':'supply'
    return j?[policy,'cancel']:[policy,'saw','remove']
  }
  if(j && j.kind!=='auto')return ['cancel']
  if(p.building){
    if(p.building==='mill')return j?['cancel']:['saw','remove']
    if(p.building==='bridge'||p.building==='quay')return []
    if(p.building==='house')return ['remove']
    if(p.building==='quarry'){
      if(!j&&!stoneTarget(g))return ['remove']
      const policy=p.brace?'conserve':'brace'
      return j?[policy,'pause']:[policy,'pause','remove']
    }
    if(p.building==='oven'){
      const policy=p.hold?'release':'hold'
      return j?[policy,'pause']:[policy,'pause','remove']
    }
    return j?['pause']:['pause','remove']
  }
  if(isWoodlot(g,i))return ['clear']
  if(sites[i].terrain==='rock')return stoneTarget(g)?['quarry']:[]
  if(sites[i].terrain==='quay')return ['quay']
  if(sites[i].terrain==='trees')return ['cut','yard']
  if(sites[i].terrain==='fish')return ['fish','dock']
  if(sites[i].terrain==='water')return ['bridge']
  return sites[i].far?['field','house']:['house','mill','field','oven']
}
export const nearWheat=(g:Game,i:number)=>g.plots.some((p,k)=>p.building==='field' && distance(sitesFor(g)[i],sitesFor(g)[k])<5.1)
export function request(g:Game,i=fishers):{reason:string,cost:Goods}{
  switch(year(g)%3){
    case 2:return {reason:'Repair storm-damaged island roofs',cost:{planks:2,logs:1}}
    case 0:return {reason:'Save seed for spring',cost:{grain:3,food:1}}
    default:return i===fishers?{reason:'Smoke the catch',cost:{logs:2}}:{reason:'Feed the woodcutters',cost:{food:3}}
  }
}
export const projects={
  quay:{stone:6,planks:8},
  frame:{stone:12,planks:8},
  roof:{stone:8,planks:12}
} as const
export function price(action:Action,g:Game,i=fishers):Goods{
  if(g.upriver){
    if(action==='quarry')return {planks:8}
    if(action==='quay'||action==='frame'||action==='roof')return projects[action]
  }
  if(action==='frame')return i===islandHall?{logs:4}:{logs:6,planks:4}
  if(action==='roof')return {logs:4,planks:4}
  if(action==='feast')return {food:12}
  if(action==='loaves')return {grain:4,logs:2}
  if(action==='share'||action==='pair'){
    const cost=request(g,i).cost
    if(action==='pair')for(const k of Object.keys(cost) as Resource[])cost[k]!*=2
    return cost
  }
  if(action==='saw')return {logs:2}
  if(action==='inviteBread')return {grain:2,logs:1}
  if(action==='invitePier')return {food:6}
  if(action==='invite'||action==='shared')return {food:8}
  if(action==='house')return {planks:4}
  return action in plans?{logs:plans[action as Plan].cost}:{}
}
// Materials are consumed on booking, including when the crew is still
// gathering. Derive demand from paid work so cancellation restores it.
export const paidStages=(g:Game)=>g.hall+(g.roofBooked||busy(g,hall)?1:0)
export function stoneTarget(g:Game){
  if(!g.upriver)return 0
  const paid=paidStages(g)
  return paid===0?projects.frame.stone:paid===1?projects.roof.stone:0
}
export function plankTarget(g:Game){
  if(!g.upriver)return 0
  if(paidStages(g)<2)return projects.roof.planks
  // After the bell, make only the planks still needed for homes or
  // invitations. Optional trade is always available via manual batches.
  const houses=(10-beds(g))/2-g.jobs.filter(j=>j.plan==='house').length
  const guests=g.shore.reduce((n,s,k)=>n+Math.max(0,2-s.homes-(busy(g,fishers+k)?.load??0)),0)
  return Math.min(12,houses*4+guests*(request(g).cost.planks??0))
}
export function canShoreUp(g:Game,paired=g.population>=8&&available(g)>=2){
  if(!g.upriver||g.stock.planks<8)return false
  const stone=g.stock.stone!
  // Do not break a payable quay to pre-stock the tower. On the final
  // trip two remaining blocks take the same time as a shored load.
  if(!built(g,'quay')&&!busy(g,quaySite)&&stone>=projects.quay.stone&&g.stock.planks<projects.quay.planks+4)return false
  return !paidStages(g)||projects.roof.stone-stone>(paired?4:2)
}
export const nextPair=(g:Game)=>names.slice(g.population,g.population+2).join(' & ')
export function welcomeBlock(g:Game){
  if(frozen(g)||(!g.winters&&(!g.upriver||g.population>=6)))return 'After the first thaw'
  if(g.population>=6&&!built(g,'quay'))return 'Build a stone quay'
  if(g.population===8&&!g.hall)return 'Raise the tower base'
  if(beds(g)<g.population+2)return g.upriver?'Need '+(g.population+2)+' beds':'Build a third house first'
  if(g.hunger||g.cold)return 'Meet urgent needs first'
}
export function issue(g:Game,o:Order):string|null{
  const {action:a,at:i}=o
  if(!options(g,i).includes(a))return 'Choose another site.'
  if(a==='pause'||a==='cancel'||a==='hold'||a==='release')return null
  if(a==='brace'||a==='conserve'||a==='remove'||a==='supply'||a==='stopSaw')return null
  if(a==='clear'&&frozen(g))return 'Clear after thaw'
  if(isHall(i)){
    if(!g.winters)return 'After the first thaw'
    if(!accessible(g,i))return 'Build the bridge first'
    if(a==='frame'||a==='roof'){
      if(g.upriver&&g.population<(a==='frame'?8:10))return a==='frame'?'Welcome eight neighbors':'Welcome ten neighbors'
      if(a==='frame'&&available(g)<crewSize(g,a))return g.upriver?'Needs four free hands':'Needs two free hands'
    }else{
      if(g.upriver&&beds(g)<10)return 'Restore ten beds'
      if(g.population<6)return 'Invite Anne and Jacques'
      if(beds(g)<6)return 'Restore six beds'
      if(homes(g)<4)return 'Help all four island homes'
      if(g.hunger||g.cold)return 'Meet urgent needs first'
      if(a==='loaves'&&!built(g,'oven'))return 'Build a clay oven'
    }
  }
  const aid=a==='share'||a==='pair'
  if(aid){
    const count=g.shore[i-fishers].served
    if(count===2)return 'Both homes supplied'
    if(count && a==='pair')return 'Only one home left'
    if(g.cold || g.hunger)return 'Feed and warm your village first'
    if(waitForCrossing(g,a)==='thaw')return 'Too late before thaw'
  }
  if(a==='cut'&&frozen(g))return 'Snowbound until spring'
  if((aid||a==='cut'&&i===cedar&&!g.upriver)&&crossing(g)==='canoe'){
    if(g.jobs.some(j=>j.route==='canoe'))return 'Canoe in use'
    if(waitForCrossing(g,a)==='ice')return 'Too close to freeze'
  }
  if(isWelcome(a)){
    const why=welcomeBlock(g)
    if(why)return why
  }
  if(a==='fish' && frozen(g))return 'The bend is frozen'
  if(a==='fish' && !g.catchLeft)return 'Shoal returns next season'
  if(a==='field' && season(g)>1)return 'Plant in spring or summer'
  if(a==='cut' && !g.plots[i].stock)return 'Regrowing · '+Math.max(0,g.plots[i].next-g.time)+'s'
  if(a==='house' && beds(g)+2*g.jobs.filter(j=>j.plan==='house').length>=(g.upriver?10:6))return g.upriver?'Ten beds are enough':'Six beds are enough'
  if(a==='house' && !built(g,'mill') && g.stock.planks<4)return 'Build a sawmill first'
  if((a==='mill'||a==='oven') && (built(g,a)||g.jobs.some(j=>j.plan===a)))return 'Already in the village'
  if(a==='ice' && 540-day(g)<2*walk(2,g)+17)return 'Thaw approaching'
  if(a!=='roof'&&!isWelcome(a)&&a!=='feast'&&a!=='shared'&&a!=='loaves'&&available(g)===0)return 'Everyone is working'
  if(a==='house' && g.stock.planks<4)return 'Order planks at the sawmill'
  for(const [k,n] of Object.entries(price(a,g,i))){
    const missing=n-(g.stock[k as Resource]??0)
    if(missing>0)return 'Need '+quantity(missing,'more '+k)
  }
  return null
}
function change(g:Game,goods:Goods,sign=1){
  for(const [key,n] of Object.entries(goods))g.stock[key as Resource]=(g.stock[key as Resource]??0)+sign*n
}
function note(g:Game,text:string){g.log.unshift(text);g.log.length=Math.min(8,g.log.length)}
function start(g:Game,at:number,kind:Job['kind'],what:string,work:number,cost:Goods,gain:Goods,plan?:Plan,load?:number){
  // Let the arriving families lead their own work when they are free.
  const free=(i:number)=>i<g.population&&!g.jobs.some(j=>j.id===i)
  const preferred=at===quarrySite?[6,7]:g.upriver&&isHall(at)?g.hall?[8,9]:[6,7]:[]
  const id=preferred.find(free)??names.findIndex((_,i)=>free(i))
  if(id<0)throw Error('No free worker')
  change(g,cost,-1)
  const aid=sitesFor(g)[at].terrain==='shore'
  const route=aid||at===cedar&&!g.upriver&&kind==='manual'?crossing(g):undefined
  const job:Job={id,at,kind,what,plan,route,load,
    work,walk:route?tripWalk(route):walk(at,g),age:0,cost,gain}
  g.jobs.push(job)
  return job
}
// A corvée keeps one crew together. The lead job holds the full refund.
export const towerNames={...hallNames,frame:'Raise stone base',roof:'Hang the bell'}
export const crewSize=(g:Game,stage:'frame'|'roof')=>(stage==='frame'?2:4)*(g.upriver?2:1)
function raiseHall(g:Game,i:number,a:'frame'|'roof'){
  const size=crewSize(g,a),duration=a==='frame'?30:38
  for(let n=0;n<size;n++)
    start(g,i,'build',n?g.upriver?'Helping at tower':'Helping at hall':(g.upriver?towerNames:hallNames)[a],duration,n?{}:price(a,g,i),{})
  note(g,size+' neighbors at the '+sitesFor(g)[i].name.toLowerCase()+' · '+(g.upriver?towerNames:hallNames)[a])
}
function startBookedRoof(g:Game){
  if(!g.roofBooked||available(g)<crewSize(g,'roof'))return
  // Move the held materials into the crew's job exactly once.
  const i=hallSite(g)
  change(g,price('roof',g,i))
  delete g.roofBooked
  raiseHall(g,i,'roof')
}
export function apply(g:Game,o:Order):boolean{
  const {action:a,at:i}=o,p=g.plots[i]
  if(issue(g,o))return false
  if(a==='brace'||a==='conserve'){
    p.brace=a==='brace'
    p.rest=false
    note(g,p.brace?'Quarry · use 4 spare planks to bring 6 stone':'Quarry · save planks and bring 2 stone')
  }else if(a==='supply'||a==='stopSaw'){
    p.supply=a==='supply'
    note(g,p.supply?plankTarget(g)?'Sawmill · stocking '+plankTarget(g)+' planks, keeping fuel':'Sawmill · ready if needed':'Sawmill · manual orders only')
  }else if(a==='clear')start(g,i,'manual','Clearing',clearing.work,{},{logs:clearing.logs})
  else if(a==='frame'){
    g.hallAt=i
    raiseHall(g,i,a)
  }else if(a==='roof'){
    change(g,price(a,g,i),-1)
    g.roofBooked=true
    if(available(g)<crewSize(g,'roof'))note(g,g.upriver?'Bell supplies set aside · gathering eight hands':'Roof supplies set aside · gathering four hands')
    startBookedRoof(g)
  }else if(a==='loaves'||a==='feast'||a==='shared'){
    change(g,price(a,g,i),-1)
    g.celebrated=g.time;g.meal=a
    g.supperStores=afterSupper(g)
    note(g,'The first veillée · both shores at one table')
  }else if(a==='share'||a==='pair'){
    const load=a==='pair'?2:1
    start(g,i,'manual','Supplying '+sites[i].name.toLowerCase(),unloading(load),price(a,g,i),{},undefined,load)
    note(g,'Supplies for the '+sites[i].name.toLowerCase()+' · '+crossing(g))
  }else if(a==='ice')start(g,i,'manual','Ice fishing',17,{},{food:2})
  else if(a==='cancel'){
    if(isHall(i)&&g.roofBooked){
      change(g,price('roof',g,i));delete g.roofBooked
      return true
    }
    const j=busy(g,i)!
    change(g,j.cost)
    if(j.what==='Sawing'&&j.kind==='auto')p.supply=false
    if(j.what==='Cutting')p.stock+=j.gain.logs!
    if(j.what==='Fishing' && !frozen(g) && Math.floor((g.time-j.age)%540/140)===season(g))g.catchLeft+=j.gain.food!
    if(isHall(i)){
      g.jobs=g.jobs.filter(job=>job.at!==i)
      if(!g.hall)delete g.hallAt
    }
    else g.jobs.splice(g.jobs.indexOf(j),1)
  }else if(a==='pause')p.rest=!p.rest
  else if(a==='hold'||a==='release'){
    // Manual orders can always spend the reserve. Only future oven jobs
    // respect this floor. Never refund a batch already in the baker's hands.
    if(a==='hold')p.hold=true
    else delete p.hold
    p.rest=false
    note(g,p.hold?'Oven · keeping 4 grain, baking the surplus':'Oven · baking with all available grain')
  }else if(a==='remove'){
    delete p.hold;delete p.supply;delete p.brace
    const b=p.building!
    const salvage=Math.floor(plans[b].cost/2)
    change(g,b==='house'||b==='quarry'?{planks:salvage}:{logs:salvage})
    delete p.building;p.ripe=0;p.rest=false
    if(sitesFor(g)[i].terrain==='trees' && !p.stock)p.next=g.time+140
  }else if(isWelcome(a)){
    const pair=nextPair(g)
    change(g,price(a,g,i),-1);g.population+=2
    if(a==='invitePier')g.welcome='pier'
    if(a==='inviteBread'&&g.welcome!=='pier')g.welcome='bread'
    note(g,g.upriver?pair+' join · '+(g.population===8?'two can haul stone':g.population===10?'eight can lift the bell':'6 neighbors'):g.welcome==='pier'?'The fishers welcome Anne and Jacques at the pier':
      g.welcome==='bread'?'Warm bread for Anne and Jacques':'Anne and Jacques join the village. Six at supper.')
  }else if(a==='saw')start(g,i,'manual','Sawing',17,{logs:2},{planks:4})
  else if(a==='cut'){
    const logs=Math.min(p.stock,sitesFor(g)[i].far?5:3)
    p.stock-=logs
    start(g,i,'manual','Cutting',10,{}, {logs})
  }else if(a==='fish'){
    const food=Math.min(3,g.catchLeft)
    g.catchLeft-=food;start(g,i,'manual','Fishing',11,{}, {food})
  }
  else start(g,i,'build','Building '+plans[a].name.toLowerCase(),12+plans[a].cost,price(a,g,i),{},a)
  return true
}

function finish(g:Game,j:Job,partner?:Job){
  const p=g.plots[j.at]
  if(isHall(j.at)){
    // Only the lead carries the paid materials and completes this stage.
    if(Object.keys(j.cost).length){
      g.hall++
      note(g,g.upriver?g.hall===1?'Stone base ready · invite the bell ringers':'The bell is hung · gather both shores':g.hall===1?'The frame stands · bring planks for the roof':'The hall is ready for the veillée')
    }
    return
  }
  if(j.load){
    const shore=g.shore[j.at-fishers]
    g.helped+=j.load
    shore.served+=j.load
    shore.homes=Math.min(2,shore.homes+j.load)
    note(g,sites[j.at].name+' · '+shore.served+'/2 supplied · return at '+(day(g)>420?'thaw':'freeze'))
    return
  }
  change(g,j.gain)
  if(j.plan){
    p.building=j.plan;p.next=g.time
    if(j.plan==='field')p.ripe=g.time+60
    if(j.plan==='yard')p.stock=0
    note(g,plans[j.plan].name+' ready at '+sitesFor(g)[j.at].name)
  }else{
    // After the first winter the smaller stands coppice before the cedars.
    if(j.what==='Cutting' && !p.stock)p.next=g.time+(!g.winters?175:j.at===cedar?140:j.at===1?85:110)
    if(j.what==='Clearing')p.cleared=true
    if(j.what==='Baking')g.totalBread+=6
    if(j.what==='Harvesting')p.ripe=0
    if(j.kind==='auto')p.next=g.time+(j.what==='Logging'?20:14)
    if(partner){
      const resource=isPierTrip(j)?'food':'stone'
      note(g,(j.gain[resource]!+partner.gain[resource]!)+' '+resource+' home · '+names[partner.id]+' & '+names[j.id])
      return
    }
    if((isPierTrip(j)||isQuarryTrip(j))&&busy(g,j.at))return // the second load reports both
    const [key,n]=Object.entries(j.gain)[0]
    note(g,n+' '+key+' home · '+names[j.id])
  }
}
export function returns(g:Game,received=false){
  const goods:Goods={}
  g.shore.forEach((s,index)=>{
    Object.assign(goods,received?cargo(fishers+index,s.returned):cargo(fishers+index,s.served,s.returned))
  })
  return goods
}
function bringReturns(g:Game){
  const goods=returns(g)
  change(g,goods)
  for(const s of g.shore)s.returned=s.served
  return goods
}
function settle(g:Game){
  const eat=Math.min(g.hunger,g.stock.food),burn=Math.min(g.cold,g.stock.logs)
  g.stock.food-=eat;g.hunger-=eat;g.stock.logs-=burn;g.cold-=burn
  if(eat||burn)note(g,g.hunger||g.cold?'Supplies used for immediate relief':'Everyone fed and warm again')
}
function recover(g:Game){
  for(const k of ['food','logs'] as const){
    if(!(k==='food'?g.hunger:g.cold)||g.jobs.some(j=>!!j.gain[k]))continue
    if(!available(g))return
    start(g,k==='food'?2:1,'rescue',k==='food'?(frozen(g)?'Ice fishing':'Finding food'):'Collecting deadwood',
      19,{},k==='food'?{food:2}:{logs:2})
  }
}
export const isQuarryTrip=(j:Job)=>j.at===quarrySite&&j.kind==='auto'
export const isPierTrip=(j:Job)=>j.at===2&&j.kind==='auto'
function sendFisher(g:Game){
  const food=Math.min(4,g.catchLeft)
  g.catchLeft-=food
  start(g,2,'auto','Fishing',13,{},{food})
}
// Once the village has a table, gather enough for the menu as well as
// four nights. Baskets may overshoot the target, just as they did at 24.
export const foodTarget=(g:Game)=>g.upriver?Math.max(24,4*g.population)+(g.hall===2&&!g.celebrated&&!frozen(g)?price(supperOrder(g),g).food!:0):g.population===6&&g.hall===2&&!g.celebrated&&!frozen(g)?
  24+price(supperOrder(g),g).food!:24
const expectedFood=(g:Game)=>g.jobs.reduce((sum,j)=>sum+(j.gain.food||0),g.stock.food)
// Use the same restart conditions in automate() and the selected pier or oven.
export function foodStop(g:Game,p:Plot){
  if(p.building!=='dock'&&p.building!=='oven')return
  if(p.building==='dock'&&frozen(g))return 'frozen'
  if(p.rest)return 'paused'
  if(g.roofBooked)return 'crew'
  if(p.building==='dock'&&!g.catchLeft)return 'fishedOut'
  const target=foodTarget(g)
  if(g.stock.food>=target)return 'food'
  if(p.building==='oven'){
    if(g.stock.grain<2+(p.hold?4:0))return 'grain'
    if(g.stock.logs<=0)return 'logs'
    // Extra loaves must not consume winter fuel or duplicate a catch on its way.
    const extra=g.stock.food>=(g.upriver?Math.max(24,g.population*4):24)
    if(extra&&g.stock.logs<=needs(g).logs)return 'heat'
    if(extra&&expectedFood(g)>=target)return 'incoming'
  }
  if(p.next>g.time)return 'between'
  if(!available(g))return 'hands'
}
function automate(g:Game){
  const sites=sitesFor(g)
  let launching=false,quarry:Job|undefined
  const target=foodTarget(g)
  for(const [i,p] of g.plots.entries()){
    if(!available(g))break
    if(!p.building||p.rest||busy(g,i)||p.next>g.time)continue
    const auto=(what:string,duration:number,gain:Goods,cost:Goods={})=>start(g,i,'auto',what,duration,cost,gain)
    switch(p.building){
      case 'quarry':
        if(g.stock.stone!<stoneTarget(g))quarry=auto('Cutting stone',24,{stone:2})
        break
      case 'yard':if(!frozen(g)&&g.stock.logs<18)auto('Logging',14,{logs:yardLogs(g,i)});break
      case 'dock':
        if(!foodStop(g,p)){
          sendFisher(g)
          launching=true
        }
        break
      case 'field':if(!frozen(g)&&p.ripe && g.time>=p.ripe)auto('Harvesting',9,{grain:grainYield(sites[i])});break
      case 'oven':{
        if(!foodStop(g,p))auto('Baking',nearWheat(g,i)?7:19,{food:6},{grain:2,logs:1})
        break
      }
    }
  }
  // Only pair departures on the same tick. Rescue, booked crews and each
  // ordinary workplace have first claim on hands. Count food already out.
  if(launching&&available(g)&&g.catchLeft&&deepWater(g)){
    if(expectedFood(g)<target)sendFisher(g)
  }
  // Size the load after food and ordinary jobs have claimed their hands.
  // Two free haulers can finish the final four without spending bell planks.
  if(quarry){
    const paired=g.population>=8&&available(g)>0
    const remaining=stoneTarget(g)-g.stock.stone!
    if(g.plots[quarrySite].brace&&canShoreUp(g,paired)){
      quarry.cost={planks:4}
      change(g,quarry.cost,-1)
      quarry.gain.stone=6
    }
    if(paired&&remaining>quarry.gain.stone!)start(g,quarrySite,'auto','Hauling slate',24,{},{stone:2})
  }
  // Standing orders have last claim on labor, after food and relief.
  if(g.upriver&&available(g)&&g.stock.planks<plankTarget(g)&&g.stock.logs>=sawReserve(g)+2){
    const i=g.plots.findIndex(p=>p.building==='mill'&&p.supply)
    if(i>=0&&!busy(g,i))start(g,i,'auto','Sawing',17,{logs:2},{planks:4})
  }
}
export const sawReserve=(g:Game)=>season(g)<2?4:needs(g).logs
// Jobs are paid up front and products only exist after the return walk.
// Emergency jobs take free hands before production. The calendar never stalls.
export function tick(g:Game){
  g.time++
  const d=day(g)
  let firstFisher:Job|undefined,firstQuarrier:Job|undefined
  for(const j of [...g.jobs]){
    j.age++
    if(j.age>=2*j.walk+j.work){
      g.jobs.splice(g.jobs.indexOf(j),1)
      finish(g,j,isPierTrip(j)?firstFisher:isQuarryTrip(j)?firstQuarrier:undefined)
      if(isQuarryTrip(j))firstQuarrier=j
      if(isPierTrip(j))firstFisher=j
    }
  }
  // Two more loads at the next run, never on rebuilding or toggling a pier.
  if(d===0||d===140||d===280)g.catchLeft=(d===140?9:8)+(deepWater(g)?8:0)+(built(g,'quay')?4:0)
  if(d===420){
    bringReturns(g)
    g.catchLeft=0
    for(const j of [...g.jobs])if(['Fishing','Harvesting'].includes(j.what) && j.age<j.walk+j.work)
      g.jobs.splice(g.jobs.indexOf(j),1)
    note(g,'The river has frozen. Four winter nights ahead.')
  }
  for(const [i,p] of g.plots.entries()){
    if(!p.building && sitesFor(g)[i].terrain==='trees' && !p.stock && !busy(g,i) && g.time>=p.next && !frozen(g))p.stock=sitesFor(g)[i].far?15:6
    if(p.building==='field' && d===1 && g.winters && !busy(g,i))p.ripe=g.time+89
  }
  if(d>0 && d<420 && d%45===0)g.hunger+=g.population/2
  if(g.time>=450 && (d===0||d===450||d===480||d===510)){
    g.hunger+=g.population;g.cold+=nightFuel(g,g.winters+1)
    settle(g)
    if(g.hunger||g.cold){
      g.hard++;note(g,'Difficult night · neighbors gathering emergency supplies')
    }
    else note(g,'Everyone slept warm and fed.')
  }
  if(!d){
    // Last night is settled before spring cargo arrives. Leave new jobs
    // (and sowing) for the first tick after the thaw recap.
    g.winters++
    if(!g.hard&&!g.warmWinter)g.warmWinter=g.winters
    g.lastHard=g.hard;g.hard=0;g.lastHelped=g.helped;g.helped=0
    for(const j of g.jobs)if(j.kind==='rescue'&&j.what==='Ice fishing')j.what='Finding food'
    g.thawCargo=bringReturns(g)
    for(const s of g.shore){s.served=0;s.returned=0}
    settle(g)
    note(g,g.lastHard?'The thaw · '+quantity(g.lastHard,'difficult nights'):'The thaw · four warm nights')
    return
  }
  settle(g)
  recover(g)
  startBookedRoof(g)
  if(!g.roofBooked)automate(g)
}
export function supperReady(g:Game){
  const at=hallSite(g)
  return g.hall===2&&(!issue(g,{at,action:supperOrder(g)})||!issue(g,{at,action:'loaves'}))
}
// Both the goal and the supper menu follow the same post-supper
// workers and ordinary meals through the last night, without new orders.
function afterSupper(g:Game):SupperStores{
  const result:SupperStores={food:g.stock.food,logs:g.stock.logs}
  const future=structuredClone(g)
  const end=g.time+yearLength-day(g)
  while(future.time<end){
    tick(future)
    if(future.hunger||future.cold||future.time===end&&future.lastHard>g.hard){
      result.inSeconds=future.time-g.time
      result.shortage=future.hunger?future.cold?'both':'food':future.cold?'logs':'last night'
      break
    }
  }
  return result
}
export function supperPreview(g:Game,action:Meal){
  const copy=structuredClone(g)
  if(apply(copy,{action,at:hallSite(copy)}))return copy.supperStores
}
// A stock comparison misses logs the baker will burn and bread on its way.
// Forecast at most 120 ordinary ticks. No early credit for thaw deliveries.
export function winterForecast(g:Game){
  // A winter shift can finish under automation. Keep explicit orders and
  // crews visible, and stop at a supper opportunity even with safe stores.
  if(!frozen(g)||g.hunger||g.cold||g.roofBooked)return
  if(g.jobs.some(j=>g.upriver?j.kind!=='auto':j.what!=='Baking'))return
  const future=structuredClone(g),n=needs(g)
  while(frozen(future)){
    if(supperReady(future))return {nights:0,supperIn:future.time-g.time}
    tick(future)
    const difficult=frozen(future)?future.hard:future.lastHard
    if(difficult>g.hard){
      // Even if thaw cargo pays the last night's debt, the night was hard.
      if(g.stock.logs>=n.logs&&g.stock.food>=n.food)return {nights:0,fuelRisk:true}
      return
    }
  }
  return {nights:n.tonight,stock:future.stock}
}
export const quietNights=(g:Game)=>winterForecast(g)?.nights??0
export function advance(g:Game,seconds:number){
  if(!Number.isSafeInteger(seconds)||seconds<0||seconds>86400)throw Error('Invalid duration')
  for(let n=0;n<seconds;n++)tick(g)
}
export type Entry=Order & {time:number}
export type Trace={version:1,base:Game,orders:Entry[]}
export function replay(t:Trace,end:number){
  if(t.version!==1)throw Error('Different rules version')
  const g=structuredClone(t.base)
  for(const e of t.orders){
    if(e.time>end)break
    advance(g,e.time-g.time)
    if(!apply(g,e))throw Error('Invalid order at '+e.time)
  }
  advance(g,end-g.time)
  return g
}
