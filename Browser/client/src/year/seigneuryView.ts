// 3D Babylon.js view for Track C — La Seigneurie.
// Built on shared sceneBase.ts with 4 unmistakable craft-household silhouettes,
// seasonal St. Lawrence ice highway, animated sleds, and 3D wish-link preview.

import { Color3, Color4 } from '@babylonjs/core/Maths/math.color'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { mapGestures } from './mapGestures.ts'
import { createFocusMarker, createOverlook, projectWorldPoint } from './sceneBase.ts'
import {
  crossingSite,
  eastWoodsSite,
  farStoneSite,
  farWoodsSite,
  hearthSite,
  pinePointSite,
  seigCrossingBuilt,
  seigFrozen,
  seigHasBonus,
  seigHasStandingWood,
  seigPopulation,
  seigSeason,
  seigSites,
  southLoamSite,
  streamChuteSite,
  westPineSite,
  woodStock,
  type FamilyId,
  type SeigBuilding,
  type SeigGame,
} from './seigneury.ts'

const skyColors = [
  new Color4(0.55, 0.72, 0.72, 1), // Spring
  new Color4(0.46, 0.68, 0.74, 1), // Summer
  new Color4(0.72, 0.60, 0.45, 1), // Autumn
  new Color4(0.58, 0.69, 0.78, 1), // Winter
]
const grassColors = ['#5e8044', '#4f733c', '#8f6b36', '#9cb2c2']
const farGrassColors = ['#52733b', '#466735', '#7e5e30', '#8da4b5']
const lotPadColors = ['#6f9152', '#608448', '#a37e46', '#aebfd0']
const pineColors = ['#244d38', '#1d4430', '#2b4933', '#32564e']
const waterColors = ['#286d7d', '#226374', '#2e5d6b', '#6d9cb6']

export class SeigneuryView {
  engine
  scene
  camera
  sun
  hemi
  canvas: HTMLCanvasElement
  selected = -1
  gathering = false
  partyStart = 0
  zoom = 1
  minZoom = 0.72
  maxZoom = 2.05
  previewSite = -1
  previewLinkTo = -1
  onSelect: (site: number) => void = () => {}

  private grassMat: StandardMaterial
  private farGrassMat: StandardMaterial
  private lotPadMat: StandardMaterial
  private pineMat: StandardMaterial
  private waterMat: StandardMaterial
  private windowMat: StandardMaterial
  private coldWindowMat: StandardMaterial
  private iceRoad: TransformNode
  private glints: Mesh[] = []
  private wheels: TransformNode[] = []
  private plotNodes: Map<string, TransformNode> = new Map()
  private woodTrees: Map<number, TransformNode> = new Map()
  private people: { root: TransformNode; sled: TransformNode; stoneCargo: Mesh; logCargo: Mesh }[] = []
  private smoke: { mesh: Mesh; phase: number }[] = []
  private focusMarker: Mesh
  private linkBar: Mesh
  private linkRing: Mesh
  private reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
  private mats = new Map<string, StandardMaterial>()
  private lastSeason = -1
  private lastCold = false
  resizePending = true

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas
    const overlook = createOverlook(canvas, new Vector3(0, 0, -0.4), '#add4d1ff', () => {
      // A tray reflow can notify after the frame. Resizing then clears WebGL
      // before paint, so leave the current image intact until we can redraw it.
      this.resizePending = true
    }, {
      alpha: -Math.PI * 0.5,
      radius: 48,
    })
    this.engine = overlook.engine
    this.scene = overlook.scene
    this.camera = overlook.camera
    this.sun = overlook.sun
    this.hemi = overlook.sky

    this.grassMat = this.makeMat('grass', grassColors[0])
    this.farGrassMat = this.makeMat('farGrass', farGrassColors[0])
    this.lotPadMat = this.makeMat('lotPad', lotPadColors[0])
    this.pineMat = this.makeMat('pine', pineColors[0])
    this.waterMat = this.makeMat('water', waterColors[0])
    this.windowMat = this.makeMat('winWarm', '#ffcf72', '#ffb33f')
    this.coldWindowMat = this.makeMat('winCold', '#7ba4bd', '#406a82')

    this.buildTerrain()
    this.iceRoad = this.buildIceRoad()
    this.buildLandmarks()
    this.buildWoodlots()
    this.buildPeople()
    this.buildSmoke()

    this.focusMarker = createFocusMarker(this.scene, 2.75, 0.14, 32)
    this.focusMarker.isPickable = false
    this.focusMarker.setEnabled(false)
    this.linkBar = MeshBuilder.CreateBox('wish-link', { width: 0.24, height: 0.08, depth: 1 }, this.scene)
    this.linkBar.material = this.makeMat('linkGlow', '#ffd66b', '#d99a26')
    this.linkBar.isPickable = false
    this.linkBar.setEnabled(false)

    this.linkRing = MeshBuilder.CreateTorus('wish-ring', { diameter: 2.8, thickness: 0.16, tessellation: 24 }, this.scene)
    this.linkRing.material = this.linkBar.material
    this.linkRing.isPickable = false
    this.linkRing.setEnabled(false)

