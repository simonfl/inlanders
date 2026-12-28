import {beds,built,busy,fishers,frozen,invitationReady,issue,names,plans,quantity,sites,sitesFor,waitForCrossing,woodcutters,supperReady,supperOrder,supperPreview,type Game,type Meal} from './game.ts'

export function openingHint(g:Game){
  if(g.time>=140)return
  const work=g.jobs.find(j=>j.plan)
  if(work?.plan)return 'Building · '+plans[work.plan].name
  if(!g.plots.some(p=>p.building)){
    if(!g.jobs.length&&!g.stock.logs)return 'Cut a grove and fish at the bend'
    return 'Grow wheat, build a pier or span the river'
  }
  if(built(g,'field')&&!built(g,'oven'))return 'Clay oven · 4 logs to start baking'
  if(built(g,'bridge')&&!g.plots.some((p,i)=>sitesFor(g)[i].far&&p.building))return 'Bridge open · try island wheat or cedar'
  if(built(g,'mill')&&beds(g)<6){
    if(g.stock.planks>=4||g.jobs.some(j=>j.gain.planks))return 'House · 4 planks for two beds'
    return 'Sawmill · turn 2 logs into 4 planks'
  }
  if(built(g,'oven')&&!built(g,'field')&&!g.stock.grain)return 'Plant wheat for the oven · 2 logs'
  if(built(g,'field')){
    if(g.plots.some(p=>p.ripe>g.time))return 'Wheat growing · keep food for the wait'
    if(g.stock.grain>=2)return 'Baking takes 1 log for every 2 grain'
  }
}

// At summer's start a relief worker and an ordinary fisher can be
// sharing the bend. Report paid work before suggesting another order.
export function summerRelief(g:Game){
  const resource=g.hunger?'food':'logs'
  const incoming=g.jobs.filter(j=>j.gain[resource]&&j.kind!=='rescue')
  const remaining=(j:Game['jobs'][number])=>2*j.walk+j.work-j.age
  if(incoming.length){
    const first=incoming.sort((a,b)=>remaining(a)-remaining(b))[0]
    const together=incoming.filter(j=>remaining(j)===remaining(first)&&j.at===first.at)
    const amount=together.reduce((sum,j)=>sum+j.gain[resource]!,0)
    const who=together.map(j=>names[j.id]).join(' and ')
    return who+' will bring '+quantity(amount,resource)+' in '+remaining(first)+'s.'
  }
  const relief=g.jobs.find(j=>j.kind==='rescue'&&j.gain[resource])
  if(g.hunger&&!issue(g,{at:2,action:'fish'}))
    return relief?'Fish the bend while neighbors gather relief.':'Fish the bend for food.'
  if(relief)return names[relief.id]+' will bring '+quantity(relief.gain[resource]!,resource)+' in '+remaining(relief)+'s.'
  return 'A free neighbor can gather relief.'
}

// Permanent invitations and this year's trade are separate. A boat still
// in transit counts only once it lands, but never ask for a duplicate trip.
export function hallNeeds(g:Game){
  if(g.hall!==2||g.celebrated)return
  if(g.hunger||g.cold)return 'Relief first · feed and warm the village'
  if(beds(g)<6)return 'Six beds needed for the veillée'
  if(g.population===4)return frozen(g)?'Invite Anne and Jacques at thaw':
    invitationReady(g)?'Invite Anne and Jacques · tap the goal':'Prepare a welcome for Anne and Jacques'
  const missing=[fishers,woodcutters].filter(i=>g.shore[i-fishers].homes<2)
  if(!missing.length)return
  const waiting=missing.filter(i=>!busy(g,i))
  if(!waiting.length){
    const left=missing.reduce((n,i)=>n+Math.max(0,2-g.shore[i-fishers].homes-(busy(g,i)?.load??0)),0)
    return left?'Supplies on the way · '+left+' more to invite':'Last supplies on the way · invitations pending'
  }
  const who=waiting.length===2?'island homes':sites[waiting[0]].name.toLowerCase()
  const wait=waitForCrossing(g,'share')
  if(wait)return 'Help the '+who+(wait==='ice'?' on the ice':' at thaw')
  return 'Hall ready · help the '+who
}

// Compute once per HUD update, including orders given at the same time.
// A legal supper can still cost the village a warm night.
export function supperAdvice(g:Game){
  if(!supperReady(g))return
  const menus:Meal[]=[supperOrder(g),'loaves']
  const choices=menus.map(action=>({action,left:supperPreview(g,action)}))
  return {choices,covered:choices.some(({left})=>left&&!left.shortage)}
}
