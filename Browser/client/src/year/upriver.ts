import {names,stoneTarget,projects,beds,built,busy,fishers,frozen,hall,homes,invitationReady,isWoodlot,nextPair,quarrySite,quaySite,sitesFor,woodcutters,type Game} from './game.ts'

export const title='The bell of Cap aux Pins'
export const landToClear=(g:Game)=>sitesFor(g).findIndex((s,i)=>isWoodlot(g,i)&&!busy(g,i)&&(!s.far||built(g,'bridge')))

export const needsQuarry=(g:Game)=>!built(g,'quarry')&&g.stock.stone!<stoneTarget(g)
function materials(g:Game,project:keyof typeof projects){
  const cost=projects[project]
  const amount=(value:number,target:number)=>value>=target?'✓':value+'/'+target
  return amount(g.stock.stone!,cost.stone)+' stone · '+amount(g.stock.planks,cost.planks)+' planks'
}

// The goal bar and its first shortcut always point at the same job.
export function nextStep(g:Game,land:number,covered?:boolean){
  const site=(label:string,at:number)=>({label,at})
  const underway=(j:Game['jobs'][number])=>site(names[j.id]+' · '+j.what.toLowerCase()+' · '+(2*j.walk+j.work-j.age)+'s',j.at)
  const mill=g.plots.findIndex(p=>p.building==='mill')
  const availableLand=land<0?landToClear(g):land
  const workshop=mill<0?availableLand:mill
  const houses=beds(g)
  if(g.celebrated)return site('Bell rung · Revisit the gathering',hall)
  if(g.hunger||g.cold)return site('Relief · '+[g.hunger?g.hunger+' food':'',g.cold?g.cold+' logs':''].filter(Boolean).join(' + '),g.hunger?2:1)
  if(invitationReady(g))return site('Invite '+nextPair(g),0)
  if(houses<Math.min(g.population+2,10)){
    const house=g.jobs.find(j=>j.plan==='house')
    if(house)return underway(house)
    const newMill=g.jobs.find(j=>j.plan==='mill')
    if(newMill)return underway(newMill)
    const clearing=g.jobs.find(j=>j.what==='Clearing')
    if(land<0&&clearing)return underway(clearing)
    if(mill<0&&g.stock.planks<4)return site(land<0?'Clear woodland for a sawmill':'Build a sawmill for warm homes',workshop)
    if(g.stock.planks<4)return site('Sawmill · '+g.stock.planks+'/4 planks for a house',mill)
    if(land<0)return site(frozen(g)?'Clear land after thaw':'Clear woodland for a house',availableLand)
    return site('House the next pair · '+houses+'/'+Math.min(g.population+2,10)+' beds',land)
  }
  if(g.population===4&&!frozen(g))return site('Welcome two · prepare a meal',0)
  if(!built(g,'bridge'))return busy(g,9)?underway(busy(g,9)!):site('Bridge to the slate bluff',9)
  if(needsQuarry(g))return site(busy(g,quarrySite)?'Opening the quarry':'Open the quarry · 8 planks',quarrySite)
  if(!built(g,'quay'))return site(busy(g,quaySite)?'Building the stone quay':'Quay · '+materials(g,'quay'),quaySite)
  if(g.population<8||g.population===8&&g.hall){
    if(!g.winters||frozen(g))return site('At thaw · invite '+nextPair(g),0)
    return site('Welcome two · prepare a meal',0)
  }
  if(g.hall<2){
    if(g.roofBooked)return site('Gathering the bell crew',hall)
    if(busy(g,hall))return site(busy(g,hall)!.what,hall)
    return site((g.hall?'Hang bell · ':'Tower base · ')+materials(g,g.hall?'roof':'frame'),hall)
  }
  if(homes(g)<4)return site('Invite island guests · '+homes(g)+'/4',g.shore[0].homes<2?fishers:woodcutters)
  return site(covered===undefined?'Bring supper to the tower':covered?'Ring the bell':'Bell supper · risk of shortage',hall)
}
