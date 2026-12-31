import { Engine } from '@babylonjs/core/Engines/engine'
import { Scene } from '@babylonjs/core/scene'
import { ArcRotateCamera } from '@babylonjs/core/Cameras/arcRotateCamera'
import { Camera } from '@babylonjs/core/Cameras/camera'
import { Vector3, Matrix } from '@babylonjs/core/Maths/math.vector'
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color'
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight'
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight'
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import {isQuarryTrip,isPierTrip,hall,islandHall,hallSite,hallVisible,isHall,crossing,type Goods,fishers,woodcutters,cedar,sites as lowerSites,upriverSites,busy,season,path,distance,frozen,beds,type Game,type Point} from './game.ts'

const islandPins=new Set([9,cedar,11,fishers,woodcutters,islandHall])
const river=(z:number)=>4.4+1.05*Math.sin(z*.56)
// The coast flares out from the southern point into the mainland.
const eastBank=(z:number)=>-5.6+Math.min(7.5,3.5*Math.sqrt(Math.max(0,z+10)))+
  Math.max(0,z+1)*.69+.18*Math.sin(z*1.61)+.29*Math.sin(z*.91)
const westBank=(z:number)=>-5.6-2.98*Math.sqrt(Math.max(0,z+10))+.32*Math.sin(z*1.21)
const rand=(i:number)=>Math.abs(Math.sin(i*478.13+16.7)*1943.88)%1
const leaf=['#82ab63','#739342','#d07936','#96b3af']
const grass=['#aabe78','#b3b866','#c9a45f','#ecf2f4']
const spruce=['#326753','#2b5e4e','#3e6551','#437073']
const shadowTone=['#7c6842','#7c6842','#78623d','#9bb0be']
const seasonSky=[
  Color4.FromHexString('#72a7acff'),
  Color4.FromHexString('#5b99abff'),
  Color4.FromHexString('#8a99a3ff'),
  Color4.FromHexString('#94b2c4ff'),
]
const gatheringSky=Color4.FromHexString('#2f4d5bff')
const clay='#ae4e33', timber='#734830', straw='#edc37a'
export class Bend {
  engine:Engine
  scene:Scene
  camera:ArcRotateCamera
  mats=new Map<string,StandardMaterial>()
  ground?:TransformNode
  plots:TransformNode[]=[]
  keys:string[]=[]
  actors:TransformNode[]=[]
  private lift?:{rig:TransformNode,bell:TransformNode,line:Mesh}
  private tackle:{root:TransformNode,rod:Mesh,line:Mesh}[]=[]
  smoke:Mesh[]=[]
  glints:Mesh[]=[]
  private crowns=new Map<TransformNode,TransformNode>()
  private lights:Mesh[]=[]
  private hearthFlame!:Mesh
  private sun:DirectionalLight
  private sky:HemisphericLight
  private readonly reducedMotion=matchMedia('(prefers-reduced-motion: reduce)')
  private get motion(){return !this.reducedMotion.matches}
  private builtAt=new Map<TransformNode,number>()
  private previousStages:string[]=[]
  private islandHomes=[0,0]
  colors=-1
  island?:TransformNode
  shoreKey=''
  canoe:TransformNode
  blade:TransformNode
  paddling=false
  selected=-1
  hover=-1
  onSelect:(site:number)=>void=()=>{}
  onBoat:()=>void=()=>{}
  marker:Mesh
  gathering=false
  partyStart=0
  delivery?:{goods:Goods,route:ReturnType<typeof crossing>,start:number,camera:Vector3,arrived:boolean}
  private bundles:TransformNode[]=[]
  private lanterns:TransformNode[]=[]
  guests:TransformNode[]=[]
  private state?:Game
  private dirty=true
  private overview?:{target:Vector3,zoom:number}
  zoom=1
  private get sites(){return this.upriver?upriverSites:lowerSites}
  constructor(public canvas:HTMLCanvasElement,readonly upriver=false){
    this.engine=new Engine(canvas,true,{stencil:true},true)
    this.engine.setHardwareScalingLevel(1/Math.min(window.devicePixelRatio||1,1.75))
    this.scene=new Scene(this.engine)
    this.scene.clearColor=Color4.FromHexString('#79a6a9ff')
    this.camera=new ArcRotateCamera('overlook',-Math.PI*.48,.76,48,new Vector3(-.7,0,upriver?4.2:0),this.scene)
    this.camera.mode=Camera.ORTHOGRAPHIC_CAMERA
    const sky=this.sky=new HemisphericLight('day',new Vector3(0,1,0),this.scene)
    sky.intensity=.74;sky.groundColor=Color3.FromHexString('#c8997a')
    const sun=this.sun=new DirectionalLight('sun',new Vector3(-.6,-1,.65),this.scene)
    sun.intensity=.64
    new ResizeObserver(()=>{this.dirty=true}).observe(canvas)
    const canoe=this.canoe=new TransformNode('Birchbark canoe',this.scene)
    this.ball(canoe,0,0,0,.88,.43,2.4,'#a5512e')
    this.ball(canoe,0,.095,0,.78,.35,2.17,'#f4ca83')
    this.ball(canoe,0,.16,0,.62,.26,1.95,'#774731')
    for(const q of [-1,1]){
      this.box(canoe,0,.19,q*.46,.7,.09,.18,straw)
      this.box(canoe,0,.13,q*1.06,.19,.22,.55,'#bd6f34').rotation.x=-q*.54
      this.box(canoe,q*.54,-.08,-.57,.052,.04,1.27,'#cbf6e9').rotation.y=-q*.24
    }
    this.blade=new TransformNode('paddle',this.scene)
    this.blade.parent=canoe
    this.blade.position.set(.39,.54,0)
    this.box(this.blade,0,0,0,.08,1.35,.07,timber)
    this.box(this.blade,0,-.57,0,.12,.52,.26,straw)
    this.blade.rotation.z=.45
    this.marker=MeshBuilder.CreateTorus('Site focus',{diameter:3.2,thickness:.115,tessellation:48},this.scene)
    const focus=new StandardMaterial('Amber',this.scene)
    focus.emissiveColor=Color3.FromHexString('#ffd361')
    this.marker.material=focus
    this.resize()
    this.inputs()
    for(let i=0;i<(upriver?10:6);i++)this.actors.push(this.person(i))
    for(let i=0;i<2;i++){
      const root=new TransformNode('Fishing tackle',this.scene)
      const rod=this.box(root,0,0,0,.062,.062,1.63,'#784827')
      const line=this.box(root,0,0,1.52,.022,1,.022,'#e2d7b1')
      this.ball(root,0,-.11,1.52,.17,.19,.17,'#ef6732')
      this.tackle.push({root,rod,line})
    }
    for(let i=0;i<4;i++){
      const guest=this.person(i+2)
      this.guests.push(guest)
      const lantern=new TransformNode('Guest lantern',this.scene)
      this.box(lantern,0,0,0,.2,.26,.2,'#ffc455')
      for(const q of [-1,1])this.box(lantern,0,.15*q,0,.24,.045,.24,timber)
      this.ball(lantern,0,0,0,.58,.56,.58,'#ffc455').visibility=.28
      lantern.parent=guest;lantern.position.set(.31,.69,.28)
      this.lanterns.push(lantern)
    }
    for(let i=0;i<2;i++){
      const load=new TransformNode(i?'Firewood':'Basket of fish',this.scene)
      if(i){
        for(const q of [-1,0,1]){
          const y=q?.01:.17
          this.cone(load,q*.12,y,0,.205,.87,'#874128',.205).rotation.x=Math.PI/2
          this.ball(load,q*.12,y,-.44,.2,.2,.03,straw)
        }
      }else{
        this.box(load,0,0,0,.64,.29,.49,straw)
        for(const q of [-1,0,1])this.ball(load,.04*q,.17,.145*q,.47,.17,.15,'#62b9c7')
        for(const q of [-1,1])this.box(load,.25*q,0,0,.04,.34,.53,timber)
      }
      this.merge(load);load.setEnabled(false);this.bundles.push(load)
    }
    const air=new TransformNode('River air',this.scene)
    // Hearth, three houses, oven, hall and four island households.
    for(let i=0;i<(upriver?12:10)*5;i++)this.smoke.push(this.ball(air,0,0,0,.29,.27,.24,'#fff5df'))
    for(let i=0;i<(upriver?30:20);i++)this.glints.push(this.box(air,0,0,0,.083,.025,.64,'#b4ebe6'))
    for(let i=0;i<3;i++){
      const halo=MeshBuilder.CreateSphere('Glow',{diameterX:1.35,diameterY:.72,diameterZ:1.35,segments:10},this.scene)
      this.lights.push(this.paint(halo,air,0,0,0,'#ffc455'))
    }
    this.hearthFlame=this.cone(air,0,0,0,.63,.82,'#ff8936',.04)
    this.hearthFlame.setEnabled(false)
  }
  resize(){
    const {clientWidth:width,clientHeight:height}=this.canvas
    if(!width||!height)return
    this.dirty=false
    this.engine.setSize(Math.max(1,Math.round(width/this.engine.getHardwareScalingLevel())),
      Math.max(1,Math.round(height/this.engine.getHardwareScalingLevel())))
    const a=width/height
    const w=this.delivery?Math.max(8.1,3.6*a):this.gathering?Math.max(3.6,(this.upriver?3.65:2.95)*a):Math.max(12.65,(this.upriver?9.65:6.45)*a)/this.zoom
    this.camera.orthoLeft=-w;this.camera.orthoRight=w
    this.camera.orthoTop=w/a;this.camera.orthoBottom=-w/a
    this.camera.getProjectionMatrix(true)
  }
  // Frame the trip from hearth to workplace, leaving the skyward edge
  // clear for the zoom controls. A manual camera gesture keeps the new view.
  watch(at:number){
    const site=this.sites[at],home=this.sites[0]
    const aspect=this.canvas.clientWidth/this.canvas.clientHeight
    const reach=Math.max(5,Math.abs(site.x-home.x)/2+2.6,(Math.abs(site.z-home.z)*.37+3.3)*aspect)
    this.overview={target:this.camera.target.clone(),zoom:this.zoom}
    if(this.upriver&&at===hall){
      this.camera.target.set(site.x,0,site.z-.6)
      this.zoom=2.65
      this.resize()
      return
    }
    // Allow for rods extending past the fishing bend on the right.
    this.camera.target.set((site.x+home.x)/2+(at===2?.82:0),0,(site.z+home.z)/2+.38)
    this.zoom=Math.max(1,12.65/reach)
    this.resize()
  }
  leaveWatch(){
    if(!this.overview)return
    this.camera.target.copyFrom(this.overview.target)
    this.zoom=this.overview.zoom
    this.overview=undefined
    this.resize()
  }
  scale(f:number){this.overview=undefined;this.zoom=Math.min(2.75,Math.max(.85,this.zoom*f));this.resize()}
  home(){this.overview=undefined;this.zoom=1;this.camera.target.set(-.7,0,this.upriver?4.2:0);this.resize()}
  // Pins and the object beneath them share one gesture. A projected vertical
  // segment catches a roof and its doorstep even when zoomed all the way in.
  hit(x:number,y:number){
    const g=this.state
    if(!g)return -1
    const scale=this.canvas.clientWidth/(2*this.camera.orthoRight!)
    let best=1,hit=-1
    this.sites.forEach((s,i)=>{
      if(!hallVisible(g,i))return
      const b=g.plots[i].building
      const h=isHall(i)?this.upriver?4.2:2.25:s.terrain==='trees'||s.terrain==='brush'&&!g.plots[i].cleared?2.35:b==='field'?.4:b||!i?1.65:s.terrain==='shore'?1.2:.3
      const low=this.project(s,0),top=this.project(s,h)
      const dx=(x-low.x)/Math.max(22,scale*(s.terrain==='shore'||isHall(i)||!i?1.8:1.47))
      const dy=(y-Math.min(low.y,Math.max(top.y,y)))/Math.max(19,scale*.84)
      const score=dx*dx+dy*dy
      if(score<best){best=score;hit=i}
    })
    if(!frozen(g)){
      const p=this.project(this.canoe.position,0)
      if(Math.hypot(p.x-x,p.y-y)<Math.max(13,scale*.75))return -2
    }
    return hit
  }
  inputs(){
    const c=this.canvas, surface=c.parentElement!, pts=new Map<number,Point>()
    let pinch=0,tap:number|null=null
    const locate=(e:PointerEvent)=>{
      const pin=(e.target as Element).closest<HTMLElement>('[data-site]')
      if(pin){
        const r=pin.getBoundingClientRect()
        const i=Number(pin.dataset.site)
        if((!this.upriver&&islandPins.has(i))||Math.hypot(e.clientX-r.left-22,e.clientY-r.top-22)<15)return i
      }
      const rect=c.getBoundingClientRect()
      return this.hit(e.clientX-rect.left,e.clientY-rect.top)
    }
    surface.onpointerdown=e=>{
      if((e.target as Element).closest('#zoom')||e.button!==0)return
      tap=pts.size?null:locate(e)
      surface.setPointerCapture(e.pointerId)
      pts.set(e.pointerId,{x:e.clientX,z:e.clientY})
    }
    surface.onpointerleave=()=>{this.hover=-1}
    surface.onpointermove=e=>{
      const prev=pts.get(e.pointerId)
      if(!prev){this.hover=e.pointerType==='mouse'?locate(e):-1;return}
      const cur={x:e.clientX,z:e.clientY}
      if(tap!==null&&distance(prev,cur)<9)return
      this.overview=undefined
      tap=null;this.hover=-1;pts.set(e.pointerId,cur)
      if(pts.size===2){
        const [a,b]=[...pts.values()],d=distance(a,b)
        if(pinch>0)this.scale(d/pinch)
        pinch=d
      }else{
        const factor=2*this.camera.orthoRight!/c.clientWidth,t=this.camera.target
        t.x=Math.min(9,Math.max(-11,t.x-(cur.x-prev.x)*factor))
        t.z=Math.min(this.upriver?15:6,Math.max(-6,t.z+(cur.z-prev.z)*factor/.72))
      }
    }
    surface.onpointerup=surface.onpointercancel=e=>{
      if(!pts.delete(e.pointerId))return
      const target=tap;tap=null;pinch=0
      if(e.type==='pointercancel'||target===null)return
      if(target===-2)this.onBoat()
      else this.onSelect(target)
    }
    surface.onwheel=e=>{e.preventDefault();this.scale(e.deltaY>0?.91:1.1)}
  }
  project(p:Point,height=.25){
    return Vector3.Project(new Vector3(p.x,height,p.z),Matrix.Identity(),this.scene.getTransformMatrix(),
      this.camera.viewport.toGlobal(this.canvas.clientWidth,this.canvas.clientHeight))
  }
  // Separate the six island hit targets without moving the actual plots or
  // changing walking time. Offset the group with the camera when panning.
  spaceIslandPins(points:Vector3[]){
    if(this.upriver)return
    const {clientWidth:w,clientHeight:h}=this.canvas
    const home=this.project({x:-.7,z:this.upriver?4.2:0},0)
    const dx=home.x-w/2,dy=home.y-h/2
    const gap=46
    const bridge=points[9],field=points[11],grove=points[cedar],hallPin=points[islandHall]
    const fish=points[fishers],wood=points[woodcutters]
    if(this.zoom<=1){
      wood.x=Math.min(wood.x,w-28+dx)
      hallPin.x=Math.min(hallPin.x,w-28+dx)
      field.x=Math.min(field.x,w-28+dx)
    }
    fish.x=Math.min(fish.x,wood.x-gap)
    bridge.x=Math.min(bridge.x,fish.x-gap)
    grove.x=Math.min(grove.x,hallPin.x-gap)
    // Leave the zoom controls accessible above the field on a phone.
    const top=dy+Math.min(73,h-2*gap-23)
    const pad=this.zoom<=1?Math.max(0,top+gap-Math.min(fish.y,wood.y)):0
    fish.y+=pad;wood.y+=pad
    field.y=Math.min(field.y,fish.y-gap,wood.y-gap)
    if(this.zoom<=1)field.y=Math.max(field.y,top)
    const lowerRow=Math.max(fish.y,wood.y,bridge.y)+gap
    grove.y=Math.max(grove.y,lowerRow)
    hallPin.y=Math.max(hallPin.y,lowerRow)
  }
  paint(m:Mesh,parent:TransformNode,x:number,y:number,z:number,c:string){
    let mat=this.mats.get(c)
    if(!mat){
      mat=new StandardMaterial(c,this.scene);mat.diffuseColor=Color3.FromHexString(c)
      mat.specularColor.set(0,0,0)
      if(c==='#ffc455'||c==='#ff8936')mat.emissiveColor.set(.63,.24,.02)
      this.mats.set(c,mat)
    }
    m.material=mat;m.parent=parent;m.position.set(x,y,z);m.isPickable=false
    return m
  }
  box(r:TransformNode,x:number,y:number,z:number,w:number,h:number,d:number,c:string){
    return this.paint(MeshBuilder.CreateBox('beam',{width:w,height:h,depth:d},this.scene),r,x,y,z,c)
  }
  cone(r:TransformNode,x:number,y:number,z:number,w:number,h:number,c:string,top=0){
    return this.paint(MeshBuilder.CreateCylinder('wood',{diameterBottom:w,diameterTop:top,height:h,tessellation:8},this.scene),r,x,y,z,c)
  }
  ball(r:TransformNode,x:number,y:number,z:number,w:number,h:number,d:number,c:string){
    return this.paint(MeshBuilder.CreateSphere('crown',{diameterX:w,diameterY:h,diameterZ:d,segments:2},this.scene),r,x,y,z,c)
  }
  merge(r:TransformNode){
    const canopy=this.crowns.get(r)
    if(canopy)this.merge(canopy)
    const children=r.getChildMeshes(!!canopy) as Mesh[]
    if(children.length<2)return
    const mesh=Mesh.MergeMeshes(children,true,true,undefined,false,true)
    if(mesh){mesh.parent=r;mesh.isPickable=false}
  }
  tree(r:TransformNode,x:number,z:number,s:number,n:number){
    const k=this.colors
    this.ball(r,x-.24*s,.025,z+.25*s,1.53*s,.04,1.25*s,k===3?'#b5c8d3':'#717e48')
    this.cone(r,x,.51*s,z,.22*s,1.08*s,timber,.12*s)
    // Batch crowns per stand. The trunks, shadows and hit targets stay fixed.
    let crown=this.crowns.get(r)
    if(!crown){
      crown=new TransformNode('Canopy',this.scene)
      crown.parent=r
      this.crowns.set(r,crown)
      const base=r
      base.onDisposeObservable.add(()=>this.crowns.delete(base))
    }
    r=crown
    if(n%3){
      this.cone(r,x,1.26*s,z,1.39*s,1.81*s,spruce[k])
      this.cone(r,x,1.86*s,z,1.07*s,1.62*s,k===3?'#dcebee':'#46775b')
    }else{
      this.ball(r,x,1.41*s,z,1.55*s,1.86*s,1.5*s,leaf[k])
      this.ball(r,x+.36*s,1.89*s,z-.08*s,1.17*s,1.22*s,1.13*s,['#a3c763','#9aad45','#eeaa39','#e1eff0'][k])
    }
  }
  // A sheltered inlet below the north bluff, with the two households on
  // their own low island. The same coast controls surf, rocks and trees.
  private cape(r:TransformNode,k:number){
    const strip=(start:number,end:number,steps:number,bounds:(z:number)=>number[])=>{
      const v=new VertexData(),pos:number[]=[],idx:number[]=[],cols:number[]=[]
      const row=[[-.65,-.18,'#58adb1'],[-.16,-.13,'#88c7bb'],[0,-.025,'#d9b67d'],[.31,0,k===3?'#e0eef0':'#f3d79f'],[.52,0,grass[k]]] as const
      for(let i=0;i<=steps;i++){
        const z=start+(end-start)*i/steps,[west,east]=bounds(z)
        for(let j=0;j<10;j++){
          const [off,y,c]=row[j<5?j:9-j]
          const inset=Math.min(off,(east-west)*.38)
          pos.push(j<5?west+inset:east-inset,y,z)
          const color=Color3.FromHexString(k===3&&y<-.03?'#badde5':c).scale(.965+.035*Math.cos(z*1.1))
          cols.push(color.r,color.g,color.b,1)
          if(i&&j){
            const t=i*10+j
            idx.push(t-11,t-10,t,t-11,t,t-1)
          }
        }
      }
      v.positions=pos;v.indices=idx;v.colors=cols;v.normals=pos.map((_,i)=>i%3===1?1:0)
      const m=new Mesh('Headland',this.scene);v.applyToMesh(m)
      const mat=new StandardMaterial('turf',this.scene);mat.specularColor.set(0,0,0);mat.diffuseColor.set(.92,.92,.92);mat.backFaceCulling=false
      m.material=mat;m.parent=r;m.isPickable=false;m.onDisposeObservable.add(()=>mat.dispose())
    }
    strip(-10,26,144,z=>[westBank(z),eastBank(z)])
    strip(-5.5,1.25,36,z=>{
      const w=3.67*Math.sqrt(Math.max(0,1-((z+2.125)/3.375)**2))
      return [8.65-w+.14*Math.sin(z*3),8.65+w+.14*Math.sin(z*3)]
    })
    const edge=new TransformNode('Cape pines',this.scene);edge.parent=r
    for(let i=0;i<144;i++){
      const z=rand(800+i)*31-9.5,side=i%2?1:-1
      const x=side===1?eastBank(z):westBank(z)
      const size=.16+rand(i)*.62
      if(!(z>-3&&z<-.9&&side===1))this.ball(edge,x+side*rand(80+i)*.47,-.025,z,size,size*.64,size*.8,i%3?'#8b8f88':'#646f71')
    }
    for(let i=0;i<300;i++){
      const x=rand(i)*35-19,z=rand(300+i)*32-9
      if(x<westBank(z)+.72||x>eastBank(z)-.77||this.sites.some(s=>distance(s,{x,z})<2))continue
      if(z>16||x<-11.75||x>8.6&&z>8)this.tree(edge,x,z,.73+rand(700+i)*.76,i)
      else if(z>-5)this.cone(edge,x,.11,z,.19,.23,k===3?'#cae1e8':'#839745')
    }
    // Broken slate shelves above the quarry.
    for(let i=0;i<17;i++){
      const x=5.1+rand(250+i)*5.7,z=14+rand(650+i)*2.8
      this.box(edge,x,.12,z,.9+rand(i),.95+rand(i+40)*1.73,1.4,k===3?'#bfd0db':i%2?'#83888c':'#6a747f').rotation.z=-.13
    }
    this.merge(edge)
  }
  terrain(k:number){
    const sites=this.sites
    this.ground?.dispose()
    this.colors=k;this.keys=[]
    const r=this.ground=new TransformNode('St Lawrence',this.scene)
    this.box(r,0,-.29,0,90,.26,90,k===3?'#9ac6d7':'#388d99')
    if(this.upriver){this.cape(r,k);return}
    // Separate, meandering banks with continuous shoreline strips.
    for(const side of [-1,1]){
      const v=new VertexData(),pos:number[]=[],idx:number[]=[],cols:number[]=[]
      for(let i=0;i<=100;i++){
        const z=i*.5-25,coast=river(z)+side*(1.46+.11*Math.sin(z*1.7))
        const vertices=[[0,-.22,'#a68b64'],[.23,-.02,k===3?'#d9e6e9':'#edd494'],[.56,0,grass[k]],[6,0,grass[k]],[25,0,grass[k]]] as const
        for(const [off,y,c] of vertices){
          pos.push(coast+off*side,y,z)
          const color=Color3.FromHexString(c).scale(.96+.04*Math.cos(i*.38))
          cols.push(color.r,color.g,color.b,1)
        }
        if(i)for(let j=0;j<4;j++){
          const t=(i-1)*5+j
          idx.push(t,t+1,t+5,t+1,t+6,t+5)
        }
      }
      v.positions=pos;v.indices=idx;v.colors=cols;v.normals=pos.map((_,i)=>i%3===1?1:0)
      const m=new Mesh('bank',this.scene);v.applyToMesh(m)
      const mat=new StandardMaterial('turf',this.scene);mat.specularColor.set(0,0,0);mat.diffuseColor.set(.92,.92,.92);mat.backFaceCulling=false
      m.material=mat;m.parent=r;m.isPickable=false;m.onDisposeObservable.add(()=>mat.dispose())
    }
    const edge=new TransformNode('edge',this.scene);edge.parent=r
    for(let i=0;i<184;i++){
      const x=rand(i)*36-18,z=rand(300+i)*24-12
      if([hall,islandHall].some(at=>distance(sites[at],{x,z})<5.5) || Math.abs(x-river(z))<2.1 || (x>-11.65 && x<10.4 && Math.abs(z)<6.75))continue
      this.tree(edge,x,z,.6+rand(700+i)*.86,i)
    }
    for(let i=0;i<76;i++){
      const z=rand(920+i)*24-12,x=river(z)
      this.box(edge,x+rand(i)*2.2-1.1,-.14,z,.06,.016,.27+rand(i)*.68,k===3?'#c3dfe6':'#7ac4c3').rotation.y=.4*Math.cos(z*.56)
      const b=x+(i%2?-1:1)*1.6
      if(Math.abs(z)>1)this.ball(edge,b,0,z,.25+rand(i)*.35,.28,.34,'#989485')
    }
    for(let i=0;i<75;i++){
      const x=rand(i*2)*14-11,z=rand(20+i)*13-6.5
      if(Math.abs(x-river(z))<2.1 || sites.some(t=>distance(t,{x,z})<1.6))continue
      this.cone(edge,x,.12,z,.18,.24,k===3?'#c8d8dc':'#7a873d')
      if(k!==3)this.ball(edge,x+.13,.14,z,.13,.12,.14,'#ffdc83')
    }
    this.merge(edge)
  }