    this.home()
    this.attachControls()
  }

  private makeMat(name: string, hex: string, emissive?: string) {
    const m = new StandardMaterial(name, this.scene)
    m.diffuseColor = Color3.FromHexString(hex)
    m.specularColor = Color3.Black()
    if (emissive) m.emissiveColor = Color3.FromHexString(emissive)
    return m
  }

  private paint(mesh: Mesh, hex: string, emissive?: string) {
    const key = emissive ? hex + ':' + emissive : hex
    let mat = this.mats.get(key)
    if (!mat) {
      mat = this.makeMat(key, hex, emissive)
      this.mats.set(key, mat)
    }
    mesh.material = mat
    mesh.isPickable = false
    return mesh
  }

  private buildTerrain() {
    // Near/South Bank
    const near = MeshBuilder.CreateBox('nearBank', { width: 26, height: 0.8, depth: 10.6 }, this.scene)
    near.position.set(0, -0.4, -5.4)
    near.material = this.grassMat
    near.isPickable = false

    // Pine Point slight peninsula jutting into the river
    const point = MeshBuilder.CreateCylinder('pinePeninsula', { diameter: 4.0, height: 0.78, tessellation: 12 }, this.scene)
    point.position.set(seigSites[pinePointSite].x, -0.4, -1.2)
    point.material = this.grassMat
    point.isPickable = false

    // Far/North Bank across the St. Lawrence
    const far = MeshBuilder.CreateBox('farBank', { width: 26, height: 0.9, depth: 8.0 }, this.scene)
    far.position.set(0, -0.35, 8.0)
    far.material = this.farGrassMat
    far.isPickable = false

    // St. Lawrence River surface
    const river = MeshBuilder.CreateGround('river', { width: 32, height: 6.2 }, this.scene)
    river.position.set(0, -0.22, 1.9)
    river.material = this.waterMat
    river.isPickable = false

    // Shimmering water glints (hidden in Winter)
    const glintMat = this.makeMat('glint', '#d7f4f4', '#86c6cc')
    for (let i = 0; i < 14; i++) {
      const g = MeshBuilder.CreateBox('glint' + i, { width: 0.75 + (i % 3) * 0.35, height: 0.03, depth: 0.14 }, this.scene)
      g.position.set(-10 + i * 1.55, -0.18, 0.4 + ((i * 7) % 10) * 0.28)
      g.material = glintMat
      g.isPickable = false
      this.glints.push(g)
    }

    // Fertile South Loam patch
    const loam = MeshBuilder.CreateCylinder('loamPatch', { diameter: 3.3, height: 0.08, tessellation: 14 }, this.scene)
    loam.position.set(seigSites[southLoamSite].x, 0.02, seigSites[southLoamSite].z)
    this.paint(loam, '#8c6b3f')

    // East Stream Chute rushing into the river
    const chute = new TransformNode('streamChute', this.scene)
    const brook = MeshBuilder.CreateBox('brook', { width: 1.5, height: 0.09, depth: 4.8 }, this.scene)
    brook.position.set(seigSites[streamChuteSite].x, -0.02, -2.0)
    brook.rotation.y = -0.25
    this.paint(brook, '#4ca6b3', '#235e69')
    brook.parent = chute
    const foam = MeshBuilder.CreateBox('foam', { width: 1.4, height: 0.12, depth: 0.5 }, this.scene)
    foam.position.set(seigSites[streamChuteSite].x - 0.1, 0.03, -0.2)
    this.paint(foam, '#d7eef2', '#6ea4ad')
    foam.parent = chute

    // Quiet worn footpath from Founding hearth to open terrace
    const path = MeshBuilder.CreateBox('hearthPath', { width: 9.6, height: 0.04, depth: 0.55 }, this.scene)
    path.position.set(0.2, 0.02, -3.4)
    this.paint(path, '#a8946e')
  }

  private buildIceRoad() {
    const root = new TransformNode('iceRoad', this.scene)
    // Forked packed-snow ice highway from Crossing Footings across river to Slate Bluff & Cedar Stand
    const legs: [number, number, number, number][] = [
      [0, -0.6, seigSites[farStoneSite].x, seigSites[farStoneSite].z - 0.6],
      [0, -0.6, seigSites[farWoodsSite].x, seigSites[farWoodsSite].z - 0.6],
    ]
    for (let k = 0; k < legs.length; k++) {
      const [x1, z1, x2, z2] = legs[k]
      const len = Math.hypot(x2 - x1, z2 - z1)
      const track = MeshBuilder.CreateBox('iceTrack' + k, { width: 1.15, height: 0.06, depth: len }, this.scene)
      track.position.set((x1 + x2) / 2, -0.15, (z1 + z2) / 2)
      track.rotation.y = Math.atan2(x2 - x1, z2 - z1)
      this.paint(track, '#d4e6f2', '#4c7187')
      track.parent = root

      // Cedar marker stakes & warm winter guide lanterns along the ice
      for (let s = 1; s <= 3; s++) {
        const t = s / 4
        const sx = x1 + (x2 - x1) * t + (k === 0 ? -0.68 : 0.68)
        const sz = z1 + (z2 - z1) * t
        const post = MeshBuilder.CreateCylinder('iceStake' + k + '_' + s, { diameter: 0.12, height: 0.85 }, this.scene)
        post.position.set(sx, 0.25, sz)
        this.paint(post, '#5a3d27')
        post.parent = root
        const lamp = MeshBuilder.CreateSphere('iceLamp' + k + '_' + s, { diameter: 0.22, segments: 6 }, this.scene)
        lamp.position.set(sx, 0.72, sz)
        this.paint(lamp, '#ffd670', '#ffaa2b')
        lamp.parent = root
      }
    }
    root.setEnabled(false)
    return root
  }

  private buildLandmarks() {
    // Founding Hearth (Site 0) — Jean & Marie's warm stone firepit + timber shelter
    const hearth = new TransformNode('foundingHearth', this.scene)
    hearth.position.set(seigSites[hearthSite].x, 0, seigSites[hearthSite].z)
    const cabin = MeshBuilder.CreateBox('fCabin', { width: 1.65, height: 1.0, depth: 1.25 }, this.scene)
    cabin.position.set(-0.35, 0.5, 0.15)
    this.paint(cabin, '#8f6845')
    cabin.parent = hearth
    const roof = MeshBuilder.CreateCylinder('fRoof', { diameterTop: 0, diameterBottom: 2.15, height: 0.85, tessellation: 4 }, this.scene)
    roof.position.set(-0.35, 1.38, 0.15)
    roof.rotation.y = Math.PI / 4
    this.paint(roof, '#523b2c')
    roof.parent = hearth
    const fireRing = MeshBuilder.CreateTorus('fFireRing', { diameter: 0.85, thickness: 0.2, tessellation: 10 }, this.scene)
    fireRing.position.set(0.9, 0.1, -0.35)
    this.paint(fireRing, '#7b7c78')
    fireRing.parent = hearth
    const flame = MeshBuilder.CreateSphere('fFlame', { diameter: 0.42, segments: 6 }, this.scene)
    flame.position.set(0.9, 0.28, -0.35)
    this.paint(flame, '#ffaa33', '#ff7b1c')
    flame.parent = hearth

    // Old Stone Footings at Crossing (Site 11)
    const foot = new TransformNode('crossingFootings', this.scene)
    for (const z of [-0.6, 4.3]) {
      const pier = MeshBuilder.CreateBox('abut' + z, { width: 1.7, height: 0.55, depth: 0.9 }, this.scene)
      pier.position.set(0, 0.12, z)
      this.paint(pier, '#707678')
      pier.parent = foot
    }

    // Far Slate Bluff (Site 12)
    const bluff = new TransformNode('farSlate', this.scene)
    bluff.position.set(seigSites[farStoneSite].x, 0, seigSites[farStoneSite].z)
    for (const [dx, dy, dz, sx, sy, sz] of [
      [0, 0.72, 0.25, 2.5, 1.5, 1.7],
      [-1.15, 0.48, -0.2, 1.5, 1.05, 1.3],
      [1.05, 0.52, 0.05, 1.4, 1.1, 1.2],
    ]) {
      const rock = MeshBuilder.CreateBox('slate' + dx, { width: sx, height: sy, depth: sz }, this.scene)
      rock.position.set(dx, dy, dz)
      rock.rotation.y = dx * 0.4
      this.paint(rock, '#586470')
      rock.parent = bluff
    }

    // Far Cedar Stand (Site 13)
    const farWoods = new TransformNode('farCedar', this.scene)
    farWoods.position.set(seigSites[farWoodsSite].x, 0, seigSites[farWoodsSite].z)
    for (const [dx, dz, h] of [
      [-0.9, 0.3, 2.3], [0.2, 0.6, 2.6], [1.1, 0.1, 2.2], [-0.3, -0.4, 2.0], [0.8, -0.5, 2.1],
    ]) {
      this.addSpruce(farWoods, dx, dz, h)
    }

    // Subtle open-lot pads that harmonize with every season (including snow!)
    for (const s of seigSites) {
      if (s.terrain !== 'land' && s.terrain !== 'shore') continue
      if (s.fertile) continue // South Loam already has its rich tilled loam disc!
      const pad = MeshBuilder.CreateDisc('lotPad' + s.id, { radius: 1.15, tessellation: 16 }, this.scene)
      pad.position.set(s.x, 0.03, s.z)
      pad.rotation.x = Math.PI / 2
      pad.material = this.lotPadMat
      pad.isPickable = false
    }
  }

  private addSpruce(parent: TransformNode, dx: number, dz: number, height: number) {
    const trunk = MeshBuilder.CreateCylinder('tr', { diameter: 0.24, height: height * 0.4 }, this.scene)
    trunk.position.set(dx, height * 0.2, dz)
    this.paint(trunk, '#5c402c')
    trunk.parent = parent
    const cone = MeshBuilder.CreateCylinder('cn', { diameterTop: 0, diameterBottom: height * 0.56, height: height * 0.85, tessellation: 7 }, this.scene)
    cone.position.set(dx, height * 0.68, dz)
    cone.material = this.pineMat
    cone.isPickable = false
    cone.parent = parent
  }

  private buildWoodlots() {
    for (const w of [westPineSite, eastWoodsSite]) {
      const node = new TransformNode('woodlot' + w, this.scene)
      const s = seigSites[w]
      node.position.set(s.x, 0, s.z)
      for (const [dx, dz, h] of [
        [-0.85, 0.45, 2.3], [0.45, 0.65, 2.5], [0.95, -0.35, 2.1], [-0.45, -0.55, 2.2], [0.05, 0.05, 2.6],
      ]) {
        this.addSpruce(node, dx, dz, h)
      }
      this.woodTrees.set(w, node)
    }
  }

  private buildPeople() {
    const tunicColors = ['#244c3c', '#8b5128', '#3c5e8a', '#9c4034', '#7a6128', '#426b6b']
    for (let i = 0; i < 6; i++) {
      const root = new TransformNode('settler' + i, this.scene)
      const body = MeshBuilder.CreateCylinder('body' + i, { diameterTop: 0.26, diameterBottom: 0.42, height: 0.72, tessellation: 8 }, this.scene)
      body.position.y = 0.42
      this.paint(body, tunicColors[i])
      body.parent = root
      const head = MeshBuilder.CreateSphere('head' + i, { diameter: 0.3, segments: 8 }, this.scene)
      head.position.y = 0.92
      this.paint(head, '#f0cda8')
      head.parent = root

      // Towed wooden sled (shown during winter ice runs!)
      const sled = new TransformNode('sled' + i, this.scene)
      sled.position.set(0, 0.06, -0.78)
      sled.parent = root
      const deck = MeshBuilder.CreateBox('sledDeck' + i, { width: 0.62, height: 0.12, depth: 0.92 }, this.scene)
      deck.position.y = 0.12
      this.paint(deck, '#7c5332')
      deck.parent = sled
      for (const rx of [-0.26, 0.26]) {
        const runner = MeshBuilder.CreateBox('run' + i + rx, { width: 0.07, height: 0.1, depth: 1.08 }, this.scene)
        runner.position.set(rx, 0.04, 0)
        this.paint(runner, '#3f454a')
        runner.parent = sled
      }
      const stoneCargo = MeshBuilder.CreateBox('stoneLoad' + i, { width: 0.48, height: 0.34, depth: 0.62 }, this.scene)
      stoneCargo.position.y = 0.34
      this.paint(stoneCargo, '#7b8792')
      stoneCargo.parent = sled
      const logCargo = MeshBuilder.CreateCylinder('logLoad' + i, { diameter: 0.36, height: 0.78, tessellation: 7 }, this.scene)
      logCargo.rotation.x = Math.PI / 2
      logCargo.position.y = 0.32
      this.paint(logCargo, '#6a472b')
      logCargo.parent = sled
      sled.setEnabled(false)

      root.setEnabled(false)
      this.people.push({ root, sled, stoneCargo, logCargo })
    }
  }

  private buildSmoke() {
    const mat = this.makeMat('smoke', '#f2f3f5')
    mat.alpha = 0.55
    for (let i = 0; i < 6; i++) {
      const puff = MeshBuilder.CreateSphere('puff' + i, { diameter: 0.36, segments: 6 }, this.scene)
      puff.material = mat
      puff.isPickable = false
      puff.setEnabled(false)
      this.smoke.push({ mesh: puff, phase: i * 1.1 })
    }
  }

  private createFamilyMesh(id: FamilyId, at: number, cold: boolean): TransformNode {
    const node = new TransformNode(`fam_${id}_${at}`, this.scene)
    const s = seigSites[at]
    node.position.set(s.x, 0, s.z)

    // Base New France habitant cottage
    const wallHex = id === 'bakers' ? '#efe7d2' : id === 'voyageurs' ? '#9e6c45' : id === 'millers' ? '#b8a991' : '#966e49'
    const roofHex = id === 'voyageurs' ? '#6c2d25' : id === 'carpenters' ? '#3a4f3d' : '#4a3a30'
    const walls = MeshBuilder.CreateBox('w', { width: 1.55, height: 0.96, depth: 1.25 }, this.scene)
    walls.position.y = 0.48
    this.paint(walls, wallHex)
    walls.parent = node

    const roof = MeshBuilder.CreateCylinder('r', { diameterTop: 0, diameterBottom: 2.15, height: 0.85, tessellation: 4 }, this.scene)
    roof.position.y = 1.38
    roof.rotation.y = Math.PI / 4
    this.paint(roof, roofHex)
    roof.parent = node

    const chimney = MeshBuilder.CreateBox('ch', { width: 0.32, height: 1.15, depth: 0.32 }, this.scene)
    chimney.position.set(0.45, 1.32, 0.25)
    this.paint(chimney, '#7a7b78')
    chimney.parent = node

    const win = MeshBuilder.CreateBox('win', { width: 0.36, height: 0.32, depth: 0.08 }, this.scene)
    win.position.set(-0.25, 0.56, -0.64)
    win.material = cold ? this.coldWindowMat : this.windowMat
    win.isPickable = false
    win.parent = node

    // Unmistakable craft silhouette prop beside each cottage!
    if (id === 'carpenters') {
      // Leaning sawn board stack & timber trestle
      const stack = MeshBuilder.CreateBox('planks', { width: 0.7, height: 0.44, depth: 0.92 }, this.scene)
      stack.position.set(-1.12, 0.22, -0.15)
      this.paint(stack, '#e0c28b')
      stack.parent = node
      const log = MeshBuilder.CreateCylinder('beam', { diameter: 0.24, height: 1.15, tessellation: 6 }, this.scene)
      log.position.set(-1.12, 0.56, -0.15)
      log.rotation.x = Math.PI / 2
      this.paint(log, '#6c492d')
      log.parent = node
    } else if (id === 'millers') {
      // Turning spoked wooden waterwheel on the east flank (Sault-style axle & spokes)
      const wheelRoot = new TransformNode('wheelRoot_' + at, this.scene)
      wheelRoot.position.set(0.96, 0.62, 0)
      wheelRoot.parent = node
      const rim = MeshBuilder.CreateTorus('wheelRim', { diameter: 1.06, thickness: 0.14, tessellation: 14 }, this.scene)
      rim.rotation.y = Math.PI / 2
      this.paint(rim, '#6e492a')
      rim.parent = wheelRoot
      const axle = MeshBuilder.CreateCylinder('wheelAxle', { diameter: 0.16, height: 0.44, tessellation: 8 }, this.scene)
      axle.rotation.z = Math.PI / 2
      this.paint(axle, '#4c331d')
      axle.parent = wheelRoot
      for (let sp = 0; sp < 4; sp++) {
        const spoke = MeshBuilder.CreateBox('spoke' + sp, { width: 0.08, height: 0.96, depth: 0.09 }, this.scene)
        spoke.rotation.x = (sp * Math.PI) / 4
        this.paint(spoke, '#7b5533')
        spoke.parent = wheelRoot
      }
      this.wheels.push(wheelRoot)
      const stone = MeshBuilder.CreateCylinder('mstone', { diameter: 0.66, height: 0.18, tessellation: 12 }, this.scene)
      stone.position.set(-1.05, 0.34, -0.35)
      stone.rotation.z = 0.5
      this.paint(stone, '#d8d5c9')
      stone.parent = node
    } else if (id === 'bakers') {
      // Whitewashed outdoor clay dome oven with glowing ember mouth
      const base = MeshBuilder.CreateBox('obase', { width: 0.85, height: 0.42, depth: 0.82 }, this.scene)
      base.position.set(-1.12, 0.21, -0.15)
      this.paint(base, '#827c72')
      base.parent = node
      const dome = MeshBuilder.CreateSphere('odome', { diameter: 0.82, segments: 10 }, this.scene)
      dome.position.set(-1.12, 0.58, -0.15)
      this.paint(dome, '#e6d8be')
      dome.parent = node
      const glow = MeshBuilder.CreateBox('oglow', { width: 0.28, height: 0.24, depth: 0.12 }, this.scene)
      glow.position.set(-1.12, 0.52, -0.54)
      this.paint(glow, '#ff9830', '#ff6d14')
      glow.parent = node
    } else if (id === 'voyageurs') {
      // Upturned crimson-ochre birchbark canoe on sawhorses by the door
      const canoe = MeshBuilder.CreateCylinder('canoe', { diameterTop: 0.12, diameterBottom: 0.48, height: 1.55, tessellation: 8 }, this.scene)
      canoe.position.set(-1.12, 0.44, -0.12)
      canoe.rotation.z = Math.PI / 2
      canoe.rotation.y = 0.2
      this.paint(canoe, '#c75436')
      canoe.parent = node
      const snowSled = MeshBuilder.CreateBox('vSled', { width: 0.58, height: 0.14, depth: 0.92 }, this.scene)
      snowSled.position.set(1.06, 0.12, -0.35)
      this.paint(snowSled, '#7c5332')
      snowSled.parent = node
    }
    return node
  }

  private createBuildingMesh(b: SeigBuilding, at: number): TransformNode {
    const node = new TransformNode(`bld_${b}_${at}`, this.scene)
    const s = seigSites[at]
    node.position.set(s.x, 0, s.z)

    if (b === 'crossing') {
      // Arched Stone Crossing spanning the St. Lawrence!
      const deck = MeshBuilder.CreateBox('bridgeDeck', { width: 1.65, height: 0.34, depth: 5.7 }, this.scene)
      deck.position.set(0, 0.26, 2.75)
      this.paint(deck, '#8e928f')
      deck.parent = node
      for (const side of [-0.74, 0.74]) {
        const rail = MeshBuilder.CreateBox('rail' + side, { width: 0.16, height: 0.36, depth: 5.7 }, this.scene)
        rail.position.set(side, 0.54, 2.75)
        this.paint(rail, '#707472')
        rail.parent = node
      }
      for (const pz of [0.8, 2.75, 4.7]) {
        const arch = MeshBuilder.CreateBox('pier' + pz, { width: 1.85, height: 0.72, depth: 0.55 }, this.scene)
        arch.position.set(0, -0.04, pz)
        this.paint(arch, '#676c6a')
        arch.parent = node
        const lantern = MeshBuilder.CreateSphere('clant' + pz, { diameter: 0.24, segments: 6 }, this.scene)
        lantern.position.set(0.76, 0.88, pz)
        this.paint(lantern, '#ffd876', '#ffaa28')
        lantern.parent = node
      }
      return node
    }
    if (b === 'field') {
      for (let r = -2; r <= 2; r++) {
        const row = MeshBuilder.CreateBox('wheat' + r, { width: 1.85, height: 0.34, depth: 0.24 }, this.scene)
        row.position.set(0, 0.18, r * 0.34)
        this.paint(row, '#ddb854')
        row.parent = node
      }
      return node
    }
    if (b === 'pier') {
      const dock = MeshBuilder.CreateBox('pierDeck', { width: 1.2, height: 0.2, depth: 1.9 }, this.scene)
      dock.position.set(0, 0.1, 0.75)
      this.paint(dock, '#8b6643')
      dock.parent = node
      const hut = MeshBuilder.CreateBox('pierHut', { width: 0.82, height: 0.65, depth: 0.75 }, this.scene)
      hut.position.set(0, 0.42, -0.1)
      this.paint(hut, '#7e5a3b')
      hut.parent = node
      return node
    }
    if (b === 'yard') {
      const shed = MeshBuilder.CreateBox('yardShed', { width: 1.35, height: 0.72, depth: 1.0 }, this.scene)
      shed.position.set(0, 0.36, -0.45)
      this.paint(shed, '#8b6340')
      shed.parent = node
      const logs = MeshBuilder.CreateBox('yardLogs', { width: 0.9, height: 0.4, depth: 0.6 }, this.scene)
      logs.position.set(0.85, 0.2, -0.4)
      this.paint(logs, '#684528')
      logs.parent = node
      return node
    }
    if (b === 'sawmill') {
      const mill = MeshBuilder.CreateBox('sawBox', { width: 1.5, height: 0.85, depth: 1.1 }, this.scene)
      mill.position.y = 0.44
      this.paint(mill, '#966d46')
      mill.parent = node
      const roof = MeshBuilder.CreateBox('sawRoof', { width: 1.75, height: 0.22, depth: 1.35 }, this.scene)
      roof.position.y = 0.96
      this.paint(roof, '#4d3a2c')
      roof.parent = node
      const boards = MeshBuilder.CreateBox('sawBoards', { width: 0.65, height: 0.42, depth: 0.85 }, this.scene)
      boards.position.set(-1.05, 0.22, 0)
      this.paint(boards, '#e5ca93')
      boards.parent = node
      return node
    }
    // Clay oven
    const base = MeshBuilder.CreateBox('ovenBase', { width: 1.05, height: 0.48, depth: 1.0 }, this.scene)
    base.position.y = 0.24
    this.paint(base, '#827c72')
    base.parent = node
    const dome = MeshBuilder.CreateSphere('ovenDome', { diameter: 1.0, segments: 10 }, this.scene)
    dome.position.y = 0.68
    this.paint(dome, '#e6d8be')
    dome.parent = node
    return node
  }

  private syncPlots(g: SeigGame) {
    const cold = g.cold > 0
    if (cold !== this.lastCold) {
      this.lastCold = cold
      for (const [, node] of this.plotNodes) node.dispose()
      this.plotNodes.clear()
      this.wheels = []
    }
    const desired = new Set<string>()
    for (let i = 0; i < seigSites.length; i++) {
      const p = g.plots[i]
      if (p.family) {
        const key = `f:${i}:${p.family}`
        desired.add(key)
        if (!this.plotNodes.has(key)) this.plotNodes.set(key, this.createFamilyMesh(p.family, i, cold))
      } else if (p.building) {
        const key = `b:${i}:${p.building}`
        desired.add(key)
        if (!this.plotNodes.has(key)) this.plotNodes.set(key, this.createBuildingMesh(p.building, i))
      }
    }
    for (const [k, node] of [...this.plotNodes]) {
      if (!desired.has(k)) {
        node.dispose()
        this.plotNodes.delete(k)
      }
    }
    // Standing woods visibility
    for (const w of [westPineSite, eastWoodsSite]) {
      const node = this.woodTrees.get(w)
      if (!node) continue
      const standing = seigHasStandingWood(g, w)
      node.setEnabled(standing)
      if (standing) {
        const ratio = Math.max(0.45, g.plots[w].stock / woodStock)
        node.scaling.set(1, ratio, 1)
      }
    }
  }

  private attachControls() {
    const locate = (e: PointerEvent) => {
      // Tree pins sit above their plot. Prefer the visible marker over
      // a neighboring plot whose ground happens to be under that marker.
      const pin = (e.target as Element).closest<HTMLElement>('[data-site]')
      if (pin && !pin.classList.contains('quiet')) {
        const r = pin.getBoundingClientRect()
        if (Math.hypot(e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2) < 16) {
          return Number(pin.dataset.site)
        }
      }
      const rect = this.canvas.getBoundingClientRect()
      const tx = e.clientX - rect.left
      const ty = e.clientY - rect.top
      let best = -1
      let bestDist = 44
      for (let i = 0; i < seigSites.length; i++) {
        const p = this.project(seigSites[i], 0.5)
        const d = Math.hypot(p.x - tx, p.y - ty)
        if (d < bestDist) {
          best = i
          bestDist = d
        }
      }
      return best
    }
    mapGestures(this.canvas.parentElement!, {
      locate,
      hover: () => {},
      select: site => {
        if (site >= 0) this.onSelect(site)
      },
      pan: (dx, dy) => {
        const w = this.canvas.clientWidth || 402
        const h = this.canvas.clientHeight || 500
        const spanX = (this.camera.orthoRight ?? 10) - (this.camera.orthoLeft ?? -10)
        const spanY = (this.camera.orthoTop ?? 10) - (this.camera.orthoBottom ?? -10)
        const t = this.camera.target
        t.x = Math.max(-10, Math.min(10, t.x - (dx / w) * spanX))
        t.z = Math.max(-7.5, Math.min(6.5, t.z + (dy / h) * spanY))
      },
      scale: factor => this.scale(factor),
    })
  }

  private resize() {
    this.resizePending = false
    this.engine.resize()
    this.applyZoom()
  }

  home() {
    this.zoom = 1
    this.camera.target.set(0.2, 0, -0.2)
    this.applyZoom()
  }

  celebrate() {
    // Frame both settled cottages and the lantern-lit Stone Crossing cleanly on phone & desktop.
    this.zoom = 0.84
    this.camera.target.set(0.1, 0, -0.3)
    this.applyZoom()
  }

  scale(factor: number, _cx?: number, _cy?: number) {
    this.zoom = Math.max(this.minZoom, Math.min(this.maxZoom, this.zoom * factor))
    this.applyZoom()
  }

  private applyZoom() {
    const w = this.canvas.clientWidth || 402
    const h = this.canvas.clientHeight || 500
    const aspect = w / h
    const halfH = (aspect < 0.85 ? 12.2 : 9.0) / this.zoom
    const halfW = halfH * aspect
    this.camera.orthoLeft = -halfW
    this.camera.orthoRight = halfW
    this.camera.orthoTop = halfH
    this.camera.orthoBottom = -halfH
  }

  project(site: { x: number; z: number }, y = 0.6) {
    return projectWorldPoint(this.scene, this.camera, this.canvas, site.x, y, site.z)
  }

  render(g: SeigGame, part: number) {
    if (this.resizePending) this.resize()
    const season = seigSeason(g)
    const frozen = seigFrozen(g)
    if (season !== this.lastSeason) {
      this.lastSeason = season
      this.scene.clearColor = skyColors[season]
      this.grassMat.diffuseColor = Color3.FromHexString(grassColors[season])
      this.farGrassMat.diffuseColor = Color3.FromHexString(farGrassColors[season])
      this.lotPadMat.diffuseColor = Color3.FromHexString(lotPadColors[season])
      this.pineMat.diffuseColor = Color3.FromHexString(pineColors[season])
      this.waterMat.diffuseColor = Color3.FromHexString(waterColors[season])
      this.hemi.intensity = season === 3 ? 0.64 : 0.85
      this.sun.intensity = season === 3 ? 0.56 : 0.88
      this.iceRoad.setEnabled(frozen)
      for (const gl of this.glints) gl.setEnabled(!frozen)
    }

    this.syncPlots(g)

    const now = performance.now() / 1000
    const animate = !this.reducedMotion.matches

    // Shimmer water glints in warm seasons
    if (!frozen && animate) {
      for (let i = 0; i < this.glints.length; i++) {
        this.glints[i].position.x = -11 + ((i * 1.65 + now * 0.45) % 22)
      }
    }

    // Spin Miller waterwheels when warm or working
    if (animate && !frozen) {
      for (const w of this.wheels) w.rotation.x = now * 1.8
    }

    // Focus marker on selected or previewed site
    const markAt = this.previewSite >= 0 ? this.previewSite : this.selected
    if (markAt >= 0) {
      const s = seigSites[markAt]
      this.focusMarker.position.set(s.x, 0.12, s.z)
      this.focusMarker.setEnabled(true)
    } else {
      this.focusMarker.setEnabled(false)
    }

    // 3D glowing wish-link beam between previewed lot and qualifying feature!
    if (this.previewSite >= 0 && this.previewLinkTo >= 0) {
      const a = seigSites[this.previewSite]
      const b = seigSites[this.previewLinkTo]
      if (this.previewSite === this.previewLinkTo) {
        this.linkBar.setEnabled(false)
        this.linkRing.position.set(a.x, 0.14, a.z)
        this.linkRing.setEnabled(true)
      } else {
        const len = Math.hypot(b.x - a.x, b.z - a.z)
        this.linkBar.scaling.z = len
        this.linkBar.position.set((a.x + b.x) / 2, 0.25, (a.z + b.z) / 2)
        this.linkBar.rotation.y = Math.atan2(b.x - a.x, b.z - a.z)
        this.linkBar.setEnabled(true)
        this.linkRing.position.set(b.x, 0.14, b.z)
        this.linkRing.setEnabled(true)
      }
    } else {
      this.linkBar.setEnabled(false)
      this.linkRing.setEnabled(false)
    }

    // Position villagers along real paths (lamp-lit ice tracks or Stone Crossing!)
    const pop = seigPopulation(g)
    const home = seigSites[hearthSite]
    const bridgeBuilt = seigCrossingBuilt(g)

    const samplePath = (pts: [number, number][], frac: number) => {
      const segs: number[] = []
      let total = 0
      for (let k = 0; k < pts.length - 1; k++) {
        const d = Math.hypot(pts[k + 1][0] - pts[k][0], pts[k + 1][1] - pts[k][1])
        segs.push(d)
        total += d
      }
      let target = Math.max(0, Math.min(1, frac)) * total
      for (let k = 0; k < segs.length; k++) {
        if (target <= segs[k] || k === segs.length - 1) {
          const t = segs[k] > 0 ? target / segs[k] : 0
          const x = pts[k][0] + (pts[k + 1][0] - pts[k][0]) * t
          const z = pts[k][1] + (pts[k + 1][1] - pts[k][1]) * t
          return { x, z, dx: pts[k + 1][0] - pts[k][0], dz: pts[k + 1][1] - pts[k][1] }
        }
        target -= segs[k]
      }
      return { x: pts[0][0], z: pts[0][1], dx: 0, dz: 1 }
    }

    for (let i = 0; i < this.people.length; i++) {
      const p = this.people[i]
      if (i >= pop) {
        p.root.setEnabled(false)
        continue
      }
      p.root.setEnabled(true)
      if (this.gathering && bridgeBuilt) {
        // Populate the finished Stone Crossing during First Thaw celebration!
        p.sled.setEnabled(false)
        const spots: [number, number, number][] = [
          [-0.35, 1.0, 0.2],
          [0.35, 1.9, -0.3],
          [-0.25, 2.8, 0.3],
          [0.3, 3.6, -0.2],
          [-0.8, -2.5, 0.1],
          [0.9, -2.6, -0.1],
        ]
        const [bx, bz, rot] = spots[i % spots.length]
        const sway = animate ? Math.sin(now * 1.4 + i) * 0.15 : 0
        p.root.position.set(bx, bz > -0.4 && bz < 4.5 ? 0.38 : 0, bz + sway)
        p.root.rotation.y = rot
        continue
      }
      const job = g.jobs.find(j => j.id === i)
      if (job) {
        const dest = seigSites[job.at]
        const age = job.age + part
        let frac = 0
        let returning = false
        if (age < job.walk) {
          frac = age / Math.max(1, job.walk)
        } else if (age < job.walk + job.work) {
          frac = 1
        } else {
          returning = true
          frac = 1 - Math.min(1, (age - job.walk - job.work) / Math.max(1, job.walk))
        }
        const isFar = job.at === farStoneSite || job.at === farWoodsSite
        let pts: [number, number][]
        if (isFar && bridgeBuilt) {
          pts = [
            [home.x, home.z],
            [0, -0.6],
            [0, 4.4],
            [dest.x, dest.z - 0.5],
          ]
        } else if (isFar) {
          // Follow the exact lantern-lit forked winter ice highway!
          pts = [
            [home.x, home.z],
            [0, -0.6],
            [dest.x, dest.z - 0.6],
          ]
        } else {
          pts = [
            [home.x, home.z],
            [dest.x, dest.z],
          ]
        }
        const pos = samplePath(pts, frac)
        const onBridge = isFar && bridgeBuilt && pos.z > -0.5 && pos.z < 4.45
        p.root.position.set(pos.x, onBridge ? 0.38 : 0, pos.z)
        p.root.rotation.y = Math.atan2(returning ? -pos.dx : pos.dx, returning ? -pos.dz : pos.dz)

        const showSled = !!job.sled && !bridgeBuilt
        p.sled.setEnabled(showSled)
        if (showSled) {
          p.stoneCargo.setEnabled(returning && !!job.gain.stone)
          p.logCargo.setEnabled(returning && !!job.gain.logs)
        }
      } else {
        p.sled.setEnabled(false)
        const angle = (i / Math.max(1, pop)) * Math.PI * 2 + 0.5
        p.root.position.set(home.x + Math.cos(angle) * 1.4, 0, home.z + Math.sin(angle) * 1.1)
        p.root.rotation.y = 0
      }
    }

    // Gentle chimney smoke over hearth + warm settled cottages
    const smokeSites = [hearthSite, ...g.families.map(id => g.plots.findIndex(pl => pl.family === id)).filter(idx => idx >= 0)]
    for (let i = 0; i < this.smoke.length; i++) {
      const puff = this.smoke[i]
      if (!animate || g.cold > 0 || i >= smokeSites.length * 2) {
        puff.mesh.setEnabled(false)
        continue
      }
      const site = seigSites[smokeSites[i % smokeSites.length]]
      const cycle = (now * 0.45 + puff.phase) % 1
      puff.mesh.setEnabled(true)
      puff.mesh.position.set(site.x + 0.45 + cycle * 0.4, 1.9 + cycle * 1.25, site.z + 0.25)
      const sc = 0.6 + cycle * 0.8
      puff.mesh.scaling.set(sc, sc, sc)
    }

    // Restore normal seasonal lighting immediately when leaving the First Thaw dusk scene!
    this.sun.intensity = this.gathering ? 0.62 : season === 3 ? 0.56 : 0.88

    this.scene.render()
  }

  dispose() {
    this.engine.dispose()
  }
}
