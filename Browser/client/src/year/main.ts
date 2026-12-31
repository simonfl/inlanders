import './style.css'
import {positionPins} from './mapPins.ts'
import {decorateCoast,engraving,pulseStore,workProgress,type EngravingKey} from './coastHud.ts'
import {needsQuarry,nextStep,landToClear,title as riverTitle} from './upriver.ts'
import {startWinterRoad} from './roadController.ts'
import {startLongLots} from './lotsController.ts'
import {crewSize,isQuarryTrip,stoneTarget,plankTarget,canShoreUp,yardLogs,clearing,grainYield,sitesFor,quarrySite,quaySite,towerNames,sawReserve,isWoodlot,nextPair} from './game.ts'
import {menuName,describe,previousGatherings,remember} from './gatherings.ts'
import {reviewMirror} from './mirror.ts'
import {openCheckpoint,preference} from './checkpoint.ts'
import {Bend} from './bend.ts'
import {hallNeeds,openingHint,summerRelief,supperAdvice} from './guidance.ts'
import {foodTarget,quantity,isPierTrip,deepWater,sharedCatch,supperOrder,welcomes,welcomeNames,isWelcome,quietNights,winterForecast,supperReady,yearLength,hall,islandHall,hallSite,isHall,hallVisible,hallNames,homes,invitationReady,cedar,fishers,woodcutters,cargo,crossing,returns,tripTime,available,request,season,seasons,day,year,fresh,tick,needs,beds,busy,built,frozen,accessible,apply,issue,price,
  options,names,plans,nearWheat,walk,replay, type Action,type Game,type Order,type Trace,type Plan} from './game.ts'
import {RiverMusic} from './riverMusic.ts'
import {VillageSound} from '../workSound.ts'