  house(r:TransformNode,x:number,z:number,s:number,roof:string){
    const sh=MeshBuilder.CreateCylinder('sh',{diameter:1,height:.012,tessellation:16},this.scene)
    this.paint(sh,r,x-.1*s,.056,z+.12*s,shadowTone[Math.max(0,this.colors)]??shadowTone[0])
    sh.scaling.set(2.26*s,1,1.66*s)
    this.box(r,x,.52*s,z,2.12*s,1.04*s,1.48*s,'#efd6aa')
    this.box(r,x,.12*s,z,2.22*s,.21*s,1.58*s,'#97856f')
    for(const side of [-1,1]){
      this.box(r,x,1.31*s,z+side*.44*s,2.47*s,.13*s,1.24*s,this.colors===3?'#ecf1ed':roof).rotation.x=side*.75
      this.box(r,x+side*.67*s,.62*s,z-.76*s,.39*s,.43*s,.08*s,'#ffc455')
      this.box(r,x+side*.67*s,.62*s,z-.81*s,.04*s,.45*s,.05*s,timber)
      this.box(r,x+side*1.02*s,.62*s,z-.75*s,.11*s,1.1*s,.09*s,timber)
    }
    this.box(r,x,1.72*s,z,2.48*s,.1*s,.12*s,'#5b3a26')
    this.box(r,x,.06*s,z-.92*s,.68*s,.09*s,.3*s,'#9e998e')
    this.box(r,x+1.18*s,.24*s,z+.06*s,.25*s,.38*s,.7*s,'#855331')
    this.box(r,x,.44*s,z-.78*s,.48*s,.83*s,.1*s,'#4d6258')
    this.box(r,x+.68*s,1.57*s,z+.24*s,.34*s,1.14*s,.37*s,'#ac8463')
    this.box(r,x+.68*s,2.12*s,z+.24*s,.43*s,.13*s,.46*s,timber)
    for(let i=0;i<5;i++)this.box(r,x,(1.05+.13*i)*s,z,2.1*s,.14*s,(1.4-i*.27)*s,'#c29765')
  }
  private bronzeBell(r:TransformNode,y:number){
    this.cone(r,0,y,0,.92,.74,'#db983b',.43)
    this.cone(r,0,y-.35,0,1.05,.12,'#ffc455',.89)
    this.ball(r,0,y-.44,0,.24,.22,.24,timber)
  }
  // Keep the moving rig outside the merged tower. The paid crew's clock
  // determines its full pose, including after pause, reload or cancellation.
  private liftBell(g:Game,fraction:number){
    const job=g.hall===1?busy(g,hall):undefined
    if(!job){this.lift?.rig.setEnabled(false);return}
    if(!this.lift){
      const rig=new TransformNode('Bell tackle',this.scene)
      rig.position.set(this.sites[hall].x,0,this.sites[hall].z)
      const bell=new TransformNode('Bronze bell',this.scene)
      bell.parent=rig;this.bronzeBell(bell,0)
      const line=this.box(rig,0,0,0,.058,1,.058,straw)
      for(const q of [-1,1]){
        this.box(rig,q*.73,3.28,-.6,.14,.18,2.75,timber)
        this.box(rig,q*.73,1.65,-1.47,.14,3.3,.14,timber)
        this.cone(rig,q*.76,3.14,-1.53,.35,.14,straw,.35).rotation.z=Math.PI/2
        // Hauling lines run down each post and out through the two files.
        this.box(rig,q*.96,1.96,-1.59,.046,2.44,.046,straw)
        this.box(rig,q*.96,.75,-2.85,.046,.046,2.52,straw)
      }
      this.box(rig,0,3.29,-1.53,2.24,.18,.2,timber)
      this.lift={rig,bell,line}
    }
    const {rig,bell,line}=this.lift
    rig.setEnabled(true)
    const t=Math.max(0,Math.min(1,(job.age+fraction-job.walk)/job.work))
    const pull=Math.min(1,t/.8)
    const height=.62+1.94*(pull-(this.motion?Math.sin(pull*Math.PI*16)/52:0))
    const z=-1.53*Math.min(1,5*(1-t))
    bell.position.set(0,height,z)
    const top=3.27,hook=height+.32
    line.position.set(0,(top+hook)/2,z)
    line.scaling.y=top-hook
  }
  plot(g:Game,i:number){
    const sites=this.sites
    const p=g.plots[i],site=sites[i],j=busy(g,i),b=p.building
    const stage=j?.plan?Math.floor(j.age*3/(j.work+2*j.walk)):-1
    const ripe=p.ripe && p.ripe<=g.time
    if(!hallVisible(g,i)){
      if(this.keys[i]){this.plots[i].dispose();this.keys[i]=''}
      return
    }
    const hallStage=isHall(i)?[g.hall,!!j,g.meal,g.roofBooked].join(':'):''
    const key=[p.stock,p.cleared,stage,b,ripe,hallStage,i===0?beds(g)-g.population:0,i===0?g.cold:0].join('.')
    if(key===this.keys[i])return
    this.keys[i]=key;this.plots[i]?.dispose()
    const r=this.plots[i]=new TransformNode(site.name,this.scene)
    if(i && site.terrain!=='water' && b!=='bridge'){
      const length=distance(site,sites[0])
      if((b||stage>=0)&& !site.far)this.box(r,(sites[0].x-site.x)/2,.015,(sites[0].z-site.z)/2,.37,.02,length,this.colors===3?'#bdced6':'#ceb17b').rotation.y=Math.atan2(sites[0].x-site.x,sites[0].z-site.z)
      if(site.terrain==='land'||p.cleared)this.ball(r,0,.026,0,3.02,.06,2.66,b?'#ab945f':this.colors===3?'#d8e5eb':'#c1b476')
    }
    if(i===0){
      if(beds(g)<g.population)for(const side of (g.population-beds(g)<=2?[-1]:[-1,1])){
        const x=side*1.04
        this.box(r,x,.48,.57,1.14,.91,1,'#cda572')
        for(const q of [-1,1])this.box(r,x+q*.39,.66,.57,.075,1.55,1.66,'#f6e1b1').rotation.z=q*.55
        this.box(r,x,.5,-.04,.42,.95,.15,timber)
      }
      for(let u=0;u<9;u++)this.ball(r,.45*Math.cos(u*.7),.11,-.52+.45*Math.sin(u*.7),.31,.27,.3,'#8c8072')
      this.box(r,0,.12,-.52,.52,.1,.12,timber).rotation.y=.55
      this.box(r,0,.14,-.52,.52,.1,.12,'#5e3b26').rotation.y=-.65
      if(beds(g)>=g.population)this.box(r,0,.36,.68,1.85,.19,.9,'#9c643b')
    }else if(isHall(i)){
      this.ball(r,0,.03,0,3.4,.08,2.52,this.colors===3?'#c4d7e1':'#c49d64')
      if(i===islandHall){
        for(const q of [-1,1]){
          for(let b=-2;b<=2;b++)this.box(r,b*.56,.16,q*.77,.54,.32,.35,b%2?'#80746c':'#aca095')
          for(let b=-1;b<=1;b++)this.box(r,q*1.24,.15,b*.4,.38,.3,.37,'#9b9286')
        }
      }
      if(g.upriver){
        // Courses of dressed slate, then an open timber belfry and a copper cap.
        const rows=g.hall?6:j?2:1
        for(let n=0;n<rows;n++){
          const size=2.22-n*.105
          this.box(r,0,.16+n*.32,0,size,.316,size*.77,n%2?'#928e84':'#bbb39c')
          this.box(r,n%2?.33:-.33,.16+n*.32,-size*.39,.038,.30,.04,'#706765')
        }
        if(g.hall){
          this.box(r,0,.61,-.83,.61,1.24,.13,'#513932')
          this.box(r,0,1.95,0,2.08,.18,1.77,timber)
          for(const x of [-.72,.72])for(const z of [-.56,.56])this.box(r,x,2.58,z,.15,1.32,.15,timber)
        }
        if(g.hall===2){
          this.bronzeBell(r,2.56)
          this.box(r,0,3.18,0,2.11,.15,1.88,'#354e50')
          this.cone(r,0,3.86,0,2.48,1.36,'#34726d',.13)
          this.ball(r,0,4.55,0,.24,.26,.24,'#ffc455')
        }
      }else if(g.hall===2){
        this.house(r,0,.18,1.18,i===islandHall?'#8f3d2b':'#315861')
        this.cone(r,0,2.11,.18,.62,.69,straw,.62)
        this.cone(r,0,2.7,.18,.96,.73,i===islandHall?'#76392d':'#2a5254')
        for(const q of [-1,1])this.box(r,q*.46,.72,-.82,.16,1.43,.18,timber)
      }else{
        for(const q of [-1,1])for(const side of [-1,1])
          this.box(r,q*1.2,g.hall?.73:.24,side*.73,.15,g.hall?1.46:.48,.18,timber)
        if(g.hall)for(const z of [-.73,.73])this.box(r,0,1.46,z,2.75,.19,.2,straw)
        if(j||g.roofBooked)for(let n=0;n<5;n++)this.box(r,0,.17+n*.12,0,2.4,.11,.31,straw)
      }
      if(g.celebrated){
        for(const q of [-1,1]){
          this.box(r,q*1.53,1,-.91,.09,2,.1,timber)
          this.ball(r,q*1.53,2,-.91,.48,.64,.48,'#ffc455')
        }
        for(let n=-4;n<=4;n++)this.cone(r,n*.32,1.77+n*n*.019,-.93,.035,.31,n%2?clay:'#ffc455',.29)
        this.box(r,0,.52,-1.85,3.35,.15,.79,straw)
        this.box(r,0,.61,-1.85,3.38,.035,.34,clay)
        for(const q of [-1,1]){
          this.box(r,q*1.35,.26,-1.85,.2,.52,.73,timber)
          this.cone(r,q*1.53,.83,-1.85,.14,.4,'#fff3bf',.14)
          this.ball(r,q*1.53,1.09,-1.85,.11,.18,.11,'#ff8936')
        }
        for(let n=0;n<6;n++){
          const x=-1.14+n*.46
          this.ball(r,x,.65,-1.85,.42,.06,.43,'#f2d099')
          if(g.meal==='loaves'){
            this.ball(r,x,.75,-1.85,.38,.22,.28,'#d8842e')
            for(const k of [-1,1])this.box(r,x+k*.06,.852,-1.85,.03,.02,.13,'#ffe292').rotation.y=-.4
          }else if(n%2||g.meal==='shared'){
            this.ball(r,x,.724,-1.85,.31,.12,.16,'#77b2ac')
            if(g.meal==='shared'){
              this.ball(r,x+.09,.78,-1.85,.045,.035,.045,'#293439')
              this.ball(r,x-.06,.74,-1.72,.15,.08,.1,'#ffb044')
            }
            this.box(r,x-.15,.72,-1.85,.09,.06,.16,'#3e7783').rotation.y=.55
          }else for(const q of [-1,1])this.ball(r,x+.08*q,.75,-1.85,.18,.19,.19,q<0?'#d35b2f':'#f7af35')
        }
      }
    }else if(stage>=0){
      for(const x of [-1,1])for(const z of [-.74,.74])this.box(r,x,.24+stage*.2,z,.13,.48+stage*.4,.13,timber)
      for(let v=0;v<=stage;v++)this.box(r,0,.13+.17*v,0,2,.16,.23,straw)
    }else if(b==='bridge'){
      for(let n=-8;n<=8;n++)this.box(r,n*.25,.14,0,.24,.17,1.18,n%2?'#97653b':'#b77f52')
      for(const z of [-.55,.55]){
        this.box(r,0,.64,z,4.3,.09,.09,timber)
        for(const x of [-2,-1,0,1,2])this.box(r,x,.25,z,.11,1,.12,timber)
      }
    }else if(b==='house')this.house(r,0,0,1,clay)
    else if(b==='field'){
      this.box(r,0,.09,0,2.84,.13,2.28,'#876040')
      for(let n=0;n<8;n++){
        const h=p.ripe && !frozen(g)?ripe?.62:.3:.09
        this.box(r,-1.17+n*.33,h/2+.15,0,.22,h,2.08,frozen(g)?'#dee7e6':ripe?'#efb237':'#849434')
      }
    }else if(b==='oven'){
      this.ball(r,0,.47,0,2.05,1.86,1.88,'#c46b43')
      this.box(r,0,.46,-.89,.71,.58,.18,timber)
      this.box(r,0,.39,-1,.49,.31,.1,'#ff8936')
      this.box(r,.36,1.24,.13,.34,1.26,.36,'#94513a')
    }else if(b==='mill'||b==='yard'){
      for(const x of [-1,1])for(const z of [-.63,.63])this.box(r,x,.69,z,.13,1.38,.13,timber)
      this.box(r,0,1.44,0,2.48,.18,1.81,b==='mill'?clay:'#3d6864').rotation.x=-.14
      for(let n=0;n<5;n++)this.cone(r,-.36,.2+Math.floor(n/3)*.29,n%3*.29-.52,.32,1.34,'#996239',.32).rotation.z=Math.PI/2
      if(b==='mill')this.cone(r,.57,.68,-.58,.92,.12,'#bec4be',.92).rotation.x=Math.PI/2
      if(b==='yard')this.tree(r,-1.05,.92,.92,2)
    }else if(site.terrain==='rock'){
      for(let n=0;n<7;n++)this.box(r,Math.sin(n*1.4),.26+n*.061,Math.cos(n*1.4)*.7,.87,.68+n*.15,.74,n%2?'#747985':'#afb2ae').rotation.z=.18*Math.sin(n)
      if(b==='quarry'){
        this.box(r,-.58,1.23,-.5,.21,2.46,.21,timber)
        this.box(r,.16,2.22,-.5,2.19,.17,.19,straw).rotation.z=.16
        this.box(r,1,1.87,-.5,.04,1,.05,timber)
        this.box(r,1,1.41,-.5,.63,.43,.54,'#cfc9c3')
      }
    }else if(site.terrain==='quay'){
      for(const z of [-1.24,1.24]){
        this.box(r,0,.48,z,.15,1.48,.15,timber)
        this.box(r,0,1.15,z,.23,.15,.23,straw)
      }
      if(b==='quay'){
        for(let n=-2;n<=2;n++)this.box(r,0,.06,n*.48,2.53,.48,.45,n%2?'#867c72':'#aca197')
        this.house(r,-.72,.29,.65,'#315861')
        this.ball(r,1.57,-.02,0,.59,.37,2.67,clay)
        this.ball(r,1.57,.09,0,.45,.3,2.33,straw)
      }
    }else if(site.terrain==='brush'&&!p.cleared){
      for(let n=0;n<4;n++)this.tree(r,Math.sin(n*1.68),Math.cos(n*1.68)*.81,.68+.13*n,n+i)
    }else if(site.terrain==='trees'){
      for(let n=0;n<5;n++){
        const x=Math.sin(n*1.35),z=Math.cos(n*1.35)*.91
        if(n<Math.ceil(p.stock/(site.far?3:1.3)))this.tree(r,x,z,.77+n*.074,n+i)
        else this.cone(r,x,.17,z,.36,.34,timber,.34)
      }
    }else if(site.terrain==='fish'){
      if(frozen(g))this.ball(r,.98,-.12,0,1.05,.14,1.05,'#2b5d6d')
      else for(const n of [-1,0,1])this.ball(r,1+n*.35,-.1,n*.53,.21,.15,.43,'#b2e2d3')
      if(b==='dock'){
        this.box(r,0,.23,0,2.4,.27,1.38,timber)
        this.house(r,-.65,.22,.63,'#295958')
      }
    }
    this.merge(r);r.position.set(site.x,0,site.z)
    const completed=isHall(i)?String(g.hall):b||''
    if(completed&&this.previousStages[i]!==undefined&&completed!==this.previousStages[i])this.pop(r)
    this.previousStages[i]=completed
  }
  private pop(node:TransformNode){
    if(this.motion)this.builtAt.set(node,performance.now())
  }
  private atmosphere(g:Game,seconds:number){
    const sites=this.sites
    const now=performance.now()
    for(const [node,started] of this.builtAt){
      const t=this.motion?Math.min(1,(now-started)/330):1
      if(node.isDisposed()||t===1)this.builtAt.delete(node)
      if(node.isDisposed())continue
      // Keep the foundation in place while the frame rises and settles.
      const lift=t<.55?.84+.22*Math.sin(t/.55*Math.PI/2):1+.03*(1+Math.cos((t-.55)/.45*Math.PI))
      node.scaling.y=lift
      node.position.y=(lift-1)*.55
    }
    const k=season(g)
    const evening=this.gathering||k===3
    const flicker=this.motion?.06*Math.sin(seconds*5.2)+.024*Math.sin(seconds*13.4):0
    this.scene.clearColor=this.gathering?gatheringSky:seasonSky[k]
    if(this.gathering){
      this.sun.direction.set(-.7,-.72,.65);this.sun.diffuse.set(.92,.85,.78);this.sun.intensity=.26
      this.sky.intensity=.56;this.sky.diffuse.set(.74,.83,.96);this.sky.groundColor.set(.42,.36,.34)
    }else if(k===0){
      this.sun.direction.set(-.55,-1,.62);this.sun.diffuse.set(1,.99,.95);this.sun.intensity=.66
      this.sky.intensity=.75;this.sky.diffuse.set(.98,1,1);this.sky.groundColor.set(.72,.62,.48)
    }else if(k===1){
      this.sun.direction.set(-.44,-1.1,.56);this.sun.diffuse.set(1,.96,.87);this.sun.intensity=.71
      this.sky.intensity=.77;this.sky.diffuse.set(1,.99,.96);this.sky.groundColor.set(.79,.61,.44)
    }else if(k===2){
      this.sun.direction.set(-.82,-.74,.56);this.sun.diffuse.set(1,.83,.58);this.sun.intensity=.67
      this.sky.intensity=.72;this.sky.diffuse.set(1,.93,.84);this.sky.groundColor.set(.74,.49,.31)
    }else{
      this.sun.direction.set(-.62,-.85,.72);this.sun.diffuse.set(.84,.91,1);this.sun.intensity=.47
      this.sky.intensity=.74;this.sky.diffuse.set(.78,.88,1);this.sky.groundColor.set(.62,.69,.76)
    }
    this.mats.get('#ffc455')?.emissiveColor.set((this.gathering?1.02:evening?.94:.66)+flicker,.34+flicker,.04)
    this.hearthFlame.setEnabled(!g.cold)
    if(!g.cold){
      const sway=this.motion?Math.sin(seconds*7.8)*.05:0
      const stretch=this.motion?1+.14*Math.sin(seconds*11.3)+.07*Math.cos(seconds*17.1):1
      this.hearthFlame.position.set(sites[0].x+sway,.36*stretch,sites[0].z-.52)
      this.hearthFlame.scaling.set(.95+.07*Math.cos(seconds*9),stretch,.95-.06*Math.sin(seconds*8.5))
      this.hearthFlame.rotation.z=sway*2.1
    }
    this.lights.forEach((m,i)=>{
      m.setEnabled(i===0?!g.cold:this.gathering)
      m.visibility=(this.gathering?.25:.18)+flicker*.7
      if(i===0)m.position.set(sites[0].x,.38,sites[0].z-.52)
      else m.position.set(sites[hallSite(g)].x+(i===1?-1:1)*1.53,2,sites[hallSite(g)].z-.91)
    })
    for(const [stand,crown] of this.crowns){
      const phase=seconds*1.48-stand.position.x*.23+stand.position.z*.11
      const drift=seconds?(.7*Math.sin(phase)+.3*Math.sin(phase*1.83))*(frozen(g)?.48:1):0
      // Wide scenic stands translate together to avoid rotating around the map origin.
      const edge=stand.parent===this.ground
      crown.position.x=(edge?.088:.046)*drift
      crown.rotation.z=edge?0:-.033*drift
    }
    this.glints.forEach((m,i)=>{
      m.setEnabled(!frozen(g))
      if(frozen(g))return
      const t=(seconds*(.19+rand(i)*.11)+rand(i+236)*11)%1
      const z=(i-8)*(this.upriver?.98:1.24)-2.45*t
      let x=river(z)+(rand(i+31)-.5)*1.83
      let angle=.53*Math.cos(z*.56)
      if(this.upriver){
        const west=i%4===0
        x=(west?westBank(z):eastBank(z))+(west?-1:1)*(.66+rand(i+31)*(z<2?1.6:4))
        angle=Math.atan((west?westBank(z+.2)-westBank(z-.2):eastBank(z+.2)-eastBank(z-.2))/.4)
      }
      m.position.set(x,-.095,z)
      m.scaling.z=.35+1.52*Math.sin(t*Math.PI)
      m.rotation.y=angle
      m.visibility=.76*Math.sin(t*Math.PI)
    })
    let emitters=0
    const plume=(x:number,h:number,z:number)=>{
      const seed=emitters++
      for(let i=0;i<5;i++){
        const m=this.smoke[seed*5+i],p=(seconds*.26+i/5+rand(seed))%1
        m.setEnabled(true)
        m.position.set(x+p*p*.92+Math.sin(p*6+seconds+seed)*p*.21,h+p*2.12,z+p*.17)
        m.visibility=.52*(1-p);m.scaling.setAll(.62+p*1.1)
      }
    }
    if(!g.cold){
      plume(sites[0].x,.73,sites[0].z-.52)
      g.plots.forEach((p,i)=>{
        const {x,z}=sites[i]
        if(p.building==='house')plume(x+.68,2.19,z+.24)
        if(p.building==='oven'&&busy(g,i)?.what==='Baking')plume(x+.36,1.94,z+.13)
      })
      if(g.hall===2)plume(sites[hallSite(g)].x+.8,2.6,sites[hallSite(g)].z+.46)
    }
    // Each household lights its own hearth when the tent becomes a cottage.
    g.shore.forEach((shore,k)=>{
      const {x,z}=sites[fishers+k]
      for(let n=0;n<shore.homes;n++)plume(x+(n-.5)*1.45+.38,1.23,z-n*.42+.13)
    })
    for(let i=emitters*5;i<this.smoke.length;i++)this.smoke[i].setEnabled(false)
  }
  person(i:number){
    const root=new TransformNode('neighbor',this.scene)
    const coat=['#bb4831','#355477','#a04e29','#415744','#653f69','#c19337','#396462','#92394a','#33475e','#ae6825'][i]
    this.cone(root,0,.52,0,.44,.48,coat,.34)
    this.ball(root,0,.91,0,.34,.39,.34,'#dcaa7a')
    this.cone(root,0,1.11,0,.43,.21,i%2?'#733a2c':'#fff2d7',.24)
    for(const q of [-1,1]){
      this.box(root,.1*q,.17,0,.145,.34,.16,'#432f2c')
      this.box(root,.23*q,.58,0,.125,.41,.13,coat)
    }
    this.box(root,0,.51,.31,.55,.24,.23,'#d39249')
    return root
  }
  // The simulation has already settled the exchange. The people and canoe
  // here belong to the recap, never to the working crew or their job queue.
  showDelivery(g:Game,goods:Goods){
    this.delivery={goods,route:crossing(g),start:performance.now(),camera:this.camera.target.clone(),arrived:false}
    this.camera.target.set(3.8,0,this.upriver?-1:-.7)
    this.resize()
  }
  endDelivery(){
    if(!this.delivery)return
    this.camera.target.copyFrom(this.delivery.camera)
    this.delivery=undefined
    this.resize()
  }
  private showCarriers(now:number){
    const trip=this.delivery!
    const t=this.motion&&!trip.arrived?Math.min(1,(now-trip.start)/4400):1
    trip.arrived=t>=1
    const afloat=trip.route==='canoe'&&t>=.31&&t<=.66
    const z=trip.route==='bridge'?0:-1.8
    if(trip.route==='canoe'){
      const x=5.45-3.35*Math.min(1,Math.max(0,(t-.31)/.35))
      this.canoe.position.set(x,-.04+(afloat?.035*Math.sin(now*.005):0),z)
      this.canoe.rotation.y=-Math.PI/2
      this.paddling=afloat
      this.blade.rotation.x=.9*Math.sin(now*.009)
    }
    const both=!!(trip.goods.food&&trip.goods.logs)
    for(let i=0;i<2;i++){
      const person=this.guests[i],load=this.bundles[i]
      const active=!!(i?trip.goods.logs:trip.goods.food)
      person.setEnabled(active);load.setEnabled(active)
      if(!active)continue
      const offset=both?(i?.43:-.43):0
      const start=this.sites[fishers+i]
      const edge=trip.route==='bridge'?6.25:5.45
      const end=trip.route==='bridge'?2.52:2.1
      const points=[
        {x:start.x,z:start.z-1.25},{x:edge+offset,z},
        {x:end+offset,z},{x:-1+offset*1.34,z:this.sites[0].z-.88+offset}
      ]
      const k=t<.31?0:t<.66?1:2
      const p=points[k],q=points[k+1]
      const u=k===0?t/.31:k===1?(t-.31)/.35:(t-.66)/.34
      const x=p.x+(q.x-p.x)*u
      const step=afloat||trip.arrived?0:Math.sin(t*57+i)
      const elevation=trip.route==='bridge'&&k===1?.23:afloat?.11:.04
      person.position.set(x,elevation+.052*Math.abs(step),p.z+(q.z-p.z)*u)
      person.rotation.y=trip.arrived?Math.PI:Math.atan2(q.x-p.x,q.z-p.z)
      const parts=person.getChildMeshes()
      parts[3].rotation.x=step*.62;parts[5].rotation.x=-step*.62
      parts[4].rotation.x=parts[6].rotation.x=trip.arrived?0:-1.05
      parts[7].setEnabled(false)
      load.position.copyFrom(person.position)
      load.position.y+=trip.arrived?.18:.64
      load.position.x+=Math.sin(person.rotation.y)*.46
      load.position.z+=Math.cos(person.rotation.y)*.46
    }
  }
  render(g:Game,fraction:number,clock:number){
    this.state=g
    const sites=this.sites
    const focus=this.gathering||this.delivery?-1:this.hover>=0?this.hover:this.selected
    this.marker.setEnabled(focus>=0)
    if(focus>=0){
      const t=sites[focus]
      const pulse=focus===this.selected&&this.motion?.032*Math.sin(performance.now()/1000*3.4):0
      this.marker.position.set(t.x,.16,t.z)
      this.marker.scaling.setAll((focus===this.selected?1.04:.94)+pulse)
    }
    if(season(g)!==this.colors)this.terrain(season(g))
    if(this.dirty)this.resize()
    const key=[this.colors,...g.shore.flatMap(s=>[s.homes,s.served])].join('.')
    if(this.shoreKey!==key){
      const initial=!this.island
      this.shoreKey=key
      this.island?.dispose()
      const shore=this.island=new TransformNode('Island households',this.scene)
      g.shore.forEach((s,k)=>{
        const site=sites[fishers+k]
        for(let n=0;n<2;n++){
          const x=site.x+(n-.5)*1.45,z=site.z-n*.42
          if(n<s.homes){
            const cottage=new TransformNode('Island cottage',this.scene)
            this.house(cottage,0,0,.56,k?clay:'#33676b')
            this.merge(cottage)
            cottage.position.set(x,0,z);cottage.parent=shore
            if(!initial&&n>=this.islandHomes[k])this.pop(cottage)
          }else {
            for(const q of [-1,1])this.box(shore,x+.29*q,.43,z,.09,1.12,1.13,'#ecd3a0').rotation.z=q*.58
            this.box(shore,x,.32,z-.4,.33,.65,.19,timber)
          }
          this.box(shore,x,.37,z-.77,.085,.78,.09,timber)
          this.box(shore,x,.82,z-.77,.29,.39,.29,n<s.served?'#ffc455':'#554437')
          if(n<s.served)this.ball(shore,x,.04,z-.77,.8,.06,.76,'#ffc455')
        }
        this.islandHomes[k]=s.homes
      })
      // Leave each cottage independent so only the restored one springs up.
      const posts=shore.getChildMeshes(true) as Mesh[]
      if(posts.length>1){
        const merged=Mesh.MergeMeshes(posts,true,true,undefined,false,true)
        if(merged)merged.parent=shore
      }
    }
    const boat=this.canoe
    boat.setEnabled(!frozen(g))
    const ambient=this.motion?performance.now()/1000:0
    boat.position.set(2.15,-.04+.03*Math.sin(ambient*2.3),-1.8)
    boat.rotation.z=.034*Math.sin(ambient*2)
    boat.rotation.y=.45
    this.paddling=false
    sites.forEach((_,i)=>this.plot(g,i))
    // Cut away the foreground grove for the island table's left aisle.
    const host=hallSite(g)
    this.plots[cedar].setEnabled(!(this.gathering&&host===islandHall))
    const table=sites[host]
    const now=performance.now(),partyTime=this.motion?now/1000:0
    // Turning motion back on must not pull seated guests back out to the path.
    if(this.gathering&&!this.motion)this.partyStart=-5000
    const elapsed=(now-this.partyStart)/1000
    this.bundles.forEach(load=>load.setEnabled(false))
    this.guests.forEach((r,i)=>{
      r.setEnabled(this.gathering)
      this.lanterns[i].setEnabled(false)
      if(!this.gathering)return
      // Walk around the table in pairs, with the inner guests leading.
      const side=i<2?-1:1,inner=i===1||i===2
      const t=Math.min(1,Math.max(0,(elapsed-(inner?0:.92))/(inner?3:2.55)))
      const turn=Math.min(1,t/.48),bench=Math.max(0,(t-.48)/.52)
      const step=t===1?0:Math.sin(t*24)
      const x=side*(2.08+(.2+.25*(inner?0:1))*(1-turn))
      r.position.set(table.x+x+((i-1.5)*.71-x)*bench,.04+.05*Math.abs(step),table.z-1.18-(1-turn)*(inner?1.6:2.34))
      r.rotation.y=t===1?Math.PI:turn<1?-.18*side:-side*Math.PI/2
      const parts=r.getChildMeshes()
      this.lanterns[i].setEnabled(t<1)
      parts[7].setEnabled(false)
      parts[3].rotation.x=step*.61;parts[5].rotation.x=-step*.61
      parts[6].rotation.x=t<1?-1:0
      parts[4].rotation.x=t<1?-.52*step:-.75+.6*Math.sin(2*partyTime+i*2)
    })
    if(g.upriver)this.liftBell(g,fraction)
    const stoneCrew=g.jobs.filter(isQuarryTrip)
    const fishing=g.jobs.filter(isPierTrip)
    for(const gear of this.tackle)gear.root.setEnabled(false)
    this.actors.forEach((r,i)=>{
      r.setEnabled(i<g.population)
      const j=g.jobs.find(t=>t.id===i)
      const origin={x:sites[0].x+(i%3-1)*.65,z:sites[0].z-(1.5+Math.floor(i/3)*.57)}
      let x=origin.x,z=origin.z,step=0,chop=0,deck=0,loaded=false,pulling=false
      if(this.gathering){
        const t=Math.min(1,elapsed/(1.3+.14*i))
        x=table.x+(i-(g.population-1)/2)*(.56+.12*(1-t));z=table.z-2.52-1.26*(1-t)
        step=t<1?Math.sin(t*13):0
        r.rotation.y=.14*Math.sin(partyTime+i)
        chop=t<1?0:-.85+.55*Math.sin(2*partyTime+i*1.6)
      }else if(j){
        const age=j.age+fraction,back=age>=j.walk+j.work
        const pct=back?1-(age-j.walk-j.work)/j.walk:Math.min(1,age/j.walk)
        const route=path(j.at,j.route,sites)
        route[0]=origin
        let d=route.slice(1).reduce((s,p,k)=>s+distance(p,route[k]),0)*pct
        const working=pct===1
        if(this.motion){
          if(working)chop=Math.sin(age*6)
          else step=Math.sin(d*6)
        }
        for(let n=1;n<route.length;n++){
          const a=route[n-1],b=route[n],l=distance(a,b)
          if(d<=l+.001){
            const t=d/Math.max(.01,l)
            x=a.x+t*(b.x-a.x);z=a.z+t*(b.z-a.z)
            r.rotation.y=Math.atan2(b.x-a.x,b.z-a.z)+(back?Math.PI:0);break
          }
          d-=l
        }
        if(j.kind==='rescue'&&j.at===2){
          // Gather emergency food on the near bank, clear of the pier.
          x-=1.44*pct;z-=1.2*pct
        }
        if(isPierTrip(j)){
          // Work on the open side of the pier, clear of the little shed.
          const side=fishing.indexOf(j)
          x+=pct*(.19+side*.74);z+=pct*(side?.24:-.34)
          deck=.32*Math.max(0,(pct-.82)/.18)
          if(working){
            r.rotation.y=Math.PI/2+(side?-.38:.38)
            const lift=this.motion?Math.sin(2*age+side*Math.PI):0
            chop=-1.14-.14*lift
            const {root,rod,line}=this.tackle[side]
            root.setEnabled(true)
            root.position.set(x+.19,0,z-.16)
            root.rotation.y=r.rotation.y
            const rise=.5+.18*lift
            rod.position.set(0,.95+rise/2,.76)
            rod.rotation.x=-Math.atan2(rise,1.52)
            line.scaling.y=1.06+rise
            line.position.y=line.scaling.y/2-.11
          }
        }
        if(isQuarryTrip(j)){
          const q=stoneCrew.indexOf(j)?1:-1
          const stride=Math.min(1,pct*5)
          z+=stride*q*.3-Math.max(0,pct-.72)*5
          x+=pct*q*.52
          if(working)r.rotation.y=0
        }
        if(isHall(j.at)){
          const crew=g.jobs.filter(other=>other.at===j.at)
          const file=crew.indexOf(j)-(crew.length-1)/2
          if(g.upriver&&g.hall===1){
            const index=crew.indexOf(j),q=index%2?1:-1
            x+=q*pct*1.18
            z-=pct*(1.86+Math.floor(index/2)*.68)
            if(working){
              pulling=true;r.rotation.y=0
              const tug=this.motion?Math.sin((age-j.walk)*Math.PI*16/(j.work*.8)):0
              z-=.085*tug;chop=-1.55+.38*tug
            }
          }else{
            x+=file*pct*.81;z-=pct*1.2
            if(working&&g.upriver)r.rotation.y=0
          }
        }
        if(j.route==='canoe'){
          const afloat=x>=route[1].x && x<=route[2].x
          boat.position.set(Math.min(route[2].x,Math.max(route[1].x,x)),-.04+(this.motion?.035*Math.sin(clock*4):0),route[1].z)
          boat.rotation.y=(back?-1:1)*Math.PI/2
          this.paddling=afloat
          if(afloat){
            step=0
            chop=this.motion?Math.sin(age*4.2):0
            this.blade.rotation.x=chop*.89
          }
        }
        loaded=isHall(j.at)?age<j.walk:j.load?!back:back&&!j.plan
      }else r.rotation.y=Math.atan2(sites[0].x-x,sites[0].z-z)
      r.position.set(x,.06+deck+Math.abs(step)*.055,z)
      const parts=r.getChildMeshes()
      parts[3].rotation.x=step*.61;parts[5].rotation.x=-step*.61
      parts[4].rotation.x=pulling?chop:loaded?-.93:-step*.54
      parts[6].rotation.x=loaded?-.93:chop*.98+step*.54
      parts[7].setEnabled(loaded)
    })
    if(this.delivery)this.showCarriers(now)
    this.blade.setEnabled(this.paddling)
    this.atmosphere(g,ambient)
    this.scene.render()
  }
}
