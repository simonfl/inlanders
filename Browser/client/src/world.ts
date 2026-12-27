import { Engine } from '@babylonjs/core/Engines/engine';
import { Scene } from '@babylonjs/core/scene';
import { ArcRotateCamera } from '@babylonjs/core/Cameras/arcRotateCamera';
import { Camera } from '@babylonjs/core/Cameras/camera';
import { Vector3, Matrix } from '@babylonjs/core/Maths/math.vector';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight';
import { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator';
import '@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent';
import '@babylonjs/core/Culling/ray';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import type { State, Cell, View, Person, Preview } from './types';
import { shipmentStatus } from './shipment';

export class VillageView {
  engine: Engine; scene: Scene; camera: ArcRotateCamera;
  private mats = new Map<string, StandardMaterial>();
  private terrain: TransformNode; private fixtures: TransformNode; private preview: TransformNode;
  private villagers = new Map<number, { node: TransformNode; legs: Mesh[]; arms: Mesh[]; cargo: Mesh; goal: Vector3; last: Vector3; arrived: number; person: Person }>();
  private signature = ''; private mapKey = ''; private state?: State; private shadows: ShadowGenerator;
  private pointers = new Map<number, { x: number; y: number }>();
  private down?: { x: number; y: number; moved: boolean }; private pinch = 0;
  private labels: HTMLDivElement;
  private cargoLabel = document.createElement('button');
  private siteLabels = new Map<number,HTMLButtonElement>();
  private bushLabels = new Map<number,HTMLButtonElement>();
  private journey?: TransformNode;
  private journeyKey = "";
  private boat?: TransformNode;
  private cargoBoat?: { node: TransformNode; logs: TransformNode; food: TransformNode; last: Vector3; goal: Vector3; arrived: number };
  private fishingVisible = false;
  private fishingBoats = new Map<number, { node: TransformNode; last: Vector3; goal: Vector3; arrived: number; cargo: Mesh; oars: Mesh[]; net: Mesh; phase: string }>();
  showFishingGrounds(visible: boolean) { if (this.fishingVisible === visible) return; this.fishingVisible = visible; if (this.state) this.update(this.state); }
  onPick: (cell: Cell) => void = () => {};
  onCargoPick: () => boolean = () => false;
  onSitePick: (id:number) => boolean = () => false;
  onBushPick: (id:number) => boolean = () => false;
  onViewChange: () => void = () => {};
  constructor(private canvas: HTMLCanvasElement, private host: HTMLElement) {
    this.engine = new Engine(canvas, true, { preserveDrawingBuffer: true, stencil: true }, false);
    // Babylon divides CSS size by this level. Use the reciprocal pixel density,
    // capped at 1.5x to balance phone sharpness with the cost of drawing more pixels.
    this.engine.setHardwareScalingLevel(1 / Math.min(1.5, Math.max(1, window.devicePixelRatio || 1)));
    this.scene = new Scene(this.engine); this.scene.clearColor = Color4.FromHexString('#b9d4cdff');
    this.camera = new ArcRotateCamera('village', Math.PI / 2, .63, 42, new Vector3(-1, 0, 0), this.scene);
    this.camera.mode = Camera.ORTHOGRAPHIC_CAMERA; this.setZoom(this.defaultZoom());
    const light = new HemisphericLight('sky', new Vector3(0, 1, 0), this.scene); light.intensity = .6;
    light.groundColor = Color3.FromHexString('#88775a');
    const sun = new DirectionalLight('sun', new Vector3(-.5, -1, .45), this.scene); sun.position = new Vector3(15, 28, -15); sun.intensity = .65;
    this.shadows = new ShadowGenerator(1024, sun); this.shadows.useBlurExponentialShadowMap = true; this.shadows.blurKernel = 8; this.shadows.darkness = .28;
    this.terrain = new TransformNode('terrain', this.scene); this.fixtures = new TransformNode('village', this.scene); this.preview = new TransformNode('preview', this.scene);
    this.labels = document.createElement('div'); this.labels.className = 'world-labels'; host.append(this.labels);
    this.cargoLabel.className='cargo-label';
    this.cargoLabel.onclick=e=>{if(e.detail===0)this.onCargoPick();};
    this.inputs();
    new ResizeObserver(() => { this.engine.resize(); this.setZoom(this.zoom); }).observe(host);
    this.engine.runRenderLoop(() => { this.animate(); this.scene.render(); this.placeLabels(); });
  }
  zoom = 19;
  setZoom(value: number) {
    this.zoom = Math.max(7, Math.min(26, value));
    const aspect = this.canvas.clientWidth / Math.max(1, this.canvas.clientHeight);
    // Keep a usable horizontal view in portrait, instead of cropping both shores.
    const halfWidth = this.zoom * (this.state?.story ? Math.max(1.2,aspect*.93) : Math.max(.7,aspect));
    this.camera.orthoLeft = -halfWidth; this.camera.orthoRight = halfWidth;
    const halfHeight=this.state?.story?halfWidth/aspect:this.zoom;
    this.camera.orthoTop = halfHeight; this.camera.orthoBottom = -halfHeight;
  }
  private defaultZoom() { return this.canvas.clientWidth / Math.max(1, this.canvas.clientHeight) > 1.4 ? 12 : 19; }
  home() { this.camera.target.set(this.state?.story?1:-1, 0, 0); this.setZoom(this.state?.story?11.5:this.state?.riverside ? 12 : this.defaultZoom()); this.onViewChange(); }
  focus(c: Cell,zoom=11) { this.camera.target.set(c.x, 0, c.z); this.setZoom(zoom); this.onViewChange(); }
  getView(): Pick<View, 'cameraX' | 'cameraZ' | 'zoom'> { return { cameraX: this.camera.target.x, cameraZ: this.camera.target.z, zoom: this.zoom }; }
  restore(v: View) { this.camera.target.set(v.cameraX, 0, v.cameraZ); this.setZoom(v.zoom); }
  private material(hex: string) {
    if (!this.mats.has(hex)) { const m = new StandardMaterial(hex, this.scene); m.diffuseColor = Color3.FromHexString(hex); m.specularColor.set(.06, .06, .06); this.mats.set(hex, m); }
    return this.mats.get(hex)!;
  }
  private box(name: string, x: number, y: number, z: number, w: number, h: number, d: number, color: string, parent: TransformNode, shadow = true) {
    const mesh = MeshBuilder.CreateBox(name, { width: w, height: h, depth: d }, this.scene);
    mesh.position.set(x, y, z); mesh.parent = parent; mesh.material = this.material(color); mesh.isPickable = false; mesh.receiveShadows = true;
    if (shadow) this.shadows.addShadowCaster(mesh); return mesh;
  }
  private cone(name: string, x: number, y: number, z: number, diameter: number, height: number, color: string, parent: TransformNode, top = 0) {
    const mesh = MeshBuilder.CreateCylinder(name, { diameterBottom: diameter, diameterTop: top, height, tessellation: 7 }, this.scene);
    mesh.position.set(x, y, z); mesh.parent = parent; mesh.material = this.material(color); mesh.isPickable = false; this.shadows.addShadowCaster(mesh); return mesh;
  }
  update(state: State) {
    const changedStory=!!this.state?.story!==!!state.story;
    if(state.camp && this.state?.id===state.id && !state.paused && state.speed<6){
      for(const b of state.buildings){
        const prev=this.state.buildings.find(t=>t.id===b.id);
        if(prev && prev.delivered<b.delivered)this.delivery(b,'+'+(b.delivered-prev.delivered)+' '+b.material.toLowerCase());
      }
      const logs=state.resources.logs-this.state.resources.logs,food=state.resources.food-this.state.resources.food;
      if(logs>0 || food>0)this.delivery(state.map.stockpile,logs>0?'+'+logs+' logs':'+'+food+' food');
    }
    this.state = state;
    if(changedStory)this.setZoom(this.zoom);
    if (this.mapKey !== state.id) {
      this.camera.alpha=Math.PI*.58;this.camera.beta=.72;
      this.fishingBoats.clear();
      this.mapKey = state.id; this.terrain.dispose(false, false); this.terrain = new TransformNode('terrain', this.scene);
      const water = new Set(state.map.water.map(c => `${c.x},${c.z}`)), excluded = new Set(state.map.excluded.map(c => `${c.x},${c.z}`));
      for (let x = state.map.minX; x < state.map.minX + state.map.width; x++) for (let z = state.map.minZ; z < state.map.minZ + state.map.depth; z++) {
        if (excluded.has(`${x},${z}`)) continue;
        const wet = water.has(`${x},${z}`), shore=!wet && [[1,0],[-1,0],[0,1],[0,-1]].some(([dx,dz])=>water.has(`${x+dx},${z+dz}`));
        const colors = state.story ? wet?['#79acab','#79acab']:shore?['#c4bc95','#c6be98']:['#a8b58a','#aab78c','#a7b48a','#adb98e'] : wet ? ['#70aeb2', '#75b1b4'] : ['#a7b77c', '#a2b378', '#acba81', '#a8b67d'];
        // Adjacent box sides produced dotted coplanar seams at oblique angles.
        // Render a single top per cell; only exposed banks need vertical sides.
        const top=wet?-.14:state.willow?.02:.02;
        const tile=MeshBuilder.CreateGround('ground',{width:1,height:1},this.scene);
        tile.position.set(x,top,z);tile.parent=this.terrain;tile.material=this.material(colors[Math.abs((x*7+z*13+x*z*19)^(x+z*5>>2))%colors.length]);tile.isPickable=false;tile.receiveShadows=true;
        if(!wet)for(const [dx,dz]of [[1,0],[-1,0],[0,1],[0,-1]]){
          const nx=x+dx,nz=z+dz,key=`${nx},${nz}`;
          if(water.has(key)||excluded.has(key)||nx<state.map.minX||nx>=state.map.minX+state.map.width||nz<state.map.minZ||nz>=state.map.minZ+state.map.depth)
            this.box('exposed-bank',x+dx*.495,-.13,z+dz*.495,dx?.01:1,.3,dz?.01:1,'#8c9572',this.terrain,false);
        }
      }
      if(state.story){
        // Render scenery beyond the playable shore in the same static draw batch.
        this.box('river',0,-.23,0,112,.12,112,'#79acab',this.terrain,false);
        for(let i=0;i<62;i++){
          const x=12+Math.sin(i*5.2)*4+(i%9),z=Math.cos(i*3.6)*17;
          this.box('ripple',x,-.101,z,.35+i%7*.21,.025,.056,'#9ec7ba',this.terrain,false);
        }
        for(let i=0;i<32;i++){
          const x=i<18?i*1.75-21:-14-Math.sin(i)*1.4,z=i<18?-15-Math.cos(i)*1.8:(i-18)*1.93-12;
          const hill=MeshBuilder.CreateSphere('bluff',{diameter:6,segments:4},this.scene);
          hill.scaling.y=.45+.14*Math.sin(i);hill.parent=this.terrain;hill.position.set(x,-.46,z);
          hill.material=this.material(i%2?'#879e74':'#839d78');
          for(let n=0;n<4;n++){
            const height=1.9+Math.sin(i*7+n);
            const fir=MeshBuilder.CreateCylinder('fir',{diameterBottom:1.25,diameterTop:.08,height,tessellation:6},this.scene);
            fir.position.set(x+Math.sin(i+n)*1.45,height/2+.55,z+Math.cos(n*7)*1.7);
            fir.material=this.material(['#487368','#5a8069','#618a70'][(n+i)%3]);fir.parent=this.terrain;
          }
        }
      }
      const merged = Mesh.MergeMeshes(this.terrain.getChildMeshes() as Mesh[], true, true, undefined, false, true);
      if (merged) { merged.parent = this.terrain; merged.isPickable = false; merged.receiveShadows = true; }
      for (const rock of state.map.stone) {
        this.cone('stone-outcrop', rock.x, .4, rock.z, 1, .8, '#929584', this.terrain, .65);
        this.cone('stone-outcrop', rock.x + .3, .2, rock.z + .35, .6, .4, '#a1a394', this.terrain, .35);
      }
      for (const clearing of state.map.clearings) this.box('woodland-clearing', clearing.x, .04, clearing.z, .9, .12, .9, '#c5be90', this.terrain, false);
      const ground = MeshBuilder.CreateGround('picking-ground', { width: 100, height: 100 }, this.scene); ground.visibility = 0; ground.isPickable = true; ground.parent = this.terrain;
      this.boat = undefined; this.cargoBoat=undefined;
      if(state.story){
        for(const c of state.map.water)if((c.x*7+c.z*3)%4===0 && state.map.water.some(n=>n.x===c.x && n.z===c.z+1) && c.x===8){
          for(const dx of [-.24,0,.22])this.cone('shore-reed',c.x-.42+dx,.15,c.z+dx,.1,.65,'#a2a471',this.terrain,.035);
          this.cone('shore-stone',c.x-.6,.04,c.z+.35,.45,.25,'#929d8e',this.terrain,.2);
        }
        // Authored remnants belong to the damaged farmstead, not a decoration menu.
        if(state.willow)for(const x of [-4.6,-1.4])for(const z of [-8.6,-7.6,-6.6,-5.6,-4.6]){
          this.box('old-field-post',x,.3,z,.1,.65,.1,'#8d8061',this.terrain);
          if(z!==-6.6)this.box('split-rail',x,.4,z+.35,.08,.09,.8,'#a49372',this.terrain);
        }
      }
      if(state.story && !state.willow && !state.camp){
        // A broad working barge is visually distinct from the small fishing canoes.
        const node=new TransformNode('upriver-cargo-boat',this.scene);node.parent=this.terrain;
        this.box('cargo-hull',0,.1,0,1.65,.35,3.4,'#664b37',node);
        this.box('cargo-deck',0,.3,0,1.45,.12,3.05,'#bd9b6e',node);
        for(const x of [-.77,.77])this.box('cargo-gunwale',x,.49,0,.13,.3,3.4,'#92704c',node);
        for(const z of [-1.65,1.65])this.box('cargo-end',0,.42,z,1.6,.26,.15,'#92704c',node);
        this.box('cargo-mast',.58,1.12,1.05,.08,1.7,.08,'#795d3f',node);
        this.box('cargo-pennant',.84,1.8,1.05,.55,.35,.04,'#56798c',node);
        const logs=new TransformNode('packed-logs',this.scene);logs.parent=node;
        for(let i=0;i<6;i++)this.box('cargo-log',-.3+(i%2)*.38,.52+Math.floor(i/2)*.16,-.65,.27,.16,1.15,'#9a7048',logs);
        const food=new TransformNode('packed-provisions',this.scene);food.parent=node;
        for(const x of [-.36,.34])for(const z of [.25,.85]){
          this.box('provision-crate',x,.6,z,.54,.48,.5,'#bda276',food);
          this.box('crate-binding',x,.61,z,.57,.07,.53,'#806d4d',food);
        }
        node.position.set(10,0,4);this.cargoBoat={node,logs,food,last:node.position.clone(),goal:node.position.clone(),arrived:performance.now()};
      }
      if (state.river || state.trade || state.camp) {
        // The landing and boat explain the timed arrivals; they add no building rules.
        this.box('landing', 8, .15, state.camp?3:-1.6, 1.2, .18, 1.5, '#9b7955', this.terrain);
        this.boat = new TransformNode('arrival-boat', this.scene); this.boat.parent = this.terrain;
        this.box('hull', 0, .12, 0, 2.8, .38, .85, '#69513b', this.boat);
        this.box('deck', 0, .34, 0, 2.4, .08, .66, '#b1986c', this.boat);
        for (const x of (state.trade ? [-.8] : [-.8, -.25, .3, .85])) {
          this.box('passenger', x, .63, 0, .2, .5, .25, '#697367', this.boat);
          this.cone('passenger-head', x, .96, 0, .22, .22, '#d6b896', this.boat, .18);
        }
        if (state.trade) for (const x of [-.1, .5]) this.box('provisions', x, .55, 0, .45, .35, .5, '#c6aa75', this.boat);
        this.box('mast', 0, 1.2, -.2, .07, 1.8, .07, '#765e44', this.boat);
        this.box('sail', .4, 1.45, -.2, .75, 1, .04, '#e1d9be', this.boat);
      }
      this.signature = '';
    }
    if(this.boat && state.camp){
      const c=state.camp;
      this.boat.position.set(c.landed || !c.welcomeProblem?9.45:13,0,3);
      for(const part of this.boat.getChildMeshes())if(part.name.startsWith('passenger'))part.setEnabled(!c.landed);
    }
    if (this.boat && state.river) {
      const arriving = !state.river.closed && state.river.boats < 2 && state.river.untilEvent <= 45;
      const landed = state.notice?.includes('boat is here');
      this.boat.setEnabled(arriving || !!landed);
      this.boat.position.set(landed ? 8 : 8 + state.river.untilEvent / 8, 0, -3);
    }
    if (this.boat && state.trade) {
      const t = state.trade;
      const departure = ['open','ordered'].includes(t.decision) ? 0 : Math.max(0, state.seconds-t.decidedAt-4) / 2;
      this.boat.setEnabled(t.offerEnabled && t.decision !== 'waiting' && (['open','ordered'].includes(t.decision) || state.seconds-t.decidedAt < 20));
      this.boat.position.set(8 + departure, 0, -3);
    }
    if(this.cargoBoat && state.story){
      const boat=this.cargoBoat,story=state.story;
      const z=4-14*Math.max(0,Math.min(1,story.departureProgress));
      if(boat.goal.z!==z){boat.last.copyFrom(boat.node.position);boat.goal.set(10,0,z);boat.arrived=performance.now();}
      boat.node.setEnabled(story.departureProgress<1);
      boat.logs.setEnabled(story.packedLogs>0 || story.departed);
      boat.food.setEnabled(story.packedFood>0 || story.departed);
      boat.logs.scaling.y=story.departed?1:Math.max(.35,Math.min(1,story.packedLogs/Math.max(1,story.logTarget)));
      boat.food.scaling.y=story.departed?1:Math.max(.35,Math.min(1,story.packedFood/Math.max(1,story.foodTarget)));
    }
    const sig = JSON.stringify([state.camp?.hearth,state.camp?.homeReached,state.camp?.landed,state.camp && Math.min(4,state.resources.logs),!!state.willow?.gathering,state.complete,state.gathering?state.bushes.map(b=>[b.id,b.ripe]):null,state.trees.map(t => [t.id, t.felled, Math.round(t.growth * 5), t.managed]), state.buildings.map(b => [b.id, b.rotation, b.complete, b.restoration?.paused,b.delivered, Math.floor(b.construction * 4), Math.floor(b.growth * 5), b.harvest])]);
    if (sig !== this.signature) {
      this.signature = sig; this.smoke=[];this.blade=undefined; this.fixtures.dispose(false, false); this.fixtures = new TransformNode('fixtures', this.scene);
      for (const t of state.trees) {
        this.cone('trunk', t.x, .35, t.z, .25, .7, '#795d42', this.fixtures, .19);
        if (!t.felled) {
          if(state.story && t.x>=4){
            for(const [dx,dz,y] of [[-.45,0,1.6],[.4,.2,1.8],[0,-.35,2.2]]){
              const crown=MeshBuilder.CreateSphere('willow-crown',{diameter:1.35*Math.max(.4,t.growth),segments:4},this.scene);
              crown.position.set(t.x+dx,y*Math.max(.5,t.growth),t.z+dz);crown.scaling.y=1.2;crown.parent=this.fixtures;crown.material=this.material(t.managed?'#829666':'#71875e');crown.isPickable=false;this.shadows.addShadowCaster(crown);
            }
          }else for (let j = 0; j < 3; j++) this.cone('pine', t.x, .85 + j * .55, t.z, (1.7 - j * .35) * Math.max(.35, t.growth), 1.2, t.managed ? '#4b7652' : '#376455', this.fixtures);
        }
        if (t.managed) this.box('grove-sign', t.x + .45, .12, t.z + .45, .24, .24, .24, '#edd39c', this.fixtures);
      }
      for (const b of state.bushes){this.cone('bush', b.x, .35, b.z, .9, .65, '#66825a', this.fixtures, .6);
        if(state.gathering)for(let i=0;i<b.ripe;i++)this.cone('ripe-berries',b.x+Math.cos(i*2.4)*.32,.47+(i%2)*.12,b.z+Math.sin(i*2.4)*.32,.13,.12,'#9d4854',this.fixtures,.12);
      }
      const yard = state.map.stockpile;
      this.box('timber-yard', yard.x, .04, yard.z, 1.5, .1, 1.5, '#99876b', this.fixtures);
      if(!state.willow?.gathering && !(state.willow && state.complete))for (let i = 0; i < (state.camp?Math.min(4,state.resources.logs):4); i++) this.box('logs', yard.x, .18 + (i % 2) * .2, yard.z + Math.floor(i / 2) * .3 - .3, 1.2, .19, .23, '#916747', this.fixtures);
      if(state.camp?.landed || state.willow?.gathering || state.willow && state.complete){
        const fire=state.buildings.find(b=>b.kind==='Square');
        const yard=fire?{x:fire.x,z:fire.z+.36}:state.map.stockpile;
        this.box('supper-table',yard.x,.62,yard.z,1.5,.14,.95,'#a37e52',this.fixtures);
        for(const x of [-.55,.55])for(const z of [-.32,.32])this.box('table-leg',yard.x+x,.3,yard.z+z,.1,.6,.1,'#7e6447',this.fixtures);
        this.box('table-linen',yard.x,.7,yard.z,1.35,.03,.54,'#e8dec1',this.fixtures,false);
        for(const x of [-.54,-.18,.18,.54])for(const z of [-.2,.2])this.cone('supper-bowl',yard.x+x,.75,yard.z+z,.16,.07,'#b78851',this.fixtures,.2);
      }
      for (const b of state.buildings) {
        const cx = b.footprint.reduce((n, c) => n + c.x, 0) / b.footprint.length, cz = b.footprint.reduce((n, c) => n + c.z, 0) / b.footprint.length;
        const root = new TransformNode(`building-${b.id}`, this.scene); root.parent = this.fixtures; root.position.set(cx, 0, cz); root.rotation.y = -b.rotation * Math.PI / 2;
        if(b.kind==='ForagerHut'){
          this.box('gathering-floor',0,.12,0,2.8,.18,1.8,'#ad9873',root);
          if(b.complete || b.construction>.25)for(const x of [-1.2,1.2])for(const z of [-.65,.65])this.box('gathering-post',x,.85,z,.14,1.6,.14,'#806348',root);
          if(b.complete || b.construction>.55){const roof=this.box('gathering-awning',0,1.75,0,3.15,.18,2.2,'#697a62',root);roof.rotation.x=.14;}
          if(b.complete){this.box('sorting-bench',0,.6,.35,2,.13,.65,'#9d7a4e',root);for(const x of [-.7,0,.7])this.cone('food-basket',x,.83,.35,.42,.36,'#bb955f',root,.5);this.box('gathering-crate',-.8,.4,-.5,.55,.6,.5,'#8c6747',root);}
        }
        else if(b.kind==='Square'){
          for(let i=0;i<10;i++)this.cone('firestone',Math.cos(i*.628)*.55,.17,Math.sin(i*.628)*.55,.37,.34,'#8c8871',root,.28);
          if(b.complete){
            this.cone('embers',0,.34,0,.79,.73,'#ee8536',root,.07);
            this.cone('flame',-.14,.35,.19,.36,.65,'#ffd479',root);
            for(const side of [-1,1])this.box('bench',side*1.08,.23,0,.32,.44,1.7,'#865134',root);
          }
        }else if(b.kind==='WoodcuttersYard' || b.kind==='Sawmill'){
          const saw=b.kind==='Sawmill';
          this.box('floor',0,.08,0,2.88,.16,1.85,'#b39267',root);
          for(const x of [-1.27,1.27])for(const z of [-.72,.72])
            this.box('support',x,b.complete?.85:.33,z,.15,b.complete?1.7:.66,.15,'#715136',root);
          if(b.complete || b.construction>.6){
            this.box('shed',0,1.76,-.36,3.22,.17,1.71,saw?'#994e37':'#78644c',root).rotation.x=.25;
            for(let i=0;i<8;i++)this.box('stave',-1.15+i*.33,.9,-.77,.3,1.48,.12,'#b08053',root);
            for(let i=0;i<(saw?3:7);i++)
              this.cone('sawlog',-.5,.29+Math.floor(i/3)*.29,.18+i%3*.34,.32,1.49,i%2?'#845735':'#976845',root,.32).rotation.z=Math.PI/2;
            if(saw){
              this.box('saw-bench',.7,.53,.56,1.1,.22,.57,'#d5b075',root);
              this.blade=this.box('saw-blade',.65,.84,.6,.91,.23,.05,'#c1c5ba',root);
              this.blade.rotation.z=.25;
            }else this.cone('stump',.9,.39,.5,.62,.72,'#855535',root,.58);
          }
        }else if(b.kind==='Cottage' && state.camp && !state.camp.hearth){
          for(const side of [-1,1]){
            this.box('canvas',side*.61,.82,0,.1,1.99,2.13,side===1?'#f6e3b9':'#e5cc97',root).rotation.z=side*.66;
            this.box('ridgepole',0,.9,side*.96,.1,1.8,.11,'#725839',root);
            this.box('flap',side*.49,.52,.91,.34,.99,.07,'#d7b175',root).rotation.z=side*.46;
          }
          this.box('ridge',0,1.61,0,.1,.13,2.46,'#825b39',root);
          this.box('bedroll',0,.15,.05,1.12,.25,1.56,'#855143',root);
        }else if(b.kind==='Lodge' && !b.complete){
          this.box('sill',0,.14,0,3,.28,2,'#857963',root);
          for(const x of [-1.33,0,1.33]){
            for(const side of [-1,1]){
              this.box('post',x,.9,side*.88,.14,1.58,.14,'#82593f',root);
              this.box('rafter',x,1.92,side*.5,.13,.15,1.48,'#896749',root).rotation.x=side*.65;
            }
          }
          this.box('ridge',0,2.34,0,3,.13,.13,'#775138',root);
          for(let i=0;i<b.delivered;i++)
            this.box('cladding',0,.37+Math.floor(i/2)*2.3/b.required,i%2?.9:-.9,2.85,2.15/b.required,.09,i%4<2?'#deb57c':'#d8a86a',root);
        }else if (b.kind === 'Cottage' || b.kind==='Lodge') {
          if (!b.complete) {
            if(b.restoration){
              this.box('old-stone-foundation',0,.15,0,3.1,.4,2.1,'#929482',root);
              this.box('surviving-wall',0,.65,-.85,2.8,.85,.18,'#cec4a1',root);
              this.box('surviving-gable',-1.3,.55,0,.18,.65,1.8,'#c3b794',root);
              this.box('old-hearth',1,1.05,-.3,.4,1.9,.42,'#a5a38d',root);
              for(const x of [-1.2,.2]){const beam=this.box('fallen-roof',x,.4,.45,.18,.16,1.4,'#766552',root);beam.rotation.y=.7;}
            }
            for(const z of [-.9,.9])this.box('plot-edge',0,.13,z,3,.07,.08,'#ead6a6',root,false);
            for(const x of [-1.5,1.5])this.box('plot-edge',x,.13,0,.08,.07,1.8,'#ead6a6',root,false);
            // A plan is a worksite, never an already inhabitable house. Geometry
            // advances at the same quarter-build boundaries as the cache above.
            for (const x of [-1.4, 1.4]) for (const z of [-.85, .85])
              this.box('setting-out-stake', x, .3, z, .1, .6, .1, '#b39765', root);
            for (let i = 0; i < b.delivered; i++)
              this.box('delivered-timber', -.55, .22 + Math.floor(i / 3) * .18, -.35 + i % 3 * .22, 1.1, .16, .18, '#926542', root);
            if (b.delivered >= b.required) {
              this.box('unfinished-footing', 0, .12, 0, 3, .3, 2, '#8c8a75', root);
              this.box('unfinished-floor', 0, .3, 0, 2.7, .1, 1.7, '#b29a72', root);
            }
            if (b.construction >= .25) {
              for (const x of [-1.3, 1.3]) for (const z of [-.8, .8])
                this.box('frame-post', x, .9, z, .15, 1.3, .15, '#99724c', root);
              for (const z of [-.8, .8]) this.box('wall-plate', 0, 1.5, z, 2.75, .16, .16, '#99724c', root);
              for (const x of [-1.3, 1.3]) this.box('cross-beam', x, 1.5, 0, .16, .16, 1.75, '#99724c', root);
            }
            if (b.construction >= .5) {
              for (const x of [-1.3, 0, 1.3]) for (const side of [-1, 1]) {
                const rafter = this.box('roof-rafter', x, 1.8, side * .52, .12, .13, 1.55, '#99724c', root);
                rafter.rotation.x = side * .63;
              }
            }
            if (b.construction >= .75) for (const side of [-1, 1]) {
              const roof = this.box('partial-roof', -.8, 1.8, side * .52, 1.6, .13, 1.55, '#66534b', root);
              roof.rotation.x = side * .63;
            }
          } else {
          this.box('stone-footing', 0, .12, 0, 3, .3, 2, '#8c8a75', root);
          this.box('plaster', 0, .83, 0, 2.85, 1.25, 1.9, '#e0d2ac', root);
          for (const side of [-1, 1]) { const roof = this.box('steep-roof', 0, 1.8, side * .52, 3.3, .13, 1.55, '#66534b', root); roof.rotation.x = side * .63; }
          this.box('door', -.45, .55, .97, .42, 1, .07, '#6b5142', root);
          const lit=b.kind==='Cottage' || state.camp?.homeReached;
          const pane=this.box('window', .65, .88, .98, .43, .44, .08, lit?'#ffbf58':'#57696a', root);
          if(lit)this.material('#ffbf58').emissiveColor.set(.55,.28,.04);
          if(state.camp && lit){
            if(b.kind==='Lodge'){
              const lantern=pane.clone('lantern',root);lantern.position.x=-1;
              for(const side of [-1,1])this.box('red-shutter',side*1.45,.88,0,.08,.6,.55,'#954733',root);
            }
            for(let i=0;i<4;i++){
              const puff=MeshBuilder.CreateSphere('smoke',{diameter:.39,segments:3},this.scene);
              puff.parent=root;puff.material=this.material('#ffebd1');puff.isPickable=false;
              this.smoke.push(puff);
            }
          }
          this.box('chimney', 1, 2, -.3, .35, .85, .4, '#aaa08b', root);
          {
            for(const side of [-1,1]){
              const gable=new Mesh('plaster-gable',this.scene);gable.parent=root;
              gable.setVerticesData('position',[side*1.43,1.43,-.94,side*1.43,1.43,.94,side*1.43,2.25,0]);
              gable.setVerticesData('normal',[side,0,0,side,0,0,side,0,0]);gable.setIndices(side>0?[0,2,1]:[0,1,2]);gable.material=this.material('#d5c9a5');gable.isPickable=false;this.shadows.addShadowCaster(gable);
            }
            for(const x of [-1.3,1.3])this.box('corner-timber',x,.85,.93,.12,1.3,.12,'#867258',root);
            for(const dx of [-.31,.31])this.box('window-shutter',.65+dx,.88,1.04,.15,.5,.08,'#647c71',root);
            this.box('window-cross',.65,.88,1.045,.035,.42,.04,'#71654e',root);
            this.box('window-sill',.65,.65,1.05,.6,.07,.17,'#b6a27d',root);
            this.box('doorstep',-.45,.1,1.15,.8,.2,.42,'#aeaf99',root);
            for(const z of [-.9,.9])this.box('roof-edge',0,1.49,z,3.45,.13,.12,'#8b7761',root);
          }
          }
        } else if (b.kind === 'FishingDock') {
          if(b.restoration){const plank=this.box('broken-landing',-.6,.25,0,1.3,.1,.6,'#8f8063',root);plank.rotation.z=.18;}
          for (const x of [-1.3, 1.3]) for (const z of [-.35, .35])
            this.box('dock-pile', x, .2, z, .15, .8, .15, '#816343', root);
          if (b.complete || b.construction >= .5) for (const z of [-.3, 0, .3])
            this.box('dock-plank', b.complete ? 0 : -.7, .3, z, b.complete ? 3 : 1.5, .13, .26, '#b29365', root);
          if (b.complete) {
            this.box('net-rack', -1, .65, 0, .12, .7, .12, '#785b3e', root);
            this.box('folded-net', -.8, .65, 0, .45, .45, .08, '#8c9d87', root);
            this.box('fish-crate', .95, .55, 0, .5, .4, .55, '#806449', root);
          }
        } else if (b.kind === 'Bridge') {
          if(b.complete || b.construction>=.5)this.box('bridge-deck', 0, .08, b.complete?0:.65, .9, .18, b.complete?2.6:1.3, '#ac8458', root);
          for (const side of [-1, 1]) { if(b.complete)this.box('handrail', side * .48, .65, 0, .08, .1, 2.5, '#80634b', root); for (const z of [-1, 0, 1]) this.box('post', side * .48, .35, z, .1, .7, .1, '#80634b', root); }
        } else {
          for (const c of b.footprint) this.box('garden-soil', c.x - cx, .05, c.z - cz, .9, .12, .9, b.complete ? '#82654c' : '#b3a381', root);
          // Crop positions use world footprint; keep their root unrotated to match valid cells.
          root.rotation.y = 0;
          if(b.complete && b.kind==='VegetableGarden'){this.box('garden-entrance',b.entrance.x-cx,.13,b.entrance.z-cz,.6,.12,.6,'#d6c7a1',root,false);}
          if (b.complete) for (const c of b.footprint) for (const dx of [-.24, .24]) {
            const height = b.harvest > 0 ? .45 : .12 + b.growth * .33;
            this.cone('crops', c.x - cx + dx, height / 2 + .1, c.z - cz, .3, height, b.harvest > 0 ? '#c5ad5b' : '#5c8450', root, .14);
          }
          for (const x of [-1.55, 1.55]) this.box('garden-stake', x, .25, 0, .08, .5, .08, '#baa079', root);
        }
        if (!b.complete && !b.restoration?.paused) {
          for (const c of b.footprint) this.box('plan-outline', c.x, .12, c.z, .92, .05, .92, '#e8ce8a', this.fixtures, false);
          this.box('construction-marker', cx, .6, cz, .12, 1.2, .12, '#82694c', this.fixtures);
        }
      }
    }
    const activeBoats = new Set<number>();
    for (const building of state.buildings) {
      const boat = building.boat; if (!boat) continue;
      activeBoats.add(building.id);
      let visual = this.fishingBoats.get(building.id);
      if (!visual) {
        const node = new TransformNode(`fishing-boat-${building.id}`, this.scene); node.parent = this.terrain;
        this.box('keel', 0, .08, 0, .55, .16, 1.7, '#715039', node);
        for (const side of [-1, 1]) this.box('gunwale', side * .34, .25, 0, .12, .28, 1.8, '#99724f', node);
        for (const end of [-1, 1]) this.box('bow', 0, .23, end * .86, .65, .24, .14, '#99724f', node);
        this.box('seat', 0, .3, .15, .65, .1, .25, '#bb9967', node);
        const oars = [-1,1].map(side => this.box('oar',side*.75,.36,.15,1.1,.06,.09,'#c2a374',node));
        const net = this.box('casting-net',.9,.02,0,.8,.025,.85,'#8ca79a',node);
        const cargo = this.box('catch', 0, .32, -.45, .4, .2, .45, '#91b6b0', node);
        node.position.set(boat.x, 0, boat.z);
        visual = {node,last:node.position.clone(),goal:node.position.clone(),arrived:performance.now(),cargo,oars,net,phase:boat.phase}; this.fishingBoats.set(building.id,visual);
      }
      if (visual.goal.x !== boat.x || visual.goal.z !== boat.z) { visual.last.copyFrom(visual.node.position); visual.goal.set(boat.x,0,boat.z); visual.arrived=performance.now(); }
      visual.phase=boat.phase;visual.net.setEnabled(boat.phase === "Fishing");
      visual.node.rotation.y = boat.heading; visual.cargo.setEnabled(boat.fish > 0);
    }
    for (const [id, boat] of this.fishingBoats) if (!activeBoats.has(id)) { boat.node.dispose(); this.fishingBoats.delete(id); }
    for (const [id, person] of this.villagers) if (!state.people.some(p=>p.id===id)) { person.node.dispose(); this.villagers.delete(id); }
    for (const p of state.people) {
      let v = this.villagers.get(p.id);
      if (!v) {
        const n = new TransformNode(`person-${p.id}`, this.scene); n.position.set(p.x, 0, p.z);
        const colors = ['#9b5448', '#506a80', '#d1b181', '#60755a'];
        this.cone('coat', 0, .55, 0, .43, .54, colors[p.id % 4], n, .3);
        this.cone('head', 0, .99, 0, .24, .27, '#d4a47c', n, .22);
        this.cone('cap', 0, 1.15, 0, .3, .15, p.id % 2 ? '#4b5052' : '#e0d3b4', n, .22);
        const legs = [-1, 1].map(k => this.box('leg', k * .09, .18, 0, .13, .36, .15, '#4d4942', n));
        const arms = [-1, 1].map(k => this.box('arm', k * .24, .6, 0, .12, .43, .12, '#d0bb94', n));
        const cargo = this.box('basket', 0, .53, .32, .38, .28, .29, '#af8653', n);
        v = { node: n, legs, arms, cargo, goal: n.position.clone(), last: n.position.clone(), arrived: performance.now(), person: p }; this.villagers.set(p.id, v);
      }
      if (v.goal.x !== p.x || v.goal.z !== p.z) { v.last.copyFrom(v.node.position); v.goal.set(p.x, p.aboard ? .12 : 0, p.z); v.arrived = performance.now(); }
      v.node.scaling.setAll(p.aboard ? .75 : 1);
      v.node.position.y = p.aboard ? .12 : 0;
      if (p.aboard) v.node.rotation.y = p.heading;
      v.person = p; v.cargo.setEnabled(p.carried > 0);
    }
    // Keep the actionable caption mounted so updates do not steal keyboard focus.
    for(const label of [...this.labels.children])if(!label.classList.contains("delivery") && label!==this.cargoLabel && ![...this.siteLabels.values(),...this.bushLabels.values()].includes(label as HTMLButtonElement))label.remove();
    if(!state.gathering){for(const label of this.bushLabels.values())label.remove();this.bushLabels.clear();}
    else for(const b of state.bushes){
      let label=this.bushLabels.get(b.id);
      if(!label){label=document.createElement('button');label.className='site-label';label.dataset.bush=String(b.id);label.onclick=e=>{if(e.detail===0)this.onBushPick(b.id);};this.bushLabels.set(b.id,label);this.labels.append(label);}
      const order=state.gathering.active.find(o=>o.bushId===b.id);
      if(state.camp)label.classList.add('patch');
      label.textContent=state.camp && !order?(b.ripe?'● '+b.ripe+' food':'Regrowing'):order?`${order.delivered}/${order.cancelled?order.picked:order.target} home`:state.gathering.organized?`${b.ripe} ${b.ripe===1?"berry":"berries"}`:b.ripe?`Gather ${b.ripe} food`:'Regrowing';
      label.dataset.x=String(b.x);label.dataset.z=String(b.z);label.setAttribute('aria-label',`Inspect berry patch: ${label.textContent}`);
    }
    const activeSites=new Set(state.camp?state.buildings.filter(b=>b.constructionPaused && (b.kind!=='Lodge'||state.camp!.house==null)).map(b=>b.id):state.willow?state.buildings.filter(b=>b.restoration?.paused || b.salvageCrop).map(b=>b.id):[]);
    for(const [id,label]of this.siteLabels)if(!activeSites.has(id)){label.remove();this.siteLabels.delete(id);}
    for(const b of state.buildings.filter(b=>activeSites.has(b.id))){
      let label=this.siteLabels.get(b.id);
      if(!label){label=document.createElement('button');label.className='site-label';label.dataset.site=String(b.id);label.onclick=e=>{if(e.detail===0)this.onSitePick(b.id);};this.siteLabels.set(b.id,label);this.labels.append(label);}
      label.textContent=state.camp?(b.kind==='Lodge'?'Old frame':'Hearth'):b.salvageCrop?'Last crop':b.kind==='Cottage'?'Rebuild home':b.kind==='Bridge'?'Broken crossing':b.kind==='VegetableField'?'Restore field':'Repair landing';
      label.dataset.x=String(b.x);label.dataset.z=String(b.z+(state.camp && b.kind==='Lodge'?-1.85:b.salvageCrop?-2.4:b.kind==='Cottage'?1.3:0));label.setAttribute('aria-label',`Inspect ${label.textContent.toLowerCase()}`);
    }
    if(state.camp){
      const stand=state.camp.stands[0];
      if(stand.logs && !stand.managed){
        const marker=document.createElement('span');marker.className='alder';marker.dataset.x='-7';marker.dataset.z='4.2';
        marker.textContent=stand.ordered?'Cutting':'Alder poles';this.labels.append(marker);
      }
    }
    if(!state.story || state.story.departureProgress>=1)this.cargoLabel.remove();
    if (this.fishingVisible) for (const g of state.map.fishing ?? []) {
      const label=document.createElement("span"); label.textContent=`${g.name} · ${g.available} fish · +${g.renewal.toFixed(0)}/min`; label.dataset.x=String(g.x);label.dataset.z=String(g.z);this.labels.append(label);
    }
    if(state.story && !state.willow && !state.camp && state.story.departureProgress<1){
      const label=this.cargoLabel;label.textContent=shipmentStatus(state).caption;
      label.disabled=state.story.departed || (state.scenario!=='harvest-relief' && state.story.chapter<3);
      label.setAttribute('aria-label',label.disabled?label.textContent:`${label.textContent} · review cargo`);
      label.dataset.x='10';label.dataset.z=String(4-14*state.story.departureProgress);if(!label.isConnected)this.labels.append(label);
    }
    const firstField = state.buildings.find(b => b.kind === 'VegetableField');
    for (const item of state.willow || state.gathering ? [] : state.scenario==='harvest-relief' ? [{label:'Inland meadow',x:2,z:-8},{label:'Village woodlot',x:-3,z:6},{label:'Fishing hamlet',x:5,z:2}] : state.riverside ? [{label:state.buildings.some(b=>b.kind==='Cottage' && b.z < -1)?'Far-bank homes':'Open far bank',x:3,z:-7},{label:state.trees.some(t=>t.managed && t.z>0)?'Renewing grove':'Cleared ground',x:3,z:7},{label:'Old crossing',x:-8,z:-1}] : [{ label: firstField && firstField.harvest > 0 ? 'Ripe harvest' : 'Growing field', x: -7, z: -8 }, state.river ? { label: state.river.closed ? 'Landing closed' : 'Boat landing', x: 8, z: -1 } : { label: state.buildings.some(b => b.kind === 'Bridge' && b.complete) ? 'Crossing restored' : 'Washed-out crossing', x: 0, z: -3 }]) {
      const label = document.createElement('span'); label.textContent = item.label; label.dataset.x = String(item.x); label.dataset.z = String(item.z); this.labels.append(label);
    }
  }
  private smoke: Mesh[]=[];
  private blade?: Mesh;
  private breeze=0;
  private animate() {
    if(!this.state?.paused)this.breeze+=Math.min(100,this.engine.getDeltaTime())*.001;
    for(const [i,puff] of this.smoke.entries()){
      const p=(this.breeze*.3+i*.25)%1;
      puff.position.set(1+p*p*.95,2.4+p*1.9,-.3+Math.sin(p*5)*.13);
      puff.scaling.setAll(.4+p);puff.visibility=.56*(1-p);
    }
    if(this.blade && this.state?.people.some(p=>p.task==='Sawing'))this.blade.position.x=.63+.3*Math.sin(this.breeze*8);
    if(this.cargoBoat)Vector3.LerpToRef(this.cargoBoat.last,this.cargoBoat.goal,Math.min(1,(performance.now()-this.cargoBoat.arrived)/400),this.cargoBoat.node.position);
    for (const b of this.fishingBoats.values()) {
      Vector3.LerpToRef(b.last,b.goal,Math.min(1,(performance.now()-b.arrived)/400),b.node.position);
      const rowing = !this.state?.paused && ["Outbound","Returning"].includes(b.phase);
      b.oars.forEach((o,i)=>{o.rotation.y=(i ? -1 : 1)*(rowing ? Math.sin((this.state?.seconds ?? 0)*5)*.4 : .2)});
    }
    for (const v of this.villagers.values()) {
      const t = Math.min(1, (performance.now() - v.arrived) / 400);
      Vector3.LerpToRef(v.last, v.goal, t, v.node.position);
      const delta = v.goal.subtract(v.last); const moving = delta.lengthSquared() > .001 && t < 1;
      if (moving && !v.person.aboard) v.node.rotation.y = Math.atan2(delta.x, delta.z);
      const phase = (this.state?.seconds ?? 0) * 7 + v.person.id;
      const swing = !this.state?.paused && moving ? Math.sin(phase) * .55 : 0;
      v.legs[0].rotation.x = v.person.aboard ? -1.1 : swing; v.legs[1].rotation.x = v.person.aboard ? -1.1 : -swing;
      v.arms[0].rotation.x = v.person.carried ? -.9 : -swing; v.arms[1].rotation.x = v.person.carried ? -.9 : swing;
      if (!this.state?.paused && ['Chopping', 'Building', 'Foraging', 'Harvesting', 'Planting'].includes(v.person.task)) v.arms[0].rotation.x = -1 + Math.sin(phase) * .6;
      if((this.state?.camp || this.state?.willow) && v.person.task==='Supper'){
        v.node.rotation.y=Math.atan2(-3-v.node.position.x,3-v.node.position.z);
        v.arms[0].rotation.x=-.7+(!this.state.paused?Math.sin(phase*.35)*.18:0);v.arms[1].rotation.x=-.5;
      }
    }
  }
  showJourney(route: Cell[]) {
    const key=JSON.stringify(route);if(key===this.journeyKey)return;this.journeyKey=key;
    this.journey?.dispose(false,false);this.journey=new TransformNode('selected-journey',this.scene);
    for(const c of route)this.box('footstep',c.x,.18,c.z,.22,.04,.22,'#eee3ae',this.journey,false);
  }
  showPreview(p: Preview | null) {
    this.preview.dispose(false, false); this.preview = new TransformNode('preview', this.scene);
    if (!p) return;
    for(const c of p.route??[])this.box('existing-route',c.x,.15,c.z,.3,.04,.3,'#c9aa74',this.preview,false);
    for(const c of p.shortcutRoute??[])this.box('shorter-route',c.x,.18,c.z,.24,.05,.24,'#e8f2cd',this.preview,false);
    for (const c of p.cells) this.box('preview-tile', c.x, .2, c.z, .95, .08, .95, p.valid ? '#eed27b' : '#ca7562', this.preview, false);
    if (p.launch) this.box('launch', p.launch.x, .21, p.launch.z, .6, .1, .6, '#67c4cf', this.preview, false);
    if (p.entrance) this.box('entrance', p.entrance.x, .21, p.entrance.z, .5, .1, .5, '#f8f1d6', this.preview, false);
  }
  private delivery(at:Cell,text:string){
    const label=document.createElement('span');label.className='delivery';label.textContent=text;
    label.dataset.x=String(at.x);label.dataset.z=String(at.z);this.labels.append(label);
    setTimeout(()=>label.remove(),1400);
  }
  private placeLabels() {
    for (const label of this.labels.children) {
      const el = label as HTMLElement, point = Vector3.Project(new Vector3(Number(el.dataset.x), .5, Number(el.dataset.z)), Matrix.Identity(), this.scene.getTransformMatrix(), this.camera.viewport.toGlobal(this.canvas.clientWidth, this.canvas.clientHeight));
      el.style.left = `${point.x}px`; el.style.top = `${point.y}px`;
    }
  }
  private inputs() {
    const c = this.canvas;
    this.host.addEventListener('pointerdown', e => { if(e.target!==c && e.target!==this.cargoLabel && !(e.target instanceof HTMLElement && e.target.classList.contains('site-label')))return; c.setPointerCapture(e.pointerId); this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY }); this.down = { x: e.clientX, y: e.clientY, moved: this.pointers.size > 1 }; if (this.pointers.size === 2) { const [a, b] = [...this.pointers.values()]; this.pinch = Math.hypot(a.x - b.x, a.y - b.y); } });
    c.addEventListener('pointermove', e => {
      const previous = this.pointers.get(e.pointerId); if (!previous) return;
      this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (this.pointers.size === 2) {
        const [a, b] = [...this.pointers.values()], distance = Math.hypot(a.x - b.x, a.y - b.y);
        if (this.pinch > 0 && distance > 0) this.setZoom(this.zoom * this.pinch / distance); this.pinch = distance;
        if (this.down) this.down.moved = true;
      } else if (this.down && Math.hypot(e.clientX - this.down.x, e.clientY - this.down.y) > 6) {
        this.down.moved = true; const scale = ((this.camera.orthoRight??this.zoom)-(this.camera.orthoLeft??-this.zoom))/c.clientWidth;
        const dx=(e.clientX-previous.x)*scale,dy=(e.clientY-previous.y)*scale/Math.cos(this.camera.beta),a=this.camera.alpha;
        this.camera.target.x += dx*Math.sin(a)-dy*Math.cos(a);
        this.camera.target.z -= dx*Math.cos(a)+dy*Math.sin(a);
        this.camera.target.x = Math.max(-18, Math.min(18, this.camera.target.x)); this.camera.target.z = Math.max(-18, Math.min(18, this.camera.target.z));
      }
    });
    c.addEventListener('pointerup', e => {
      const tap = this.down && !this.down.moved && this.pointers.size === 1;
      this.pointers.delete(e.pointerId); this.pinch = 0;
      if (tap) {
        const rect = c.getBoundingClientRect(), ray = this.scene.createPickingRay(e.clientX - rect.left, e.clientY - rect.top, Matrix.Identity(), this.camera);
        const distance = -ray.origin.y / ray.direction.y, point = ray.origin.add(ray.direction.scale(distance));
        const label=this.cargoLabel.getBoundingClientRect();
        const onLabel=this.cargoLabel.isConnected && e.clientX>=label.left && e.clientX<=label.right && e.clientY>=label.top && e.clientY<=label.bottom;
        const onBoat=this.cargoBoat?.node.isEnabled() && Math.abs(point.x-this.cargoBoat.node.position.x)<1.1 && Math.abs(point.z-this.cargoBoat.node.position.z)<1.9;
        const site=[...this.siteLabels].find(([,el])=>{const r=el.getBoundingClientRect();return e.clientX>=r.left && e.clientX<=r.right && e.clientY>=r.top && e.clientY<=r.bottom;});
        const bush=[...this.bushLabels].find(([,el])=>{const r=el.getBoundingClientRect();return e.clientX>=r.left && e.clientX<=r.right && e.clientY>=r.top && e.clientY<=r.bottom;});
        const alder=this.labels.querySelector('.alder')?.getBoundingClientRect();
        if(alder && e.clientX>=alder.left && e.clientX<=alder.right && e.clientY>=alder.top && e.clientY<=alder.bottom)this.onPick({x:-7,z:4});
        else if(!(bush && this.onBushPick(bush[0])) && !(site && this.onSitePick(site[0])) && (!(onLabel || onBoat) || !this.onCargoPick()))this.onPick({ x: Math.round(point.x), z: Math.round(point.z) });
      }
      if (!this.pointers.size) { this.down = undefined; this.onViewChange(); }
    });
    c.addEventListener('pointercancel', () => { this.pointers.clear(); this.down = undefined; this.pinch = 0; });
    c.addEventListener('wheel', e => { e.preventDefault(); this.setZoom(this.zoom * (1 + Math.sign(e.deltaY) * .08)); this.onViewChange(); }, { passive: false });
  }
}