const root=document.querySelector('#app')!
root.innerHTML=`
<header><div><strong>Les Habitants</strong><small id="date"></small></div>
<button id="menu">Village ☰</button></header>
<div id="supplies"><section id="stores"></section>
<section id="season"><div><b id="aim"></b><button id="ledger">Winter plan</button></div>
<div id="forecast"></div><div id="track"><i></i></div></section></div>
<div id="priorities"><button id="goal"></button><button id="hands" aria-haspopup="dialog"><span></span><b>›</b></button></div><aside id="activity"></aside><main><canvas aria-label="Village on the St. Lawrence. Drag to explore and pinch to zoom."></canvas>
<div id="snow"></div><div id="pins"></div>
<div id="zoom"><button aria-label="Zoom in">+</button><button aria-label="Zoom out">−</button><button aria-label="Center village">⌂</button></div>
<div id="news"></div><div id="parcel" aria-hidden="true"></div></main>
<section id="orders"><div id="title"></div><div id="actions"></div></section>
<footer><button id="play"></button><button id="speed"></button><button id="next">Next event</button><button id="mark">⚑ Mark</button></footer>
<section id="supper" aria-label="The veillée">
  <div><small id="supperYear"></small><h1 tabindex="-1">Both shores, one table</h1></div>
  <div><p>Six neighbors and four guests from the island</p>
    <button id="recap">Our story</button><button id="tend">Keep tending</button></div>
</section>
<dialog><div id="sheet"></div></dialog>`
const el=(id:string)=>document.getElementById(id)!
const modal=document.querySelector('dialog')!
const levelParam=new URLSearchParams(location.search).get('level')
if(levelParam==='3'){startWinterRoad(root)}
else if(levelParam==='4'){startLongLots(root,false)}
else if(levelParam==='5'){startLongLots(root,true)}
else{
const upriver=levelParam==='2'
const view=new Bend(document.querySelector('canvas')!,upriver)
const storage=upriver?'inlanders-cap-3':'inlanders-year-11'
root.classList.add('river')
root.classList.toggle('upriver',upriver)
decorateCoast(root)
if(upriver)document.title=riverTitle+' · Les Habitants'
const storeKeys:(EngravingKey)[]=upriver?['food','logs','grain','planks','stone']:['food','logs','grain','planks']
const storeCells=storeKeys.map(key=>{
  const cell=document.createElement('span')
  cell.innerHTML='<span class="stock-label">'+engraving(key)+key+'</span><b></b>'
  el('stores').append(cell)
  return {key,cell,amount:cell.querySelector('b')!,previous:Infinity}
})
let bedsAmount:HTMLElement|undefined
if(!upriver){
  const bedsCell=document.createElement('span')
  bedsCell.id='beds'
  bedsCell.innerHTML='<span class="stock-label">'+engraving('beds')+'Beds</span><b></b>'
  el('stores').append(bedsCell)
  bedsAmount=bedsCell.querySelector('b')!
}
type ViewEvent={time:number,view:string,zoom:number,x:number,z:number}
type RecordData={id:string,revision:number,trace:Trace,time:number,events:ViewEvent[],marks:number[],sum:string,gathering?:boolean}
let game=fresh(upriver)
const sites=sitesFor(game)
const newRun=():RecordData=>({id:crypto.randomUUID(),revision:0,trace:{version:1,base:fresh(upriver),orders:[]},time:0,events:[],marks:[],sum:''})
let run=newRun()
let restored=false,resetting=false
function checksum(g:Game){
  let h=17
  for(const c of JSON.stringify(g))h=(Math.imul(h,31)+c.charCodeAt(0))>>>0
  return h.toString(16)
}
const checkpoint=openCheckpoint(storage,raw=>{
  const saved=JSON.parse(raw) as RecordData
  const candidate=replay(saved.trace,saved.time)
  if(!!candidate.upriver!==upriver||checksum(candidate)!==saved.sum||!Array.isArray(saved.marks)||!Array.isArray(saved.events)||
    !Number.isSafeInteger(saved.revision)||typeof saved.id!=='string')throw Error('Invalid village')
  return {saved,candidate}
})
if(checkpoint.value){
  run=checkpoint.value.saved;game=checkpoint.value.candidate;restored=true
}
let savedOk=!checkpoint.unavailable,stale=false,flushed=false
const mirror=location.search.includes('test')?undefined:reviewMirror(run.id,updateMenuStatus)
function checkTab(){
  if(stale||resetting||!checkpoint.changed())return
  stale=true;paused=true;mirror?.stop()
  void audio?.suspend()
  sheet('Village changed in another tab','<p>This tab has paused to protect the newer save.</p>',[
    button('Load latest village','',()=>location.reload())])
  modal.oncancel=e=>e.preventDefault()
}
window.addEventListener('storage',e=>{if(!e.key||e.key===storage)checkTab()})
function save(leaving=false){
  if(resetting||stale)return
  run.gathering=view.gathering
  run.revision++
  run.time=game.time
  run.sum=checksum(game)
  if(run.events.length>80)run.events=run.events.slice(-80)
  if(run.trace.orders.length>190 || game.time-run.trace.base.time>=2160){
    run.trace={version:1,base:structuredClone(game),orders:[]}
    run.events=[]
  }
  if(run.marks.length>60)run.marks=run.marks.slice(-60)
  const payload=JSON.stringify(run)
  const result=checkpoint.write(payload)
  if(result==='stale'){checkTab();return}
  savedOk=result==='ok'
  mirror?.queue(payload,leaving)
}
let paused=true,speed=1,selected=-1,building:Plan|null=null,confirmRemove=false,offline=false
let frameDirty=true,lastInputAt=performance.now(),lastFrameAt=0
let watchedJob:Game['jobs'][number]|undefined
let clock=0,part=0,last=performance.now(),message='',hideAt=0
let audio:AudioContext|undefined,sounds:VillageSound|undefined,music:RiverMusic|undefined
let scoreOn=preference('year-music')
let enabled=preference('year-audio')
function unlock(){
  if(!enabled)return
  audio??=new AudioContext()
  sounds??=new VillageSound(audio)
  music??=new RiverMusic(audio)
  if(audio.state!=='running')void audio.resume()
}
function record(label:string){
  const {x,z}=view.camera.target
  run.events.push({time:game.time,view:label,zoom:view.zoom,x,z})
  if(run.events.length>120)run.events.shift()
}
function say(s:string){
  message=s;hideAt=performance.now()+3400
}
const fmt=(s:number)=>Math.floor(s/60)+':'+String(s%60).padStart(2,'0')
const resources=(goods:object)=>Object.entries(goods).map(([k,n])=>quantity(n,k)).join(' + ')
// A second tap can land on a command exposed by the first tap. Guard only
// accidental toggles, confirmations and cancellations. Next and keyboard input stay live.
let tap:{x:number,y:number,time:number,button:Element}|undefined
root.addEventListener('click',event=>{
  if(!(event instanceof MouseEvent)||!event.detail||!(event.target instanceof Element))return
  const button=event.target.closest('button')
  if(!button)return
  if(tap&&event.timeStamp-tap.time<400&&Math.hypot(event.clientX-tap.x,event.clientY-tap.y)<22&&
    (button.id==='play'||button!==tap.button&&button.matches('footer button,[data-action=pause],[data-action=remove],[data-action=cancel],[data-confirm-plan],#sheet [data-meal],#sheet [data-reset]'))){
    event.stopPropagation()
    return
  }
  tap={x:event.clientX,y:event.clientY,time:event.timeStamp,button}
},true)
function button(label:string,sub:string,handler:()=>void,disabled=false){
  const b=document.createElement('button')
  b.textContent=label
  if(sub){const detail=document.createElement('small');detail.textContent=sub;b.append(detail)}
  b.disabled=disabled;b.onclick=handler
  return b
}
function sheet(title:string,text:string,buttons:HTMLButtonElement[]){
  stopDelivery()
  record('sheet '+title)
  modal.dataset.sheet=title
  modal.scrollTop=0
  el('sheet').innerHTML='<small>LES HABITANTS   /   '+seasons[season(game)].toUpperCase()+'</small><h1>'+title+'</h1>'+text
  el('sheet').append(...buttons)
  if(!modal.open)modal.showModal()
}
const back=()=>button('Back to the river','',()=>modal.close())
function crewStatus(g:Game){
  const ready=available(g)
  if(!g.roofBooked)return ready+' free'
  const size=crewSize(g,'roof')
  const left=(j:Game['jobs'][number])=>j.work+2*j.walk-j.age
  const last=[...g.jobs].sort((a,b)=>left(a)-left(b))[size-1-ready]
  return (g.upriver?'Bell crew · ':'Roof crew · ')+Math.min(size,ready)+'/'+size+' ready'+(last?' · '+names[last.id]+' back in '+left(last)+'s':'')
}
function workerButtons(){
  return names.slice(0,game.population).map((name,i)=>{
    const j=game.jobs.find(job=>job.id===i)
    const at=j?.at??(game.roofBooked?hallSite(game):0)
    const detail=j?(j.kind==='rescue'?'Relief · ':'')+j.what+' · '+(j.work+2*j.walk-j.age)+'s':game.roofBooked?upriver?'Waiting · Bell crew':'Waiting · Hall roof':'Free · Hearth'
    const b=button(name,detail,()=>{
      if(modal.open)modal.close()
      select(at,j)
      if(j&&el('hands').offsetWidth&&view.canvas.clientHeight>=view.canvas.clientWidth*.65){
        view.watch(at)
        record('watch '+name)
        return
      }
      const p=view.project(sites[at])
      const {clientWidth:w,clientHeight:h}=view.canvas
      if(p.x<24||p.y<50||p.x>w-24||p.y>h-24)view.camera.target.set(sites[at].x,0,sites[at].z)
    })
    b.dataset.worker=String(i)
    return b
  })
}
function neighbors(){
  sheet('Neighbors','<p>'+crewStatus(game)+(game.roofBooked?'<br>Supplies held. New orders can delay the crew.':' · Select a neighbor to watch their work.')+'</p>',[back(),...workerButtons()])
}
function menuStatus(){
  return (savedOk?'Saved here':'Local save unavailable')+' · '+(offline?'Ready offline':'Offline copy pending')+
    (mirror?.status?' · '+mirror.status:'')
}
function updateMenuStatus(){
  const status=el('save-status')
  if(!status)return
  status.textContent=menuStatus()
  const earlier=el('sheet').querySelector<HTMLButtonElement>('button:last-child')
  if(earlier)earlier.disabled=!navigator.onLine
}
function leaveVillage(link:URL|string){
  if(run.revision||restored){
    save()
    if(stale)return
    if(!savedOk){
      sheet('Leave without saving?','<p>This browser could not save your latest progress. Stay here to keep playing.</p>',[
        button('Stay here','',()=>modal.close()),button('Leave anyway','Unsaved work will be lost',()=>location.assign(link))])
      return
    }
  }
  location.assign(link)
}
function sail(){
  const link=new URL(location.href)
  if(upriver)link.searchParams.delete('level')
  else link.searchParams.set('level','2')
  leaveVillage(link)
}
function winterRoad(){
  const link=new URL(location.href)
  link.searchParams.set('level','3')
  leaveVillage(link)
}
function longLots(){
  const link=new URL(location.href)
  link.searchParams.set('level','4')
  leaveVillage(link)
}
function headland(){
  const link=new URL(location.href)
  link.searchParams.set('level','5')
  leaveVillage(link)
}
const otherLevel=()=>button(upriver?'Level 1 · Two shores':'Level 2 · Sail upriver',savedOk?'Separate village · saves stay here':'Local save unavailable',sail)
const level3=()=>button('Level 3 · Winter road',savedOk?'Separate road · saves stay here':'Local save unavailable',winterRoad)
const level4=()=>button('Level 4 · The long lots',savedOk?'Separate coast · saves stay here':'Local save unavailable',longLots)
const level5=()=>button('Level 5 · Pointe-aux-Roches',savedOk?'Two-cove headland · saves stay here':'Local save unavailable',headland)
const menu=()=>sheet('Your village',
  '<p>'+game.population+' neighbors · '+beds(game)+' beds · '+quantity(game.winters,'winters')+'</p>'+
  '<p class="fine"><span id="save-status">'+menuStatus()+'</span><br>Orders, view and marks sync to your playtest laptop.<br>Build '+document.documentElement.dataset.build+'</p>',
  [back(),otherLevel(),level3(),level4(),level5(),button('Neighbors',game.roofBooked?upriver?'Gathering bell crew':'Gathering roof crew':crewStatus(game),neighbors),button('Village goal',upriver?riverTitle:game.population===4?'Invite Anne & Jacques':'Veillée',goal),button('Find a place','All sites',directory),button(enabled?'Mute sounds':'Enable sounds','',()=>{
    enabled=!enabled;preference('year-audio',enabled)
    if(enabled)unlock();else void audio?.suspend()
    menu()
  }),button(scoreOn?'Music off':'Music on',scoreOn?'Plucked strings and flute':'Keep effects only',()=>{
    scoreOn=!scoreOn;preference('year-music',scoreOn)
    if(scoreOn)unlock()
    menu()
  }),button(game.celebrated?'New village':'Start over','',()=>confirmNewVillage(false)),
    button('Earlier villages','Leave for older prototypes',()=>leaveVillage('/?scenario=camp-home'),!navigator.onLine)])
function confirmNewVillage(fromStory:boolean){
  const finished=!!game.celebrated
  const cancel=fromStory?button('Back to our story','',story):back()
  const text=finished&&!upriver?'A new camp replaces the village you can tend. This device will remember the hall and supper.':
    'Replace this village on this device.'
  const start=button('Make a fresh camp','',()=>{
    checkTab()
    if(stale)return
    if(finished&&!upriver&&!remember(game)){
      sheet('Your village is still here','<p>Could not save this gathering on this device.</p>',[cancel])
      return
    }
    const result=checkpoint.write(null)
    if(result==='stale'){checkTab();return}
    if(result==='unavailable'&&(finished||restored||savedOk)){
      sheet('Cannot start over','<p>Storage is unavailable. Your current village is still open.</p>',[cancel])
      return
    }
    resetting=true;mirror?.stop();location.reload()
  })
  start.dataset.reset='confirm'
  sheet(finished?'Begin a new village?':'Start over?','<p>'+text+'</p>',[cancel,start])
}
function directory(){
  sheet('Along the river','', [back(),...sites.flatMap((s,i)=>hallVisible(game,i)?[button(s.name,caption(i),()=>{modal.close();select(i)})]:[])])
}
let table:ReturnType<typeof supperAdvice>
function goalText(){
  const g=game
  if(upriver)return nextStep(g,openLand(),table?.covered).label
  if(g.celebrated)return 'Veillée held · Revisit the gathering'
  if(g.winters&&owed(g))return 'Relief · '+owed(g)+' needed'
  if(invitationReady(g))return 'Invite Anne & Jacques · '+(welcomes(g).length>1?'choose a meal':'8 food')
  if(!g.winters){
    if(!frozen(g))return 'Veillée goal · Stock up for four nights'
    const nights=4-needs(g).tonight
    return 'First winter · '+nights+'/4 nights · '+(g.hard?g.hard+' hard':'keep everyone warm')
  }
  if(g.population===4)return beds(g)<6?'Invite two · '+beds(g)+'/6 beds':'Invite two · '+(frozen(g)?'At thaw':welcomes(g).length>1?'prepare a welcome':g.stock.food+'/8 food')
  if(beds(g)<6)return 'Rebuild homes · '+beds(g)+'/6 beds'
  if(homes(g)<4)return 'Help island homes · '+homes(g)+'/4'
  if(!g.hallAt)return 'Choose a shore for the veillée'
  if(g.hall<2)return sites[g.hallAt].name+' · '+g.hall+'/2 stages'
  if(table)return table.covered?'Host the veillée':'Supper · Risk of shortage'
  return 'Prepare supper · '+g.stock.food+'/'+price(supperOrder(g),g).food+' food'+(built(g,'oven')?' or bake':'')
}
function ovenSite(){return game.plots.findIndex(p=>p.building==='oven')}
function openLand(){
  const free=(i:number)=>(sites[i].terrain==='land'||game.plots[i].cleared)&&accessible(game,i)&&!game.plots[i].building&&!busy(game,i)
  const near=sites.findIndex((s,i)=>!s.far&&free(i))
  return near>=0?near:sites.findIndex((_,i)=>free(i))
}
function compareHalls(){
  const visit=(i:number)=>()=>{modal.close();select(i)}
  const bridge=built(game,'bridge')
  sheet('Which shore will host?', '<p>Choose a site to look around. Finishing the frame commits the village.</p>'+
    '<p>Four neighbors will raise the roof. Invite Anne and Jacques first to keep two others working.</p>',[
      button('Hearth hall','10 logs + 8 planks · short walk',visit(hall)),
      button('Island hall','8 logs + 4 planks · '+(bridge?'across your bridge':'needs a bridge (6 more logs)'),visit(islandHall)),
      back()])
}
function mealPlan(){
  const cost=price(supperOrder(game),game).food
  return cost+' food'+(sharedCatch(game)?' with the fishers':'')+(built(game,'oven')?' or 4 grain + 2 logs':'')
}
// The last ordinary meal is at 405s. Winter nights are counted by needs().
const beforeFreeze=(g:Game)=>Math.max(0,9-Math.floor(day(g)/45))*g.population/2
// Open only on the player's request. While this sheet is up, the clock
// is stopped and both choices start from exactly the same village.
function supperMenu(){
  const g=game,at=hallSite(g),n=needs(g),meals=beforeFreeze(g)
  if(!table)return
  const choices=table.choices.map(({action,left})=>{
    const o={at,action}
    const cost=resources(price(action,g))
    const b=button(hallNames[action]+' · '+cost,left?
      left.food+' food and '+quantity(left.logs,'logs')+' left':issue(g,o)||'',()=>{
        modal.close()
        execute(o)
      },!left)
    b.dataset.action=action
    b.dataset.meal='true'
    if(left){
      const label=document.createElement('strong')
      const risk=left.shortage
      const what=risk==='both'?'Food and fuel short':risk==='food'?'Food short':'Fuel short'
      const incoming=left.food<n.food+meals||left.logs<n.logs
      label.textContent=risk?(risk==='last night'?'Short on the last night':what+' in '+fmt(left.inSeconds!)):
        incoming?'Fed and warm with deliveries':'Fed and warm through thaw'
      b.className=risk?'lean':'primary'
      b.append(label)
    }
    return b
  })
  const wait=button('Keep preparing','',()=>modal.close())
  wait.className='secondary'
  sheet(upriver?'Ring the bell for supper':'Supper for ten','<p>Winter reserve · '+n.food+' food and '+quantity(n.logs,'logs')+
    (meals?'<br>Meals before freeze · '+meals+' food':'')+
    '<br>Forecast if current work continues</p>',[wait,...choices])
}
function fishingDeadline(){
  if(!sharedCatch(game))return ''
  const k=season(game)
  return k<2?'Invite before '+seasons[k+1].toLowerCase()+' for 8 extra fish.':'Six neighbors bring 8 extra fish in spring.'
}
function welcomeHint(){
  return sharedCatch(game)?'Fishers help once · save 2 food now or 4 at supper':
    built(game,'dock')?'Help both fishing homes to share their catch':
    built(game,'oven')?'Bake to save food or keep grain for supper':'Two new hands and mouths'
}
function goal(){
  const g=game
  if(g.celebrated){revisit();return}
  const go=(i:number)=>()=>{modal.close();select(i)}
  if(upriver){
    const step=nextStep(g,openLand(),table?.covered)
    const place=(at:number,label:string)=>button(label,caption(at),go(at))
    const clearing=landToClear(g)
    const steps=[button(step.label,sites[step.at]?.name||'Find a place',step.at<0?directory:go(step.at))]
    steps.push(back())
    if(g.population<10&&step.at!==0&&beds(g)>=g.population+2)steps.push(place(0,'Hearth'))
    if(openLand()<0&&clearing>=0&&step.at!==clearing&&!frozen(g))steps.push(place(clearing,'Clear a new plot'))
    const mill=g.plots.findIndex(p=>p.building==='mill')
    if(mill>=0&&step.at!==mill)steps.push(place(mill,'Sawmill'))
    if(stoneTarget(g)&&step.at!==quarrySite&&built(g,'quarry'))steps.push(place(quarrySite,'Slate quarry'))
    if(homes(g)<4&&step.at!==fishers&&step.at!==woodcutters)steps.push(button('Invite island guests','Help both pairs',river))
    sheet(riverTitle,'<p>'+g.population+'/10 neighbors · '+beds(g)+' beds · '+homes(g)+'/4 island guests<br>'+
      (built(g,'quay')?'✓':'○')+' Stone quay · '+g.hall+'/2 tower stages</p>'+
      (g.population===4?'<p>Six can settle this year. The stone quay brings two more after thaw.</p>':
       g.population===6?'<p>Luc and Marie can haul stone together. Four neighbors raise the base.</p>':
       g.population===8?'<p>Raise the base to welcome Émile and Margot. Eight lift the bell together.</p>':''),
      steps)
    return
  }
  const choose=(b:Plan)=>{
    const existing=g.plots.findIndex(p=>p.building===b)
    const land=openLand()
    if(existing>=0&&b==='mill'){go(existing)();return}
    if(land<0){directory();return}
    modal.close();select(land);building=b;render()
  }
  const chooseMeal=g.population===4&&g.winters>0&&!frozen(g)&&beds(g)>=6
  const stores=g.stock.food+' food'+(built(g,'oven')?' · '+g.stock.grain+' grain · '+quantity(g.stock.logs,'logs'):'')
  const invite=chooseMeal?'<section id="welcome"><b>Invite Anne &amp; Jacques</b><br>On hand · '+stores+
    '<div></div>Two more hands · winter food rises from 16 to 24.<br>'+welcomeHint()+(sharedCatch(g)?'<br>'+fishingDeadline():'')+'</section>':
    g.population===4?'<p>Invite Anne and Jacques after thaw with six beds and a meal. '+(built(g,'dock')||built(g,'oven')?welcomeHint()+'.':'Bring 8 food.')+'</p>':''
  const housing=beds(g)<6?button(!built(g,'mill')?'Build a sawmill':g.stock.planks<4?'Saw planks':'Build a house',
    'Each house takes 4 planks and sleeps two',()=>choose(!built(g,'mill')||g.stock.planks<4?'mill':'house')):null
  const missing=[fishers,woodcutters].filter(i=>g.shore[i-fishers].homes<2)
  const guests=missing.length===1?button((busy(g,missing[0])?'Visit the ':'Help the ')+sites[missing[0]].name.toLowerCase(),guestStatus(missing[0]),go(missing[0])):
    button('Island homes',missing.length?'Help both pairs to invite them':'All invited · optional trade',river)
  const ready=table
  const visitHall=g.winters&&!g.hallAt?button('Choose a hall site','Hearth or island · compare costs',compareHalls):
    button(ready?'Host the veillée':sites[hallSite(g)].name,ready?(ready.covered?'Choose supper · '+sites[hallSite(g)].name:'Risk of shortage · compare meals'):caption(hallSite(g)),go(hallSite(g)))
  const close=back()
  if(ready){
    visitHall.dataset.supper='true'
    if(ready.covered)visitHall.className='primary'
  }
  if(ready||chooseMeal)close.className='secondary'
  sheet('A veillée for both shores',
    '<p>'+(!g.winters?'○ Reach the first thaw':g.warmWinter?'✓ Warm winter · Year '+g.warmWinter:'✓ Through a hard winter')+
    (g.winters&&owed(g)?'<br>○ Needed now · '+owed(g):'')+
    '<br>'+(g.population===6&&beds(g)>=6?'✓':'○')+' '+g.population+'/6 neighbors · '+beds(g)+'/6 beds'+
    '<br>'+(homes(g)===4?'✓':'○')+' Island guests · Fishers '+g.shore[0].homes+'/2 · Woodcutters '+g.shore[1].homes+'/2'+
    '<br>'+(g.hall===2?'✓':'○')+' '+g.hall+'/2 hall stages'+
    (g.hall===2&&g.population===6&&homes(g)===4?'<br>○ Serve supper · '+mealPlan():'')+'</p>'+
    invite,
    [close,...(housing?[housing]:[]),guests,visitHall,button('Winter plan','',report)])
  if(chooseMeal){
    const meals=welcomes(g).map(a=>action(0,a))
    const enabled=meals.filter(b=>!b.disabled)
    if(enabled.length===1)enabled[0].className='primary'
    el('welcome').querySelector('div')!.append(...meals)
  }
}
function revisit(){
  if(stale||!game.celebrated)return
  modal.close();unlock();if(upriver&&enabled)sounds?.cue('bell');ending(true)
  record('revisit supper');save()
}
function ending(animate=false){
  view.partyStart=animate?performance.now():-5000
  paused=true;view.gathering=true
  root.classList.add('gathering')
  view.canvas.parentElement!.inert=true
  view.home()
  const site=sites[hallSite(game)]
  view.camera.target.set(site.x,0,site.z-(upriver?.15:.8))
  if(upriver)el('supper').querySelector('h1')!.textContent='The bell carries across the river'
  el('supper').querySelector('p')!.textContent=menuName(game)+(upriver?' · Ten neighbors and four guests':' for ten at the '+site.name.toLowerCase())
  el('supperYear').textContent='Village complete · Year '+(Math.floor(game.celebrated/540)+1)
  el('supper').querySelector('h1')!.focus({preventScroll:true})
  render()
}
el('recap').onclick=story
function story(){
  const g=game
  const site=hallSite(g)
  if(upriver){
    sheet('The first peal','<p>Margot pulled the rope. Across the river four doors opened. The quarry crew heard it all the way up the bluff.</p><p>Year '+year(g)+' · Ten neighbors · '+menuName(g)+'</p>',
      [button('Back to the tower','',()=>modal.close()),otherLevel(),level3(),level4(),level5(),button('Begin a new village','Cap aux Pins',()=>confirmNewVillage(true))])
    return
  }
  const past=previousGatherings(g)
  const earlier=past.length?'<details><summary>Earlier gatherings</summary>'+past.map(describe).join('<br>')+'</details>':''
  const invitation=site===hall?'Try the old stone footings across the river':'Try the hearth hall without a bridge'
  const welcome=g.welcome==='bread'?'Anne remembered the warm loaf the village gave them when they arrived.':
    g.welcome==='pier'?'Jacques spotted the fishers who had met them at the pier with supper.':
    site===islandHall?'Anne and Jacques crossed the bridge to the old stone footings. The island families had lit the lamps.':
    'At the hearth hall, Jacques pulled up a bench for the four guests from across the river.'
  const stores=g.supperStores!
  const memory=stores.shortage?'They shared what they had, leaving '+stores.food+' food and '+quantity(stores.logs,'logs')+' in store.':
    'With the work already in hand, there was enough to see everyone through the thaw.'
  const meal=g.meal==='shared'?'Both fishing families brought their catch to the long table.':
    g.meal==='loaves'?'Anne broke the first warm loaf. The crust crackled as she passed it down the table.':
    'Anne set the last of the harvest beside a dish of river fish.'
  const tableStory=g.welcome==='bread'&&g.meal==='loaves'?
    'On her first evening here, someone had handed Anne a warm loaf. Tonight she broke one for the guests from across the river.':
    welcome+' '+meal
  // A perfect winter earned while tending later cannot rewrite this evening.
  const warm=g.warmWinter&&g.warmWinter<=Math.floor(g.celebrated/yearLength)
  const winter=warm?'First warm winter · Year '+g.warmWinter:'After a hard winter, everyone ate together.'
  sheet('Both shores, one table',
    '<p>'+tableStory+' '+memory+'</p>'+
    '<p>'+winter+'<br>'+sites[site].name+' · Year '+(Math.floor(g.celebrated/540)+1)+
    '<br>'+menuName(g)+' · Six neighbors and four guests</p>'+earlier,
    [button('Back to the table','',()=>modal.close()),otherLevel(),level3(),level4(),level5(),
      button('Begin a new village',invitation,()=>confirmNewVillage(true))])
}
el('tend').onclick=()=>{
  leaveParty();unlock();paused=false;record('keep tending');render();save()
}
function leaveParty(){
  if(!view.gathering)return
  root.classList.remove('gathering')
  view.canvas.parentElement!.inert=false
  view.gathering=false;view.home()
}
function appeal(){
  if(game.helped===4)return 'All four island homes supplied.'
  if(year(game)%3===1)return 'Fishers need 2 logs each. Woodcutters need 3 food each.'
  const {reason,cost}=request(game)
  const oven=game.plots[ovenSite()]
  if(cost.grain&&!built(game,'field')&&homes(game)<4&&game.stock.grain<cost.grain*(4-homes(game))){
    const hint=day(game)<280?'Plant wheat before autumn · 2 logs.':'Requests change at thaw.'
    return resources(cost)+' per family. '+hint
  }
  return reason+' · '+resources(cost)+' per family.'+(cost.grain&&oven&&!oven.rest&&!oven.hold?' The oven can hold 4 grain.':'')
}
function guestStatus(i:number){
  const count=game.shore[i-fishers].homes
  if(count===2)return '2/2 invited · optional trade'
  return count+'/2 invited · '+(busy(game,i)?'supplies on the way':'help '+(2-count)+' more')
}
function shoreInfo(i:number){
  const s=game.shore[i-fishers]
  const due=resources(cargo(i,s.served,s.returned))
  const when=frozen(game)?'thaw':'freeze'
  const trade=s.served+'/2 this year · '
  if(due)return trade+due+' at '+when
  if(s.returned)return trade+resources(cargo(i,s.returned))+' received'
  return trade+resources(cargo(i,2))+' for both at '+when
}
function river(){
  sheet('Across the river','<p>'+appeal()+'</p><p>Invitations last. Trade renews each spring.</p>',
    [back(),...(upriver?[fishers,woodcutters]:[fishers,woodcutters,cedar,9]).map(i=>button(sites[i].name+(i===fishers||i===woodcutters?' · '+guestStatus(i):''),
      i===cedar||i===9?caption(i):shoreInfo(i),()=>{modal.close();select(i)}))])
}
function restUntilThaw(){
  if(stale||!quietNights(game))return
  modal.close()
  hideAt=0
  view.leaveWatch();watchedJob=undefined
  selected=view.selected=-1;building=null
  record('sleep until thaw')
  progress(yearLength-day(game),false)
}
function report(){
  const n=needs(game)
  const incoming=resources(returns(game))
  const forecast=winterForecast(game)
  const stock=forecast?.stock
  const sleep=stock?[button('Sleep until thaw',quantity(forecast.nights,'safe nights')+(upriver?' · Workshops stay active':' · Skip remaining ice trips'),restUntilThaw)]:
    forecast?.fuelRisk?[button('Check the oven','Pause it to save heating logs',()=>{modal.close();select(ovenSite())})]:[]
  const meals=beforeFreeze(game)
  sheet('Winter plan','<p><b>Food '+game.stock.food+' / '+n.food+' · Logs '+game.stock.logs+' / '+n.logs+'</b><br>'+
    quantity(n.tonight,'nights')+' · '+game.population+' food and '+quantity(n.fuel,'logs')+' each'+
    (owed(game)?'<br>Includes '+owed(game)+' owed now':'')+'</p>'+
    (frozen(game)?'':'<p>'+(meals?'Allow another '+meals+' food before winter. ':'')+'The pier and wood yard stop at freeze.</p>')+
    (stock?'<p><b>At thaw · '+stock.food+' food · '+quantity(stock.logs,'logs')+(upriver?' · '+stock.planks+' planks · '+stock.stone+' stone':'')+'</b></p>':forecast?.fuelRisk?'<p>The oven will use logs needed for heat.</p>':'')+
    (frozen(game)&&table?(table.covered?upriver?'<p>Ring the bell before thaw.</p>':'<p>Your hall is ready. Host supper before thaw.</p>':
      '<p>Serving supper now risks a shortage.</p>'):
      forecast?.supperIn?'<p>Supper will be ready in '+forecast.supperIn+'s, before thaw.</p>':'')+
    '<p>'+appeal()+(incoming?'<br>Due at '+(frozen(game)?'thaw':'freeze')+' · '+incoming:'')+'</p>'+
    '<details><summary>Winter tips & recent news</summary><p>Each bed used saves a log per night. Even years cost one extra log each night. New fields ripen in 60s. Spring regrowth takes 90s. The oven works all winter. Free neighbors find emergency food or fuel.</p>'+
    '<p>'+game.log.slice(0,3).join('<br>')+'</p></details>',[...sleep,back(),button('Across the river',game.helped+'/4 this year',river),button('Check the hearth','',()=>{modal.close();select(0)})])
}
const owed=(g:Game)=>[g.hunger?g.hunger+' food':'',g.cold?quantity(g.cold,'logs'):''].filter(Boolean).join(' + ')
function deliverySpace(){
  if(root.classList.contains('receiving'))el('app').style.setProperty('--below',modal.offsetHeight+12+'px')
}
new ResizeObserver(deliverySpace).observe(modal)
function stopDelivery(){
  if(!view.delivery)return
  root.classList.remove('receiving')
  view.endDelivery()
  el('parcel').textContent=''
  delete el('parcel').dataset.arrived
}
function followCarrier(){
  const trip=view.delivery!,badge=el('parcel')
  const p=view.project(view.guests[trip.goods.food?0:1].position,1.58)
  const x=Math.min(view.canvas.clientWidth-85,Math.max(85,p.x))
  badge.style.transform='translate('+Math.round(x)+'px,'+Math.round(Math.max(43,p.y))+'px) translate(-50%,-100%)'
  if(badge.dataset.arrived===String(trip.arrived))return
  badge.dataset.arrived=String(trip.arrived)
  badge.textContent=trip.arrived?'+'+resources(trip.goods)+' · home':
    trip.goods.food&&trip.goods.logs?'From the island':trip.goods.food?'From the fishers':'From the woodcutters'
  if(trip.arrived&&enabled&&!document.hidden)sounds?.cue('finish')
}
function milestone(){
  paused=true
  const d=day(game),n=needs(game)
  const goods=!d?game.thawCargo||{}:d===420?returns(game,true):{}
  const gift=resources(goods)
  const debt=owed(game)
  const title=!d?(game.lastHard?'The river thaws':'Four warm nights'):d===420?'The river freezes':d===280?'Autumn stores':'The summer run'
  const detail=!d&&debt?'A hard winter. Still needed · '+debt+'. '+(game.hunger?'Check the fishing bend.':'Cut a grove for firewood.'):
    !d?(game.lastHard?quantity(game.lastHard,'difficult nights')+'. Everyone is fed and warm again.':'Everyone ate and slept warm.')+
    ' You supplied '+game.lastHelped+'/4 island homes. '+appeal()+(year(game)%2===0?' A colder winter lies ahead.':'')+(upriver?' '+goalText()+'.':game.population===4?' Invite Anne and Jacques before raising the roof to keep two hands free.':!game.hallAt?' Choose a hall site in the goal bar.':''):
    d===420?'Fishing and logging stop. Four nights need '+(n.food-game.hunger)+' food and '+quantity(n.logs-game.cold,'logs')+'. '+(debt?'Still owed · '+debt+'. ':'')+(game.helped<4?'Help over ice brings supplies at thaw.':'All four families supplied.'):
    d===280?'Bring in the last fish. '+(game.helped===4?'Both pairs are ready for winter.':appeal()):
    debt?'Fresh fish are running. Still needed · '+debt+'. '+summerRelief(game):
    game.winters?'Fresh fish are running. '+appeal()+' You have until autumn to plant wheat.':
    'Fresh fish have arrived. Plant your last wheat and start baking. A sawmill can supply planks for warmer houses.'
  const receipt=gift?'<b>Received · '+[goods.food?'Fishers +'+goods.food+' food':'',goods.logs?'Woodcutters +'+goods.logs+' logs':''].filter(Boolean).join(' · ')+'</b>':''
  const extraFish=deepWater(game)&&d!==420?'<p>Deep water · 8 extra fish. A second neighbor joins when free.</p>':''
  sheet(title,receipt+extraFish+'<p>'+detail+'</p>',[button('Continue','',()=>{modal.close();stopDelivery();paused=false;render()}),button('Look around','Stay paused',()=>{modal.close();stopDelivery()})])
  if(gift){
    root.classList.add('receiving')
    deliverySpace()
    view.showDelivery(game,goods)
  }
}
function pierTrip(){
  const crew=game.jobs.filter(isPierTrip)
  if(!crew.length)return ''
  const j=crew[0],time=2*j.walk+j.work-j.age
  if(!frozen(game)&&day(game)+time-j.walk>420)return 'Freeze before the nets are in'
  const food=crew.reduce((sum,p)=>sum+p.gain.food!,0)
  return quantity(crew.length,'fishers')+' · '+food+' food in '+time+'s'
}
function caption(i:number){
  const p=game.plots[i],s=sites[i],j=busy(game,i)
  if(upriver){
    if(i===0)return game.population===10?'Ten neighbors · '+beds(game)+' beds':
      'Invite '+nextPair(game)+' · '+(game.population===6?'pair at quarry':game.population===8?'8 lift the bell':beds(game)+' beds')
    if(i===quarrySite&&!j&&!stoneTarget(game))return 'Tower supplied · no more stone needed'
    if(p.building==='quarry'&&!p.rest){
      if(j){
        const team=game.jobs.filter(isQuarryTrip)
        const amount=team.reduce((n,t)=>n+t.gain.stone!,0)
        return (team.length===2?'Two hauling · ':'')+amount+' stone in '+(2*j.walk+j.work-j.age)+'s'+(j.cost.planks?' · shored':'')
      }
      const target=stoneTarget(game)
      if(game.stock.stone!>=target)return target===8?'Bell stone ready · saving planks':'Store full · '+game.stock.stone+' stone'
      if(!p.brace)return game.population>=8?'Two can haul 4 · shore up for 8':'2 stone per trip · shore up for 6'
      if(canShoreUp(game))return game.population>=8?'Shoring · up to 8 stone with two':'Shoring · 4 planks for 6 stone'
      return game.stock.planks<8?'Shoring needs 8 planks in store':'Saving project planks'
    }
    if(p.building==='mill'&&p.supply){
      const target=plankTarget(game)
      if(!target&&!j)return 'Auto resting · saving logs for supper'
      return 'Auto · '+game.stock.planks+'/'+target+' planks · keep '+sawReserve(game)+' logs'+(j?' · '+(2*j.walk+j.work-j.age)+'s':'')
    }
    if(!j&&isHall(i))return game.celebrated?'Bell rung':game.roofBooked?crewStatus(game):!game.hall?'Stone base · 8 neighbors after thaw':game.hall===1?'Hang bell · 10 neighbors':homes(game)<4?'Help both island pairs':'Ring the bell · '+mealPlan()
    if(!j&&isWoodlot(game,i)){
      const yard=s.grove!,now=yardLogs(game,yard,true)
      return sites[yard].name.split(' ')[0]+' yard · '+now+' → '+(now-1)+' logs/trip if cleared'
    }
    if(p.building==='yard'){
      const next=yardLogs(game,i,true)
      return (frozen(game)?'Winter closure':p.rest?'Paused':j?quantity(j.gain.logs!,'logs')+' in '+(2*j.walk+j.work-j.age)+'s':'Auto · up to 18 logs')+' · '+next+' per trip'
    }
    if(!j&&s.terrain==='trees'&&p.stock&&!frozen(game))return p.stock+' standing · Yard yields '+yardLogs(game,i,true)+' logs/trip'
    if(!j&&!p.building&&i===quarrySite&&accessible(game,i))return 'Cut stone for the quay and bell tower'
    if(!j&&!p.building&&i===quaySite)return 'Bring families upriver after thaw'
    if(!j&&p.building==='dock'&&!frozen(game))return game.catchLeft+' fish left · stock up to '+foodTarget(game)+' food'
  }
  const held=p.hold?' · '+Math.min(4,game.stock.grain)+'/4 grain held':''
  // Site captions always describe the orders available at that site.
  if(j&&isPierTrip(j))return pierTrip()+(p.rest?' · Pausing':deepWater(game)?' · Deep water':'')
  if(j)return (s.terrain==='shore'?guestStatus(i)+' · ':'')+j.what+' · '+(j.work+j.walk*2-j.age)+'s'+held
  if(isHall(i)){
    if(!game.winters)return 'Choose a shore after the first thaw'
    if(game.celebrated)return 'Both shores together'
    if(game.hall===2)return hallNeeds(game)??(supperReady(game)?'Choose supper':mealPlan())
    if(game.roofBooked)return 'Supplies held · '+crewStatus(game)
    if(game.hall)return 'Four raise the roof · '+(game.population===4?'invite two to keep working':'two can keep working')
    return i===islandHall?'Stone footings save 4 planks · bridge required':'Short walk · no bridge needed'
  }
  if(i===2&&frozen(game))return 'Cut through the ice for 2 food'
  if(s.terrain==='shore')return guestStatus(i)+' · '+shoreInfo(i)+' · '+crossing(game)+
    (i===fishers&&sharedCatch(game)?' · Shared catch ready':'')
  if(s.terrain==='trees'&&!p.building&&frozen(game))return 'Snowbound until spring'
  if(s.terrain==='trees'&&!p.building&&!p.stock)return 'Regrowing · '+(p.next-game.time)+'s'
  if(i===cedar&&!accessible(game,i))return p.stock+' logs · canoe · bridge for yard'
  if(!accessible(game,i))return 'Build a bridge to reach this bank'
  if(p.building){
    if(p.building==='bridge')return 'Open · cross together in every season'
    if(p.rest)return 'Paused'+held
    if(p.building==='field')return p.ripe && !frozen(game)?'Wheat · '+Math.max(0,p.ripe-game.time)+'s to harvest':'New crop in spring'
    if(p.building==='oven')return '2 grain + 1 log → 6 food'+(held||(nearWheat(game,i)?' · near wheat':''))
    if(p.building==='dock'&&foodTarget(game)>24)return game.catchLeft+' fish left · Gathering up to '+foodTarget(game)+' food for supper and winter'
    if(p.building==='dock')return (frozen(game)?'Closed for winter':game.catchLeft+' fish left')+
      (deepWater(game)?' · Deep water · +8 per run':game.shore[0].homes===2?' · Six neighbors unlock deeper water':' · Help both fishing homes')
    if(p.building==='yard')return frozen(game)?'Closed for winter':'Automatic · stores up to 18 logs'
    return plans[p.building].info
  }
  if(!i&&game.population===4&&game.winters&&beds(game)>=6&&!frozen(game))return 'Invite Anne & Jacques · '+welcomeHint()+(sharedCatch(game)?' · '+fishingDeadline():'')
  if(!i)return beds(game)+' beds · '+game.population+' neighbors'
  if(s.terrain==='trees')return p.stock+' logs standing · '+walk(i,game)+'s walk'
  if(s.terrain==='fish')return frozen(game)?'Frozen until spring':game.catchLeft+' fish left this season'
  if(s.terrain==='water')return 'Bypass canoe · unlock island yard and field'
  return grainYield(s)===12?'Rich soil · 12 grain':walk(i,game)+'s from the hearth'
}
function select(i:number,watch?:Game['jobs'][number]){
  if(i>=0&&enabled){unlock();sounds?.cue('select')}
  leaveParty();view.leaveWatch();watchedJob=watch;selected=i;view.selected=i;confirmRemove=false;building=null;record('site '+i)
  render()
  if(upriver&&i>=0&&!watch){
    const p=view.project(sites[i])
    if(p.x<22||p.y<44||p.x>view.canvas.clientWidth-22||p.y>view.canvas.clientHeight-22)view.camera.target.set(sites[i].x,0,sites[i].z)
  }
  if(isHall(i)&&!watch&&supperReady(game))supperMenu()
}
function execute(o:Order){
  if(stale)return false
  if(modal.open)return false
  stopDelivery()
  leaveParty()
  if(!apply(game,o)){say(issue(game,o)||'Unavailable');render();return false}
  view.leaveWatch();watchedJob=undefined
  run.trace.orders.push({...o,time:game.time})
  if(enabled){unlock();sounds?.cue('place')}
  const aid=o.action==='share'||o.action==='pair'
  const policy=o.action==='brace'||o.action==='conserve'||o.action==='supply'||o.action==='stopSaw'||o.action==='hold'||o.action==='release'
  say(o.action==='pause'?plans[game.plots[o.at].building!].name+(game.plots[o.at].rest?busy(game,o.at)?' · Pausing after this trip':' · Work paused':' · Work resumed'):
    o.action==='cancel'?'Order withdrawn':isWelcome(o.action)||aid||policy?game.log[0]:'Work ordered · '+sites[o.at].name)
  selected=-1;view.selected=-1;building=null
  if(!upriver&&isWelcome(o.action)&&deepWater(game))say('Anne & Jacques join · +8 fish next run')
  const won=o.action==='feast'||o.action==='shared'||o.action==='loaves'
  if(won){
    if(upriver&&enabled)sounds?.cue('bell')
    hideAt=0
    ending(true)
  }
  save()
  if(won&&!upriver&&savedOk&&!stale)remember(game)
  render();return true
}
function action(i:number,a:Action){
  const p=game.plots[i],o={at:i,action:a},why=issue(game,o)
  if(isWelcome(a)){
    const cost=resources(price(a,game,i))
    const label=!upriver&&a==='invite'&&(!game.winters||beds(game)<6)?'Invite two':welcomeNames[a]
    const b=button(label,cost+(why?' · '+why:''),()=>{
      modal.close();execute(o)
    },!!why)
    b.dataset.action=a
    return b
  }
  if(a==='hold'||a==='release'){
    const label=a==='hold'?'Hold 4 grain':'Bake all'
    const sub=a==='hold'?'Bake surplus':'End hold'
    const b=button(label,(p.rest?'Resume · ':'')+sub,()=>execute(o),!!why)
    b.dataset.action=a
    return b
  }
  if(a==='brace'||a==='conserve'){
    const b=button(a==='brace'?'Shore up':'Save planks',a==='brace'?'At 8+ planks · spend 4 for +4 stone':'2 stone per trip',()=>execute(o))
    b.dataset.action=a
    return b
  }
  if(a==='supply'||a==='stopSaw'||a==='clear'){
    const b=button(a==='clear'?sites[i].fertile?'Clear rich soil':'Clear land':a==='supply'?'Auto-saw':'Stop auto',
      why||(a==='clear'?'+'+clearing.logs+' logs · '+(clearing.work+2*walk(i,game))+'s':a==='supply'?plankTarget(game)?'Keep '+plankTarget(game)+' planks':'As needed':busy(game,i)?'Finish batch':'Manual only'),()=>execute(o),!!why)
    b.dataset.action=a
    return b
  }
  const title=a==='roof'&&available(game)<crewSize(game,a)?'Gather crew':a in hallNames?(upriver?towerNames:hallNames)[a as keyof typeof hallNames]:a in plans?plans[a as Plan].name:
    a==='pair'?'Both homes':a==='share'?'One home':a==='ice'?'Ice fish':a==='cut'?'Cut once':a==='fish'?'Fish once':a==='pause'?(p.rest?'Resume':'Pause'):
    a==='cancel'?'Cancel order':a==='saw'?'Saw 4 planks':confirmRemove?'Confirm removal':'Dismantle'
  const detail=a in hallNames?resources(price(a,game,i))+(why?' · '+why:a==='frame'||a==='roof'?' · '+crewSize(game,a)+' hands':''):why || (a==='share'||a==='pair'?'Send '+resources(price(a,game,i))+' · '+tripTime(game,a)+'s':
    a==='yard'&&upriver?plans.yard.cost+' logs · '+yardLogs(game,i,true)+'/trip':
    a==='cut'?Math.min(p.stock,sites[i].far?5:3)+' logs'+(i===cedar&&!upriver?' · '+tripTime(game,a)+'s':upriver?' · '+(10+2*walk(i,game))+'s':''):
    a==='fish'?Math.min(game.catchLeft,3)+' food':
    a==='ice'?'2 food · '+(2*walk(2,game)+17)+'s':a==='pause'?(p.rest?p.hold?'Hold 4 grain':'Restart work':busy(game,i)?'After this trip':'Stop work'):a==='remove'?'Recover half':resources(price(a,game,i)))
  const aid=a==='share'||a==='pair'
  const served=aid?game.shore[i-fishers].served:0
  const load=a==='pair'?2:1
  const gain=aid&&served+load<=2?resources(cargo(i,served+load,served)):''
  const late=!frozen(game)&&day(game)+tripTime(game,a)>420
  const b=button(gain&&!why?title+' → '+gain:title,detail+(gain&&!why&&(late||frozen(game))?' · at thaw':''),()=>{
    if(a==='remove'&&!confirmRemove){confirmRemove=true;render();return}
    if(a in plans && building!==a){
      if(enabled){unlock();sounds?.cue('select')}
      building=a as Plan
      render()
      return
    }
    execute(o)
  },!!why && !(a in plans && !building))
  b.dataset.action=a
  if(building===a){b.dataset.confirmPlan=a;b.className='primary';b.firstChild!.textContent='Build '+title}
  return b
}
function guide(){
  const g=game,n=needs(game)
  const oven=g.plots[ovenSite()]
  if(g.hunger&&g.stock.grain>=2&&g.stock.logs>0&&oven){
    if(oven.rest)return 'People are hungry · resume the clay oven'
    if(oven.hold&&g.stock.grain<6)return 'Hungry · release grain at the oven or wait for relief'
  }
  if(g.hunger||g.cold)return 'Needed now · '+owed(g)+' · gathering relief'
  if(upriver&&!g.celebrated){
    if(g.roofBooked)return crewStatus(g)
    const lift=busy(g,hall)
    if(lift)return (g.hall?'Eight lifting the bell':'Four raising the base')+' · '+(2*lift.walk+lift.work-lift.age)+'s · Tap tower to watch'
    if(frozen(g))return quantity(n.tonight,'nights')+' left · '+g.helped+'/4 supplied this year'
    if(g.time<140&&!g.plots.some(p=>p.building))return 'Cut groves for logs · keep woods for stronger yards'
    if(plankTarget(g)&&!built(g,'mill')&&g.stock.planks<4){
      if(g.jobs.some(j=>j.plan==='mill'))return 'Sawmill under way · each house needs 4 planks'
      return g.stock.logs<5?'Gather 5 logs for the sawmill':'Choose a building plot for the sawmill'
    }
    if(plankTarget(g)&&built(g,'mill')&&!g.plots.some(p=>p.supply)&&g.stock.planks<4)return 'Tap the sawmill to stock planks automatically'
    if(table)return table.covered?'Tap the tower to ring the bell':'Check supper costs at the tower'
    if(g.population>=6&&!built(g,'field'))return 'Plant wheat to feed a larger village'
    if(built(g,'field')&&!built(g,'oven'))return 'Build a clay oven to bake your grain'
    if(needsQuarry(g)){
      if(busy(g,quarrySite))return 'Stone will supply the quay and bell tower'
      if(g.population<6||beds(g)<8)return 'Each house shelters two and saves winter fuel'
      return g.stock.planks<8?'Save 8 planks for the slate quarry':'Open the quarry on the north bluff'
    }
    const quarry=g.plots[quarrySite]
    if(quarry.building&&!quarry.rest&&!quarry.brace&&g.stock.stone!<stoneTarget(g)&&canShoreUp(g))return 'Quarry · trade spare planks for faster stone'
    if(!built(g,'quay'))return 'Build the quay upriver for fish and families'
    if(homes(g)<4)return 'Help both island pairs to invite them'
    return g.hall===2?'Bring supper to the tower':'Clear more woodland or check winter stores'
  }
  if(g.celebrated)return view.gathering?'Both shores together · Play to keep tending':'Your village is complete · tend it freely'
  if(g.roofBooked)return crewStatus(g)
  if(table)return table.covered?'Select the hall to choose supper':'Stock up or serve now · check the hall'
  const missing=hallNeeds(g)
  if(missing)return missing
  if(g.hall===2){
    const trip=pierTrip()
    if(trip)return 'Supper · '+trip
    if(deepWater(g)&&!frozen(g)&&!g.plots[2].rest){
      if(!g.catchLeft)return 'Shoal spent · '+(season(g)===2?'ice fishing':'next run')+' in '+fmt(140-day(g)%140)
      if(g.plots[2].next>g.time)return 'Supper · next pier trip in '+(g.plots[2].next-g.time)+'s'
    }
    return 'Supper · '+mealPlan()
  }
  if(frozen(g))return quantity(n.tonight,'nights')+' left · '+g.helped+'/4 supplied this year'
  if(invitationReady(g))return fishingDeadline()||'Anne and Jacques can join you · tap Invite above'
  if(g.winters && g.population===4 && beds(g)<6)return 'Three houses make room for Anne and Jacques'
  const opening=openingHint(g)
  if(opening)return opening
  if(g.winters&&g.hall<2){
    if(!g.hallAt)return 'Compare hall sites · tap the goal or either star'
    const j=busy(g,g.hallAt)
    if(j)return j.what+' · '+(j.work+2*j.walk-j.age)+'s left'
    if(g.stock.planks<4)return built(g,'mill')?'Saw 4 planks for the hall roof':'Build a sawmill for the hall'
    return g.stock.logs<4?'Roof · '+g.stock.logs+'/4 logs':'Select the hall to fit the roof'
  }
  if(day(g)<280&&!built(g,'field'))return 'Plant wheat or save logs for a warmer home'
  if(g.stock.grain && !built(g,'oven'))return 'Build an oven to bake the grain'
  if(day(g)<280 && !beds(g))return g.stock.planks>=4?'Build a warmer home':built(g,'mill')?'Saw planks for a warmer home':'A sawmill makes planks for warmer homes'
  if(day(g)>=280 && n.logs>g.stock.logs && beds(g)<g.population)return 'Build warm houses or cut more wood'
  if(g.helped===4)return 'Both shores supplied · check your winter stores'
  return n.logs>g.stock.logs||n.food>g.stock.food?'Fill the stores or trade across the river':appeal()
}
let key=''
function orders(safe:number){
  const i=selected,p=game.plots[i]
  const bonus=building==='field'&&grainYield(sites[i])===12?' · 12 grain':building==='oven'&&nearWheat(game,i)?' · Nearby wheat!':''
  const waiting=game.roofBooked&&!game.hunger&&!game.cold&&el('hands').offsetWidth
  // Watching automatic relief must never offer a different worker's
  // Cancel button, even when the relief trip ends while this view is open.
  const relief=watchedJob?.kind==='rescue'&&watchedJob.at===i?watchedJob:undefined
  el('title').textContent=relief?names[relief.id]+' · '+(game.jobs.includes(relief)?
    'Relief · '+relief.what+' · '+(2*relief.walk+relief.work-relief.age)+'s':'Relief delivered'):
    i<0?waiting?upriver?'Bell supplies held · new orders can delay the lift':'Supplies held · new orders can delay the roof':guide():building==='house'&&upriver?'House · '+beds(game)+'/10 beds · sleeps two, saves up to 2 logs/night':
    building==='yard'&&upriver?'Wood yard · '+yardLogs(game,i,true)+' logs/trip · +1 per linked wood':
    building?plans[building].name+' · '+plans[building].info+bonus:
    (p.building?plans[p.building].name:sites[i].name)+' · '+caption(i)
  const oven=ovenSite()
  const policy=isHall(i)&&game.hall===2&&!game.celebrated&&oven>=0?
    [game.plots[oven].hold?button('Oven',Math.min(4,game.stock.grain)+'/4 held',()=>select(oven)):action(oven,'hold')]:[]
  const actions=relief?[button(sites[i].name,'Site orders',()=>select(i)),button('Back','',()=>select(-1))]:
    i<0&&frozen(game)?[button('Island',game.helped+'/4 this year',river),
    button('Ice fish','2 food',()=>select(2)),button('Places','All sites',directory),
    ...(safe?[button('To thaw',quantity(safe,'safe nights'),report)]:[])]:
    i<0?[button('Wood',built(game,'yard')?'Yard':'Cut a grove',()=>{
      const trees=[1,3,cedar]
      if(upriver)trees.sort((a,b)=>yardLogs(game,b,true)-yardLogs(game,a,true))
      select(trees.find(k=>game.plots[k].building==='yard')??trees.find(k=>!issue(game,{at:k,action:'cut'}))??
        trees.sort((a,b)=>game.plots[a].next-game.plots[b].next)[0])
    }),
    button('Food',built(game,'dock')?game.plots[2].rest?'Pier paused':'Pier':upriver?'Fish the cove':'Fish the bend',()=>select(2)),
    upriver&&openLand()<0&&landToClear(game)>=0?button('Clear','New land',()=>select(landToClear(game))):openLand()<0?button('Places','All sites',directory):button('Build','Choose land',()=>select(openLand())),
    button('River',game.helped?game.helped+'/4 this year':built(game,'bridge')?'Island':'Canoe',river)]:
    [...(isHall(i)&&game.celebrated?[button('Revisit the gathering',menuName(game),revisit)]:
      isHall(i)&&supperReady(game)?[button(upriver?'Ring the bell':'Choose supper',mealPlan(),supperMenu)]:
      (building?[building]:options(game,i)).map(a=>action(i,a))),
      ...(upriver&&i===hall&&busy(game,i)&&!watchedJob?[button('Watch crew','Close up',()=>{
        select(i,busy(game,i));view.watch(i)
      })]:[]),
      ...policy,
      ...(upriver&&isWoodlot(game,i)&&!busy(game,i)?[button('Keep woods','See '+sites[sites[i].grove!].name.split(' ')[0]+' yard',()=>select(sites[i].grove!))]:[]),
      ...(!accessible(game,i)?[button('See bridge','6 logs',()=>select(9))]:[]),
      ...(!upriver&&isHall(i)&&game.winters&&!game.hallAt?[button('Compare sites','',compareHalls)]:[]),
      button('Back','',()=>building?select(i):select(-1))]
  const stamp=[i,building,actions.map(a=>a.outerHTML)].join()
  if(stamp!==key){el('actions').replaceChildren(...actions);key=stamp}
}

const pins=sites.map((s,i)=>{
  const pin=button('','',()=>select(i));pin.dataset.site=String(i)
  pin.onclick=e=>{if(e.detail===0)select(i)}
  el('pins').append(pin);return pin
})
function render(){
  frameDirty=true
  const g=game,n=needs(g),k=season(g)
  root.setAttribute('data-time',String(g.time))
  root.setAttribute('data-season',seasons[k])
  table=supperAdvice(g)
  el('goal').textContent=goalText()+'\u00a0›'
  el('goal').classList.toggle('ready',!g.celebrated&&(invitationReady(g)||!!table?.covered))
  el('date').textContent='Year '+year(g)+'   ·   '+seasons[k]
  const hold=g.plots[ovenSite()]?.hold
  const animate=!paused&&!modal.open&&!reducedMotion.matches
  for(const entry of storeCells){
    const key=entry.key as keyof Game['stock']
    const v=g.stock[key]??0
    const target=key==='food'?n.food:key==='logs'?n.logs:0
    const reserve=target?'<span class="target">/'+target+'</span>':''
    const held=hold&&key==='grain'?'<span class="held" aria-label="Hold four grain"> · hold 4</span>':''
    const html=v+reserve+held
    if(entry.amount.innerHTML!==html)entry.amount.innerHTML=html
    entry.amount.classList.toggle('low',v<target)
    if(animate&&v>entry.previous)pulseStore(entry.cell)
    entry.previous=v
  }
  if(bedsAmount){
    const bText=String(beds(g))
    if(bedsAmount.textContent!==bText)bedsAmount.textContent=bText
  }
  el('aim').textContent=frozen(g)?'Night in '+fmt(n.until):'Freeze in '+fmt(n.until)
  const outlook=winterForecast(g)
  el('forecast').classList.toggle('warning',!!outlook?.fuelRisk)
  el('forecast').innerHTML=outlook?.fuelRisk?'<b>Oven will use heating logs · check winter plan</b>':'Reserve &nbsp; · &nbsp; <b class="'+(g.stock.food>=n.food?'ready':'')+'">Food '+g.stock.food+'/'+(n.food-g.hunger)+'</b> &nbsp; · &nbsp; <b class="'+(g.stock.logs>=n.logs?'ready':'')+'">Logs '+g.stock.logs+'/'+(n.logs-g.cold)+'</b> &nbsp; · &nbsp; '+beds(g)+' beds'
  el('track').firstElementChild!.setAttribute('style','width:'+(day(g)/540*100)+'%')
  el('play').textContent=paused?'▶ Play':'Ⅱ Pause'
  el('speed').textContent=speed+'×'
  // Relief workers can be on the same bank as a pair of fishers.
  const watching=watchedJob&&g.jobs.includes(watchedJob)?watchedJob:undefined
  const job=watching||(selected>=0?busy(g,selected):g.jobs.find(j=>j.kind==='rescue')||g.jobs.find(j=>j.route)||g.jobs[0])
  const pair=job&&isPierTrip(job)&&selected===2?g.jobs.filter(isPierTrip):job&&isQuarryTrip(job)&&selected===quarrySite?g.jobs.filter(isQuarryTrip):[]
  const free=available(g),hands=el('hands')
  const summary=g.roofBooked?(upriver?'Bell crew · ':'Roof crew · ')+free+'/'+crewSize(g,'roof'):g.population+' hands · '+free+' free'
  const next=job?names[job.id]+' · '+(2*job.walk+job.work-job.age)+'s':''
  const detail=g.roofBooked?'Gathering':pair.length===2?pair.map(j=>names[j.id]).join(' & '):next
  hands.firstElementChild!.innerHTML=summary+(detail?'<small>'+detail+'</small>':'')
  hands.setAttribute('aria-label',g.roofBooked?crewStatus(g):summary+(job?' · '+job.what+' · '+next:''))
  const workers=workerButtons()
  // Preserve focus and taps across a timer tick.
  const activity=el('activity')
  if(activity.children.length!==workers.length)activity.replaceChildren(...workers)
  else workers.forEach((b,i)=>{
    const old=activity.children[i] as HTMLButtonElement
    old.onclick=b.onclick
    old.lastElementChild!.textContent=b.lastElementChild!.textContent
  })
  Array.from(activity.children).forEach((child,i)=>{
    const wJob=g.jobs.find(job=>job.id===i)
    ;(child as HTMLElement).style.setProperty('--done',wJob?workProgress(wJob):'0%')
  })
  pins.forEach((pin,i)=>{
    pin.hidden=!hallVisible(g,i)
    if(pin.hidden)return
    const s=sites[i],b=g.plots[i].building,j=busy(g,i)
    const choosing=selected>=0 && sites[selected].terrain==='land'
    const quiet=(isHall(i)&&g.hall===2)||(!!b || i===0 || (s.terrain==='land' && !choosing)) && !j && selected!==i
    const focus=selected<0?undefined:sites[selected]
    const linked=upriver&&focus&&(focus.terrain==='trees'&&s.grove===selected&&isWoodlot(g,i)||focus.grove===i&&isWoodlot(g,selected))
    pin.className=(linked?'linked ':'')+(s.fertile&&!b&&!j?'fertile ':'')+(quiet?'quiet ':'')+(selected===i?'active ':'')+(j?'working ':'')+(!accessible(g,i)&&i!==cedar?'locked':'')
    const symbol=j?'•':b?({quay:'⚓',quarry:'◆',field:'W',house:'⌂',yard:'♠',dock:'≈',bridge:'=',oven:'♨',mill:'▤'})[b]:
      ({brush:g.plots[i].cleared?'+':'♣',rock:'◆',quay:'⚓',trees:'♠',land:'+',fish:'≈',water:'=',camp:'⌂',hall:'★',shore:g.shore[i-fishers]?.served===2?'✓':i===fishers?'⚓':'✦'})[s.terrain]
    if(pin.textContent!==symbol)pin.textContent=symbol
    if(j)pin.style.setProperty('--done',workProgress(j))
    pin.setAttribute('aria-label',s.name+' · '+(b?plans[b].name+' · ':'')+caption(i))
    pin.title=pin.ariaLabel||s.name
  })
  orders(outlook?.nights??0)
}
function progress(n:number,stop:boolean){
  if(modal.open||stale)return
  stopDelivery()
  leaveParty()
  for(let i=0;i<n;i++){
    const before=game.log[0],jobs=game.jobs.length
    const stages=game.hall+homes(game)+game.plots.filter(p=>p.building).length
    tick(game)
    if(enabled&&stages<game.hall+homes(game)+game.plots.filter(p=>p.building).length)sounds?.cue('finish')
    if([0,140,280,420].includes(day(game))){save();milestone();break}
    if(before!==game.log[0])say(game.log[0])
    if(stop && (before!==game.log[0]||jobs!==game.jobs.length || frozen(game)&&day(game)%30===0))break
  }
  render()
}
el('hands').onclick=neighbors;el('menu').onclick=menu;el('ledger').onclick=report;el('goal').onclick=goal
view.onSelect=select;view.onBoat=river
el('mark').onclick=()=>{run.marks.push(game.time);record('mark');save();say('Marked for review · '+fmt(game.time))}
el('play').onclick=()=>{leaveParty();unlock();paused=!paused;record(paused?'pause':'play');render();save()}
el('speed').onclick=()=>{leaveParty();unlock();speed=speed===1?3:speed===3?6:1;paused=false;record('speed '+speed);render()}
el('next').onclick=()=>{unlock();hideAt=0;paused=true;progress(150,true);save()}
Array.from(el('zoom').children).forEach((b,i)=>(b as HTMLElement).onclick=()=>{if(i===2)view.home();else view.scale(i===0?1.22:1/1.22);record('camera')})
view.canvas.parentElement!.addEventListener('pointerup',()=>record('camera'))
function flush(){
  if(flushed||resetting||stale||!run.revision)return
  flushed=true;paused=true;save(true);void audio?.suspend();render()
}
function resumeUploads(){
  if(document.hidden)return
  flushed=false
  checkTab()
  mirror?.resume()
}
document.addEventListener('visibilitychange',()=>document.hidden?flush():resumeUploads())
window.addEventListener('pagehide',flush)
window.addEventListener('pageshow',resumeUploads)
window.addEventListener('online',resumeUploads)
window.addEventListener('online',updateMenuStatus)
window.addEventListener('offline',updateMenuStatus)
if('serviceWorker' in navigator && import.meta.env.PROD){
  // The installed worker still serves offline when its update cannot run.
  navigator.serviceWorker.ready.then(()=>{offline=true;updateMenuStatus()}).catch(()=>{})
  navigator.serviceWorker.register('/seasons/sw.js',{scope:'/seasons/',updateViaCache:'none'}).catch(()=>{})
}
// Build the map with the final HUD dimensions, then wait for Babylon's
// material compilation before making the controls or opening sheet visible.
render()
view.render(game,0,0)
view.scene.executeWhenReady(()=>{
  view.render(game,0,0)
  if(!restored){
    // The sheet holds a still of this exact rendered camp. Some compositors
    // discard the back buffer while a native modal covers the WebGL canvas.
    const still=document.createElement('canvas')
    still.id='arrival';still.setAttribute('aria-hidden','true')
    still.width=view.canvas.width;still.height=view.canvas.height
    const context=still.getContext('2d')
    if(context){
      context.drawImage(view.canvas,0,0)
      view.canvas.after(still)
      modal.addEventListener('close',()=>still.remove(),{once:true})
    }
  }
  root.removeAttribute('inert')
  el('loading').remove()
  openVillage()
})
function openVillage(){
// Small, replayable public surface. Inspection always returns a copy.
Object.assign(window,{inlandersYear:{
  observe:()=>structuredClone(game),trace:()=>structuredClone(run),
  preview:(o:Order)=>issue(game,o),order:execute,
  advance:(seconds:number)=>{if(!Number.isInteger(seconds)||seconds<0||seconds>540)return;paused=true;progress(seconds,false);save()},
}})
checkTab()
if(stale)return
if(restored&&run.gathering&&game.celebrated)ending()
if(checkpoint.recovered)save()
else if(restored)mirror?.queue(JSON.stringify(run))
if(!restored){
  const last=upriver?undefined:previousGatherings(game)[0]
  const memory=last?'<p class="last-table">Last gathering · '+describe(last)+'</p>':''
  sheet(upriver?riverTitle:'Two shores, before the ice',(upriver?
    '<p>Raise a bell tower for ten on the cape. Clear woods for land or keep them to feed a wood yard. Gold marks rich soil.</p>':memory+
    '<p>Cut wood and fish to keep four neighbors warm and fed. After winter, welcome two more and host a veillée for both shores.</p>')+
    '<p class="fine">'+(savedOk?'Orders, view and marks save here and sync to your laptop.':'Local storage unavailable. Keep this tab open to play.')+'</p>',
    [button('Make camp','',()=>{unlock();modal.close();paused=false;save();render()}),otherLevel(),level3(),level4(),level5()])
}
else say(checkpoint.recovered?'Recovered last good save · paused':'Village restored · paused')
}
let lastSave=0,lastCue=0
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)')
const touchFrame=()=>{frameDirty=true;lastInputAt=performance.now()}
window.addEventListener('resize',touchFrame)
modal.addEventListener('close',touchFrame)
reducedMotion.addEventListener('change',touchFrame)
view.canvas.parentElement!.addEventListener('pointerdown',touchFrame,{passive:true})
view.canvas.parentElement!.addEventListener('pointermove',touchFrame,{passive:true})
view.canvas.parentElement!.addEventListener('wheel',touchFrame,{passive:true})
document.addEventListener('visibilitychange',()=>{if(!document.hidden)touchFrame()})
view.engine.runRenderLoop(()=>{
  const now=performance.now(),dt=Math.min(.25,(now-last)/1000);last=now
  const audible=scoreOn&&enabled&&!document.hidden
  if(document.hidden){sounds?.shoreline(false,frozen(game));music?.update(false,false,upriver,season(game));return}
  if(!paused&&!modal.open){
    clock+=dt;part+=dt*speed
    if(part>=1){
      const n=Math.floor(part);part-=n
      progress(n,false)
      if(now-lastSave>5000){save();lastSave=now}
      if(enabled&&game.jobs.length&&now-lastCue>1150){
        if(view.paddling){sounds?.cue('paddle',view.canoe.position.x/12);lastCue=now}
        else {
          const working=game.jobs.filter(j=>j.age>=j.walk && j.age<j.walk+j.work)
          const j=working.find(j=>j.at===selected)||working[0]
          if(j){
            sounds?.cue(j.kind==='build'?'hammer':j.what==='Sawing'?'saw':j.what==='Logging'||j.what==='Cutting'||j.what==='Clearing'?'wood':
              j.what==='Cutting stone'?'chisel':
              j.at===2?'paddle':'soil',sites[j.at].x/12)
            lastCue=now
          }
        }
      }
    }
  }
  const ambientOn=enabled&&!document.hidden&&(view.gathering||!!view.delivery||!paused&&!modal.open)
  sounds?.shoreline(ambientOn,frozen(game))
  music?.update(audible&&(view.gathering||!paused&&!modal.open),audible&&view.gathering,upriver,season(game))
  if(!modal.open)stopDelivery()
  const news=view.gathering||now>=hideAt?'':message
  if(el('news').textContent!==news)el('news').textContent=news
  const active=!paused||view.gathering||!!view.delivery
  if(!active&&!frameDirty&&now-lastInputAt>=450){
    if(modal.open||reducedMotion.matches||now-lastFrameAt<125)return
  }
  frameDirty=false;lastFrameAt=now
  view.render(game,part,clock)
  if(view.delivery)followCarrier()
  else if(!view.gathering){
    const points=pins.map((pin,i)=>view.project(sites[i],pin.classList.contains('quiet')?.48:i===0?1.1:sites[i].terrain==='shore'?1.32:game.plots[i].building||sites[i].terrain==='trees'?upriver?1.03:1.72:.48))
    view.spaceIslandPins(points)
    positionPins(pins,points)
  }
})
}
