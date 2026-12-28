import {beds,built,plans,sites,supperReady,supperOrder,supperPreview,type Game,type Meal} from './game.ts'

export function openingHint(g:Game){
  if(g.time>=140)return
  const work=g.jobs.find(j=>j.plan)
  if(work?.plan)return 'Building · '+plans[work.plan].name
  if(!g.plots.some(p=>p.building)){
    if(!g.jobs.length&&!g.stock.logs)return 'Cut a grove and fish at the bend'
    return 'Grow wheat, build a pier or span the river'
  }
  if(built(g,'field')&&!built(g,'oven'))return 'Clay oven · 4 logs to start baking'
  if(built(g,'bridge')&&!g.plots.some((p,i)=>sites[i].far&&p.building))return 'Bridge open · try island wheat or cedar'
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

// Compute once per HUD update, including orders given at the same time.
// A legal supper can still cost the village a warm night.
export function supperAdvice(g:Game){
  if(!supperReady(g))return
  const menus:Meal[]=[supperOrder(g),'loaves']
  const choices=menus.map(action=>({action,left:supperPreview(g,action)}))
  return {choices,covered:choices.some(({left})=>left&&!left.shortage)}
}
