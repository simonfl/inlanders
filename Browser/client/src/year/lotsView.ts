import { mapGestures } from './mapGestures.ts'
import { rapidsRiver } from './rapidsRiver.ts'
import { createFocusMarker, createOverlook, mergeNode, paintMesh, projectWorldPoint } from './sceneBase.ts'
import type { Engine } from '@babylonjs/core/Engines/engine'
import type { Scene } from '@babylonjs/core/scene'
import type { ArcRotateCamera } from '@babylonjs/core/Cameras/arcRotateCamera'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color'
import type { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight'
import type { DirectionalLight } from '@babylonjs/core/Lights/directionalLight'
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import {
  approach, bridgeDeck, castOff, coastWalk, convoyWalk, dockArrival, followApproach, granaryTrip, headlandShoreZ, landingSpot,
  paddleStroke, pointFork, portage, rapidsApproach, rapidsShoreZ, terraceRoad, terraceShoreZ,
} from './coast.ts'
import { islandVisitJob } from './rapids.ts'
import {
  headlandSites,
  hearthLot,
  isStandingWood,
  lotBeds,
  lotBridgeBuilt,
  lotBusy,
  lotDist,
  lotFrozen,
  lotHallSite,
  lotHasWaterPower,
  lotPrice,
  lotSeason,
  lotSites,
  rapidsChuteLot,
  rapidsLandingLot,
  rapidsSites,
  rapidsSpanLot,
  type LotGame,
  type LotJob,
  type LotMap,
  type LotPoint,
  type LotResource,
  type LotSite,
} from './longLots.ts'

const rand = (i: number) => Math.abs(Math.sin(i * 478.13 + 16.7) * 1943.88) % 1
const leaf = ['#7fa860', '#709040', '#cf7735', '#95b2ae']
const grass = ['#a7bc76', '#b0b565', '#c8a35e', '#ebf2f5']
const spruce = ['#316552', '#2a5c4c', '#3c634f', '#426e72']
const shadowTone = ['#7c6842', '#7c6842', '#78623d', '#9bb0be']
const seasonSky = [
  Color4.FromHexString('#70a6abff'),
  Color4.FromHexString('#5898aaff'),
  Color4.FromHexString('#8998a2ff'),
  Color4.FromHexString('#93b2c4ff'),
]
const gatheringSky = Color4.FromHexString('#2f4d5bff')
const cargoColor: Record<LotResource, string> = {
  food: '#8ecac1',
  logs: '#7c4f2d',
  grain: '#f0c453',
  planks: '#ebd09e',
  stone: '#8a939c',
}
const clay = '#ae4e33'
const timber = '#734830'
const straw = '#edc37a'
const amber = '#ffc455'

// Both the miller and the last carrier at the quay take the weight on
// the same shoulder. Use the actor's final pose, including steps and deck.
function shoulderSpot(person: TransformNode) {
  const yaw = person.rotation.y
  const { x, y, z } = person.position
  return { x: x + 0.38 * Math.cos(yaw), y: y + 0.95, z: z - 0.38 * Math.sin(yaw), yaw }
}

export class LotsView {
  engine: Engine
  scene: Scene
  camera: ArcRotateCamera
  mats = new Map<string, StandardMaterial>()
  ground?: TransformNode
  plots: TransformNode[] = []
  keys: string[] = []
  actors: TransformNode[] = []
  barge: TransformNode
  private tradeLoad: TransformNode
  private tradeReturn: TransformNode
  private skiff?: ReturnType<LotsView['buildSkiff']>
  islandWaiting = false
  private convoyRig?: ReturnType<LotsView['buildConvoy']>
  private millLoad?: ReturnType<LotsView['buildMillLoad']>
  private waterwheel?: TransformNode
  private lastWheelFrame = 0
  private foam: Mesh[] = []
  private launchedAt = -Infinity
  smoke: Mesh[] = []
  glints: Mesh[] = []
  lights: Mesh[] = []
  private ripples: Mesh[] = []
  private blades: TransformNode[] = []
  private ovenGlows: Mesh[] = []
  private hearthFlame!: Mesh
  private tackle: { root: TransformNode; rod: Mesh; line: Mesh }[] = []
  private cargoMats = new Map<LotResource, StandardMaterial>()
  private ringMat!: StandardMaterial
  marker: Mesh
  radiusRing: Mesh
  private crowns = new Map<TransformNode, TransformNode>()
  private builtAt = new Map<TransformNode, number>()
  private previousStages: string[] = []
  private sun: DirectionalLight
  private sky: HemisphericLight
  private readonly reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
  private get motion() {
    return !this.reducedMotion.matches
  }
  colors = -1
  selected = -1
  hover = -1
  previewRadius = 0
  onSelect: (site: number) => void = () => {}
  gathering = false
  partyStart = 0
  private state?: LotGame
  private dirty = true
  private overview?: { target: Vector3; zoom: number }
  zoom = 1
  public readonly headland: boolean
  public readonly rapids: boolean
  private readonly mapMode: LotMap | false
  private readonly sites: LotSite[]
  private readonly paths: LotPoint[][]
  private lanes?: TransformNode
  private laneKey = -1

  private shoreZ(x: number) {
    return this.rapids ? rapidsShoreZ(x) : this.headland ? headlandShoreZ(x) : terraceShoreZ(x)
  }

  constructor(
    public canvas: HTMLCanvasElement,
    mode: boolean | LotMap = false
  ) {
    this.mapMode = mode === true ? 'headland' : mode || false
    this.headland = this.mapMode === 'headland'
    this.rapids = this.mapMode === 'rapids'
    this.sites = this.rapids ? rapidsSites : this.headland ? headlandSites : lotSites
    this.paths = this.sites.map(site => (this.rapids ? rapidsApproach(site, false) : approach(site, this.headland)))
    const stage = createOverlook(
      canvas,
      new Vector3(0, 0, this.rapids ? 1.15 : this.headland ? 0.85 : 1.6),
      '#74a5a9ff',
      () => { this.dirty = true },
      { alpha: -Math.PI * 0.5, radius: 52 }
    )
    this.engine = stage.engine
    this.scene = stage.scene
    this.camera = stage.camera
    this.sky = stage.sky
    this.sky.intensity = 0.75
    this.sky.groundColor = Color3.FromHexString('#c6997a')
    this.sun = stage.sun
    this.sun.direction.set(-0.55, -1, 0.65)
    this.sun.intensity = 0.64

    this.marker = createFocusMarker(this.scene, 3.1, 0.12, 44)

    // Subtle spatial radius ring when selecting/previewing a Granary or Wood yard!
    this.radiusRing = MeshBuilder.CreateTorus('Influence ring', { diameter: 1, thickness: 0.018, tessellation: 64 }, this.scene)
    const ringMat = (this.ringMat = new StandardMaterial('RingMat', this.scene))
    ringMat.diffuseColor = Color3.FromHexString('#ffe083')
    ringMat.emissiveColor = Color3.FromHexString('#ffca52')
    ringMat.alpha = 0.72
    this.radiusRing.material = ringMat
    this.radiusRing.setEnabled(false)

    // Pre-build shared cargo materials so workers visibly carry fish, wheat, planks, stone, or logs.
    for (const [key, hex] of Object.entries(cargoColor) as [LotResource, string][]) {
      const mat = new StandardMaterial('cargo-' + key, this.scene)
      mat.diffuseColor = Color3.FromHexString(hex)
      mat.specularColor.set(0, 0, 0)
      this.cargoMats.set(key, mat)
    }

    // Keep outgoing and incoming loads separate so the exchange is visible on the water.
    this.barge = new TransformNode('River barge', this.scene)
    this.box(this.barge, 0, 0.16, 0, 3.1, 0.42, 1.15, '#7e4d2e')
    for (const side of [-1, 1]) this.box(this.barge, 0, 0.4, side * 0.5, 3.24, 0.14, 0.1, '#e1ad66')
    this.box(this.barge, -1.12, 0.72, 0, 0.1, 0.75, 0.1, timber)
    this.ball(this.barge, -1.12, 1.1, 0, 0.23, 0.32, 0.23, amber)
    this.merge(this.barge)
    this.tradeLoad = new TransformNode('Goods for the barge', this.scene)
    this.tradeReturn = new TransformNode('Goods brought home', this.scene)
    for (let i = 0; i < 3; i++) {
      this.box(this.tradeLoad, i * 0.68 - 0.48, 0.6, 0, 0.59, 0.5, 0.83, '#db9d52')
      this.box(this.tradeLoad, i * 0.68 - 0.48, 0.61, 0, 0.13, 0.52, 0.86, '#895e41')
      this.cone(this.tradeReturn, i * 0.68 - 0.48, 0.6, 0, 0.68, 0.58, i === 1 ? straw : clay, 0.54)
    }
    for (const cargo of [this.tradeLoad, this.tradeReturn]) {
      this.merge(cargo)
      cargo.parent = this.barge
    }
    this.barge.setEnabled(false)
    if (this.headland || this.rapids) this.skiff = this.buildSkiff()
    if (this.rapids) {
      this.convoyRig = this.buildConvoy()
      this.millLoad = this.buildMillLoad()
      this.waterwheel = this.buildWaterwheel()
    }

    for (let i = 0; i < 12; i++) this.actors.push(this.person(i))

    const air = new TransformNode('River air', this.scene)
    for (let i = 0; i < 12 * 5; i++) this.smoke.push(this.ball(air, 0, 0, 0, 0.28, 0.26, 0.24, '#fff6e4'))
    for (let i = 0; i < 28; i++) this.glints.push(this.box(air, 0, 0, 0, 0.72, 0.024, 0.09, '#b8ede7'))
    if (this.rapids) {
      for (let i = 0; i < 16; i++) {
        const f = this.box(air, 0, 0, 0, 0.65, 0.06, 0.22, '#e6faf7')
        f.setEnabled(false)
        this.foam.push(f)
      }
    }
    for (let i = 0; i < 8; i++) {
      const halo = MeshBuilder.CreateSphere('Glow', { diameterX: 1.45, diameterY: 0.72, diameterZ: 1.45, segments: 10 }, this.scene)
      this.lights.push(this.paint(halo, air, 0, 0, 0, amber))
    }

    // Animated campfire flame, tucked spinning sawmill blades, pulsing oven fireboxes, water ripples & fishing rods.
    this.hearthFlame = this.cone(air, 0, 0, 0, 0.62, 0.84, '#ff8936', 0.04)
    this.hearthFlame.setEnabled(false)
    for (let i = 0; i < 4; i++) {
      const mount = new TransformNode('Saw blade mount', this.scene)
      mount.parent = air
      const rotor = new TransformNode('Saw blade rotor', this.scene)
      rotor.parent = mount
      mount.rotation.x = Math.PI / 2
      this.cone(rotor, 0, 0, 0, 0.58, 0.06, '#a5afb1', 0.58)
      this.box(rotor, 0, 0, 0, 0.54, 0.075, 0.07, '#5c666a')
      this.cone(rotor, 0, 0, 0, 0.16, 0.09, '#444a4d', 0.16)
      this.merge(rotor)
      mount.setEnabled(false)
      this.blades.push(mount)
      const glow = this.ball(air, 0, 0, 0, 0.56, 0.36, 0.22, '#ff8936')
      glow.setEnabled(false)
      this.ovenGlows.push(glow)
    }
    const rippleMat = new StandardMaterial('WaterRipple', this.scene)
    rippleMat.diffuseColor = Color3.FromHexString('#bce8e2')
    rippleMat.emissiveColor = Color3.FromHexString('#7bc5be')
    rippleMat.specularColor.set(0, 0, 0)
    for (let i = 0; i < 6; i++) {
      const ring = MeshBuilder.CreateTorus('Shore ripple', { diameter: 2.15, thickness: 0.045, tessellation: 32 }, this.scene)
      ring.material = rippleMat
      ring.parent = air
      ring.isPickable = false
      ring.setEnabled(false)
      this.ripples.push(ring)
    }
    for (let i = 0; i < 4; i++) {
      const root = new TransformNode('Fishing tackle', this.scene)
      root.parent = air
      const rod = this.box(root, 0, 1.05, 0.68, 0.055, 0.055, 1.58, '#8d5b34')
      const line = this.box(root, 0, 0.6, 1.42, 0.024, 1.2, 0.024, '#e6f7f4')
      root.setEnabled(false)
      this.tackle.push({ root, rod, line })
    }

    this.resize()
    this.inputs()
  }

  resize() {
    const { clientWidth: width, clientHeight: height } = this.canvas
    if (!width || !height) return
    this.dirty = false
    this.engine.setSize(
      Math.max(1, Math.round(width / this.engine.getHardwareScalingLevel())),
      Math.max(1, Math.round(height / this.engine.getHardwareScalingLevel()))
    )
    const a = width / height
    // On phones the tray can grow a second row. Keep the projection anchored
    // to the space above the footer so changing orders reveals or covers water
    // instead of moving all the touch targets. Leave room for the zoom strip.
    const tray = document.getElementById('orders')
    const stacked = !this.gathering && tray && tray.offsetWidth === width
    const frame = stacked ? Math.max(215, height + tray.offsetHeight - 165) : height
    const finale = this.rapids ? Math.max(7.9, 8 * a) : Math.max(7.2, 6.2 * a)
    const w = this.gathering ? finale : Math.max(12.2, 9.6 * width / frame) / this.zoom
    // Reserve the full upstream voyage above the wheel in landscape, too.
    const center = stacked ? frame / 2 + (this.rapids ? 55 : 22)
      : this.gathering && this.rapids ? Math.max(height / 2, 9.6 * width / (2 * w)) : height / 2
    this.camera.orthoLeft = -w
    this.camera.orthoRight = w
    this.camera.orthoTop = 2 * w * center / width
    this.camera.orthoBottom = this.camera.orthoTop - 2 * w / a
    this.camera.getProjectionMatrix(true)
  }

  watch(at: number) {
    const site = this.sites[at]
    this.overview = { target: this.camera.target.clone(), zoom: this.zoom }
    this.camera.target.set(site.x * 0.75, 0, site.z * 0.85)
    this.zoom = 1.65
    this.resize()
  }

  leaveWatch() {
    if (!this.overview) return
    this.camera.target.copyFrom(this.overview.target)
    this.zoom = this.overview.zoom
    this.overview = undefined
    this.resize()
  }

  scale(f: number) {
    this.overview = undefined
    this.zoom = Math.min(2.6, Math.max(0.85, this.zoom * f))
    this.resize()
  }

  home() {
    this.overview = undefined
    this.zoom = 1
    this.camera.target.set(
      this.rapids && this.gathering ? -3.65 : 0,
      0,
      this.rapids ? (this.gathering ? 3.8 : 1.15) : this.headland ? (this.gathering ? -9.1 : 0.85) : 1.6
    )
    this.resize()
  }

  hit(x: number, y: number) {
    const g = this.state
    if (!g) return -1
    const scale = this.canvas.clientWidth / (2 * this.camera.orthoRight!)
    let best = 1
    let found = -1
    this.sites.forEach((s, i) => {
      const b = g.plots[i].building
      const h = b === 'hall' ? 2.6 : s.terrain === 'woods' && !g.plots[i].cleared ? 2.3 : b ? 1.7 : 0.6
      const dock = b === 'pier' || b === 'wharf' ? 1.75 : i === hearthLot && this.headland ? 2.72 : 0
      const low = this.project({ x: s.x, z: s.z - dock }, 0)
      const top = this.project(s, h)
      const dx = (x - low.x) / Math.max(22, scale * 1.65)
      const dy = (y - Math.min(low.y, Math.max(top.y, y))) / Math.max(19, scale * 0.9)
      const score = dx * dx + dy * dy
      if (score < best) {
        best = score
        found = i
      }
    })
    // Tapping a moored boat belongs to its landing, including the bow outside
    // the ordinary building target. A boat sailing by does not claim the river.
    if (found < 0) {
      const aboard = (boat: TransformNode, halfLength: number) => {
        const p = this.project(boat.position, 0.4)
        return Math.abs(x - p.x) <= Math.max(22, scale * halfLength) && Math.abs(y - p.y) <= Math.max(19, scale * 0.85)
      }
      if (this.skiff?.hull.isEnabled() && !this.departing && aboard(this.skiff.hull, 2.1)) return hearthLot
      if (this.convoyRig?.root.isEnabled() && !this.departing && aboard(this.convoyRig.root, 2.1)) return rapidsLandingLot
      if (this.barge.isEnabled() && aboard(this.barge, 1.6)) {
        const wharf = g.plots.findIndex(p => p.building === 'wharf')
        if (wharf >= 0 && !lotBusy(g, wharf)) return wharf
      }
    }
    return found
  }

  inputs() {
    const c = this.canvas
    const locate = (e: PointerEvent) => {
      const pin = (e.target as Element).closest<HTMLElement>('[data-site]')
      if (pin) {
        const r = pin.getBoundingClientRect()
        if (Math.hypot(e.clientX - r.left - 22, e.clientY - r.top - 22) < 16) return Number(pin.dataset.site)
      }
      const rect = c.getBoundingClientRect()
      return this.hit(e.clientX - rect.left, e.clientY - rect.top)
    }
    mapGestures(c.parentElement!, {
      locate,
      hover: site => { this.hover = site },
      select: site => this.onSelect(site),
      scale: factor => this.scale(factor),
      pan: (dx, dy) => {
        this.overview = undefined
        const factor = (2 * this.camera.orthoRight!) / c.clientWidth
        const t = this.camera.target
        t.x = Math.min(10, Math.max(-10, t.x - dx * factor))
        t.z = Math.min(11, Math.max(-7, t.z + (dy * factor) / 0.72))
      }
    })
  }

  project(p: LotPoint, height = 0.25) {
    const y = this.elevation(p.z) + height
    return projectWorldPoint(this.scene, this.camera, this.canvas, p.x, y, p.z)
  }

  private elevation(z: number) {
    if (this.rapids) {
      if (z <= -2.6) return 0
      if (z < -2.1) return (z + 2.6) * 0.28
      if (z <= 0.4) return 0.14
      if (z < 2.6) return 0.14 + ((z - 0.4) / 2.2) * 0.74
      if (z <= 6.1) return 0.88
      if (z < 6.8) return 0.88 + ((z - 6.1) / 0.7) * 0.2
      return 1.08
    }
    if (z <= -2.2) return 0
    if (z < -1.7) return (z + 2.2) * 0.28
    if (z <= 5.8) return 0.14
    if (z < 6.6) return 0.14 + (z - 5.8) * 0.25
    return 0.34
  }

  private paint(m: Mesh, parent: TransformNode, x: number, y: number, z: number, c: string) {
    return paintMesh(this.scene, this.mats, m, parent, x, y, z, c)
  }

  private box(r: TransformNode, x: number, y: number, z: number, w: number, h: number, d: number, c: string) {
    return this.paint(MeshBuilder.CreateBox('b', { width: w, height: h, depth: d }, this.scene), r, x, y, z, c)
  }

  private cone(r: TransformNode, x: number, y: number, z: number, w: number, h: number, c: string, top = 0) {
    return this.paint(
      MeshBuilder.CreateCylinder('c', { diameterBottom: w, diameterTop: top, height: h, tessellation: 8 }, this.scene),
      r,
      x,
      y,
      z,
      c
    )
  }

  private ball(r: TransformNode, x: number, y: number, z: number, w: number, h: number, d: number, c: string) {
    return this.paint(MeshBuilder.CreateSphere('s', { diameterX: w, diameterY: h, diameterZ: d, segments: 2 }, this.scene), r, x, y, z, c)
  }

  private shadow(r: TransformNode, x: number, z: number, w: number, d: number) {
    const shade = shadowTone[Math.max(0, this.colors)] ?? shadowTone[0]
    const disc = MeshBuilder.CreateCylinder('sh', { diameter: 1, height: 0.012, tessellation: 16 }, this.scene)
    this.paint(disc, r, x - 0.1, 0.056, z + 0.12, shade)
    disc.scaling.set(w * 0.88, 1, d * 0.84)
    return disc
  }

  private merge(r: TransformNode) {
    mergeNode(r, this.crowns)
  }

  private buildSkiff() {
    const hull = new TransformNode('Island boat', this.scene)
    const sail = new TransformNode('Canvas', this.scene)
    const provisions = new TransformNode('Sacks and firewood', this.scene)
    const repairs = new TransformNode('Planks and stone', this.scene)
    const wake = new TransformNode('Breaking water', this.scene)
    const ribbon = (node: TransformNode, points: Vector3[][], color: string) =>
      this.paint(MeshBuilder.CreateRibbon('Boat', { pathArray: points, sideOrientation: Mesh.DOUBLESIDE }, this.scene),
        node, 0, 0, 0, color)
    const gunwale = (side: number, height: number, scale: number) =>
      [[-1.98, 0.32], [-1.38, 0.68], [0.45, 0.77], [1.4, 0.48], [2.12, 0]].map(([x, w]) =>
        new Vector3(x * scale, height + 0.2 * (1 - w), side * w * scale))
    ribbon(hull, [gunwale(-1, 0.39, 1), gunwale(1, 0.39, 1)], '#bd8956')
    for (const side of [-1, 1]) {
      ribbon(hull, [gunwale(side, -0.32, 0.78), gunwale(side, 0.4, 1)], '#643e2e')
      ribbon(hull, [gunwale(side, 0.4, 1), gunwale(side, 0.51, 1)], '#e8bc74')
      this.box(wake, -1.45, 0.04, side * 1.0, 2.55, 0.025, 0.094, '#cbf2ea').rotation.y = side * 0.22
    }
    this.box(hull, -1.96, 0.33, 0, 0.15, 0.48, 0.67, timber)
    this.box(hull, -0.23, 1.95, 0, 0.098, 3.28, 0.1, timber)
    this.box(hull, -0.6, 3.53, 0, 0.72, 0.29, 0.038, '#c34f39')
    this.ball(hull, 1.88, 0.7, 0, 0.22, 0.3, 0.22, amber)
    this.box(sail, -0.92, 0, 0, 1.74, 0.078, 0.08, timber)
    const seams = [0, 0.25, 0.5, 0.75, 1]
    const canvas = seams.map(t => {
      const belly = -Math.sin(t * Math.PI) * 0.34
      return [new Vector3(-0.27, t * 2.04, 0), new Vector3(-1.7 + t * 0.55, t * 1.63, belly)]
    })
    // Give the jib a narrow, level head. Crossing the last two edges flips
    // one triangle and cancels the normals along the shared seam.
    const jib = seams.map(t => [
      new Vector3(-0.12, 0.02 + t * 2.02, 0),
      new Vector3(1.64 - t * 1.7, -0.15 + t * 2.19, -Math.sin(Math.PI * t) * 0.22),
    ])
    ribbon(sail, canvas, '#fff1c7')
    ribbon(sail, jib, '#d68a52')
    // Thin linen passes the last warm light even on the shaded side.
    this.mats.get('#fff1c7')!.emissiveColor.set(0.32, 0.27, 0.18)
    this.mats.get('#d68a52')!.emissiveColor.set(0.29, 0.13, 0.045)
    this.mats.get('#c34f39')!.emissiveColor.set(0.31, 0.064, 0.016)
    for (let i = 0; i < 3; i++) {
      this.ball(provisions, -1.23 + i * 0.33, 0.66, -0.3, 0.46, 0.53, 0.56, straw)
      this.box(provisions, 0.72, 0.55 + i * 0.14, -0.23, 1.14, 0.12, 0.58, timber)
      this.box(repairs, -0.91, 0.55 + i * 0.13, -0.27, 1.28, 0.1, 0.55, '#efae6a')
      this.box(repairs, 0.28 + i * 0.4, 0.63, -0.24, 0.36, 0.44, 0.48, '#868d91')
    }
    this.merge(hull)
    for (const piece of [sail, provisions, repairs, wake]) {
      this.merge(piece)
      piece.parent = hull
    }
    sail.position.y = 1.04
    return { hull, sail, provisions, repairs, wake }
  }

  private buildWaterwheel() {
    const mount = new TransformNode('Mill waterwheel', this.scene)
    // The race runs across the escarpment. Show the face of the wheel,
    // with its shaft entering the mill on the upstream side.
    mount.rotation.y = Math.PI / 2
    const wheel = new TransformNode('Waterwheel rotor', this.scene)
    wheel.parent = mount
    this.cone(wheel, -0.16, 0, 0, 0.33, 1.25, '#562c1c', 0.33).rotation.z = Math.PI / 2
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4
      const y = Math.sin(a), z = Math.cos(a)
      this.box(wheel, 0, y * 0.86, z * 0.86, 0.66, 0.13, 0.3, i % 2 ? '#7b4d2e' : '#a96738').rotation.x = -a
      this.box(wheel, 0.24, y * 0.41, z * 0.41, 0.11, 0.105, 0.9, '#f4bc72').rotation.x = -a
    }
    for (const side of [-0.28, 0.28]) {
      const rim = MeshBuilder.CreateTorus('Wheel rim', { diameter: 1.68, thickness: 0.16, tessellation: 20 }, this.scene)
      this.paint(rim, wheel, side, 0, 0, timber)
      rim.rotation.z = Math.PI / 2
    }
    this.merge(wheel)
    mount.setEnabled(false)
    return mount
  }

  // One chute, one carrier. The same shapes reappear at the upper dock.
  private buildMillLoad() {
    const root = new TransformNode('Mill delivery', this.scene)
    const boards = new TransformNode('Tied boards', this.scene)
    const flour = new TransformNode('Flour sack', this.scene)
    for (const y of [-0.075, 0.075]) {
      this.box(boards, 0, y, 0, 0.41, 0.14, 1.34, y > 0 ? '#ffe1a2' : '#d79b54')
    }
    for (const z of [-0.38, 0.38]) this.box(boards, 0, 0, z, 0.43, 0.32, 0.085, timber)
    this.ball(flour, 0, 0, 0, 0.52, 0.58, 0.54, '#f6d587')
    this.cone(flour, 0, 0.19, 0, 0.36, 0.09, '#c9412e', 0.25)
    this.cone(flour, 0, 0.29, 0, 0.14, 0.1, '#f1ca78', 0.28)
    for (const item of [boards, flour]) {
      this.merge(item)
      item.parent = root
    }
    root.setEnabled(false)
    return { root, boards, flour }
  }

  private millDelivery(person: TransformNode, boards: boolean, progress: number) {
    const load = this.millLoad!
    const site = this.sites[rapidsChuteLot]
    const pose = shoulderSpot(person)
    const lift = Math.min(1, Math.max(0, (progress - 0.84) / 0.16))
    load.root.setEnabled(true)
    load.boards.setEnabled(boards)
    load.flour.setEnabled(!boards)
    load.root.scaling.y = Math.min(1, 0.2 + progress)
    const height = this.elevation(site.z) + 0.11 + (boards ? 0.15 : 0.3) * load.root.scaling.y
    load.root.rotation.y = Math.PI / 2 * (1 - lift) + pose.yaw * lift
    load.root.position.set(
      (site.x - 0.74) * (1 - lift) + pose.x * lift,
      height * (1 - lift) + pose.y * lift,
      (site.z - 1.06) * (1 - lift) + pose.z * lift
    )
  }

  private buildConvoy() {
    const root = new TransformNode('Upriver convoy', this.scene)
    const moored = new TransformNode('Moored canoe', this.scene)
    const raft = new TransformNode('Timber raft', this.scene)
    const canoes = new TransformNode('Flour canoes', this.scene)
    const wake = new TransformNode('Convoy wake', this.scene)
    const raftSweep = new TransformNode('Raft steering sweep', this.scene)
    const canoePaddles: TransformNode[] = []

    // Humble New France voyageur figure (shirt/coat, crimson sash, wool tuque) merged into each boat.
    const voyageur = (parent: TransformNode, x: number, y: number, z: number, coat: string, tuque: string, seated: boolean) => {
      const hip = seated ? y + 0.14 : y + 0.3
      if (!seated) {
        for (const q of [-0.09, 0.09]) this.box(parent, x + q, y + 0.15, z, 0.13, 0.3, 0.14, '#3e322e')
      }
      this.cone(parent, x, hip + 0.22, z, 0.4, 0.44, coat, 0.32)
      // Traditional woven crimson voyageur sash (ceinture fléchée).
      this.box(parent, x, hip + 0.06, z, 0.38, 0.08, 0.36, '#b53a2c')
      this.ball(parent, x, hip + 0.56, z, 0.31, 0.34, 0.31, '#dfb082')
      // Knitted wool tuque with a slightly tilted drooping tip!
      this.cone(parent, x, hip + 0.74, z - 0.02, 0.36, 0.24, tuque, 0.14).rotation.x = -0.22
      this.ball(parent, x, hip + 0.85, z - 0.07, 0.13, 0.13, 0.13, '#f6ead1')
      for (const q of [-0.21, 0.21]) {
        this.box(parent, x + q, hip + 0.26, z + 0.08, 0.11, 0.32, 0.12, coat).rotation.x = -0.58
      }
    }

    // Quiet birchbark voyageur canoe resting at Upper landing before launch.
    this.ball(moored, 0, 0.16, 0, 0.72, 0.34, 2.25, '#a85430')
    this.ball(moored, 0, 0.24, 0, 0.56, 0.22, 1.98, '#f0c783')
    this.ball(moored, 0, 0.44, 0.88, 0.2, 0.24, 0.2, amber)

    // Timber & stone raft: lashed logs, pale sawn lumber, dressed granite, bow lantern + stern voyageur with sweep oar!
    for (let i = -2; i <= 2; i++) {
      this.cone(raft, i * 0.32, 0.14, 0, 0.28, 2.86, i % 2 ? '#7a4b2c' : '#8e5a36', 0.28).rotation.x = Math.PI / 2
    }
    for (let n = 0; n < 3; n++) this.box(raft, -0.36, 0.34 + n * 0.12, 0.12, 0.74, 0.1, 1.32, n % 2 ? '#f0d8a8' : '#e2c288')
    for (let n = 0; n < 3; n++) this.box(raft, 0.42, 0.42, -0.22 + n * 0.48, 0.44, 0.38, 0.4, n % 2 ? '#9ca4aa' : '#7f8990')
    this.box(raft, 0, 0.64, 1.18, 0.1, 0.78, 0.1, timber)
    this.ball(raft, 0, 1.04, 1.18, 0.28, 0.34, 0.28, amber)
    voyageur(raft, 0.04, 0.26, -1.04, '#e5d5b4', '#c9412e', false)
    // Long timber steering sweep oar mounted at the stern (animated in rapidsVoyage).
    this.box(raftSweep, 0, 0, -0.62, 0.075, 0.075, 1.65, '#9d6a3e')
    this.box(raftSweep, 0, -0.02, -1.48, 0.2, 0.05, 0.44, '#c9975e')
    this.merge(raftSweep)
    raftSweep.parent = raft
    raftSweep.position.set(0.18, 0.76, -1.06)

    // Twin flour & provision voyageur canoes loaded with golden sacks, firewood & seated paddlers!
    const crewSpecs: [number, string, string][] = [
      [-0.72, '#345274', '#c9412e'],
      [0.72, '#3b614e', '#e0a43b'],
    ]
    for (const [side, coat, tuque] of crewSpecs) {
      const zOff = side * 0.34
      this.ball(canoes, side, 0.16, zOff, 0.74, 0.36, 2.55, '#ae4e33')
      this.ball(canoes, side, 0.26, zOff, 0.58, 0.24, 2.22, '#f2ca86')
      for (let i = side > 0 ? 1 : 0; i < 3; i++) this.ball(canoes, side, 0.46, zOff - 0.12 + i * 0.4, 0.4, 0.36, 0.38, '#f1ca78')
      this.box(canoes, side, 0.4, zOff + 0.84, 0.38, 0.16, 0.36, timber)
      this.ball(canoes, side, 0.52, zOff + 1.06, 0.22, 0.28, 0.22, amber)
      voyageur(canoes, side, 0.22, zOff - 0.76, coat, tuque, true)
      const paddle = new TransformNode('Voyageur paddle', this.scene)
      this.box(paddle, 0, -0.18, 0, 0.055, 0.88, 0.055, timber)
      this.box(paddle, 0, -0.68, 0, 0.16, 0.34, 0.04, '#e3b56c')
      this.merge(paddle)
      paddle.parent = canoes
      paddle.position.set(side + (side < 0 ? -0.34 : 0.34), 0.62, zOff - 0.64)
      canoePaddles.push(paddle)
    }

    const lastLoad = this.buildMillLoad()
    lastLoad.root.parent = root
    // Soft warm twilight lift on wool caps, pale lumber & flour sacks so crews and cargo read clearly at dusk.
    this.mats.get('#c9412e')?.emissiveColor.set(0.24, 0.05, 0.03)
    this.mats.get('#e0a43b')?.emissiveColor.set(0.22, 0.14, 0.03)
    this.mats.get('#f0d8a8')?.emissiveColor.set(0.16, 0.13, 0.08)
    this.mats.get('#f1ca78')?.emissiveColor.set(0.14, 0.11, 0.05)
    this.mats.get('#f6d587')?.emissiveColor.set(0.13, 0.09, 0.03)
    this.mats.get('#ffe1a2')?.emissiveColor.set(0.17, 0.12, 0.06)

    // Warm round twilight lantern halos mounted directly on each vessel's bow lantern.
    const raftGlow = MeshBuilder.CreateSphere('Raft lantern glow', { diameterX: 1.5, diameterY: 0.75, diameterZ: 1.5, segments: 10 }, this.scene)
    this.paint(raftGlow, root, 0, 1.04, 1.18, amber)
    raftGlow.visibility = 0.24
    const canoeGlows = crewSpecs.map(([side], idx) => {
      const glow = MeshBuilder.CreateSphere('Canoe lantern glow ' + idx, { diameterX: 1.05, diameterY: 0.56, diameterZ: 1.05, segments: 10 }, this.scene)
      this.paint(glow, root, side, 0.54, side * 0.34 + 1.06, amber)
      glow.visibility = 0.22
      return glow
    })

    for (const side of [-1, 1]) {
      this.box(wake, side * 0.95, 0.04, -1.55, 0.09, 0.025, 2.3, '#d0f5ee').rotation.y = side * 0.2
    }
    for (const piece of [moored, wake]) {
      this.merge(piece)
      piece.parent = root
    }
    // Merge only direct static meshes of raft & canoes, keeping the animated sweep & paddles free!
    for (const group of [raft, canoes]) {
      const staticMeshes = group.getChildMeshes(true) as Mesh[]
      if (staticMeshes.length > 1) {
        const merged = Mesh.MergeMeshes(staticMeshes, true, true, undefined, false, true)
        if (merged) {
          merged.parent = group
          merged.isPickable = false
        }
      }
      group.parent = root
    }
    root.setEnabled(false)
    return { root, moored, raft, canoes, wake, raftSweep, canoePaddles, raftGlow, canoeGlows, lastLoad }
  }

  launch() {
    this.home()
    this.launchedAt = performance.now()
  }

  get departing() {
    return this.motion && performance.now() - this.launchedAt < 5600
  }

  private tree(r: TransformNode, x: number, yBase: number, z: number, s: number, n: number) {
    const k = this.colors
    this.ball(r, x - 0.22 * s, yBase + 0.03, z + 0.22 * s, 1.48 * s, 0.04, 1.2 * s, k === 3 ? '#b5c8d3' : '#707e48')
    this.cone(r, x, yBase + 0.48 * s, z, 0.22 * s, 1.04 * s, timber, 0.12 * s)
    let crown = this.crowns.get(r)
    if (!crown) {
      crown = new TransformNode('Canopy', this.scene)
      crown.parent = r
      this.crowns.set(r, crown)
      const base = r
      base.onDisposeObservable.add(() => this.crowns.delete(base))
    }
    if (n % 3) {
      this.cone(crown, x, yBase + 1.24 * s, z, 1.38 * s, 1.78 * s, spruce[k])
      this.cone(crown, x, yBase + 1.84 * s, z, 1.05 * s, 1.56 * s, k === 3 ? '#dcebee' : '#46775b')
    } else {
      this.ball(crown, x, yBase + 1.38 * s, z, 1.52 * s, 1.82 * s, 1.48 * s, leaf[k])
      this.ball(crown, x + 0.34 * s, yBase + 1.86 * s, z - 0.08 * s, 1.14 * s, 1.2 * s, 1.1 * s, ['#a3c763', '#9aad45', '#eeaa39', '#e1eff0'][k])
    }
  }

  private house(r: TransformNode, x: number, z: number, s: number, roof: string, cottage = false) {
    this.shadow(r, x, z, 2.55 * s, 1.92 * s)
    this.box(r, x, 0.52 * s, z, 2.1 * s, 1.04 * s, 1.46 * s, '#efd6aa')
    this.box(r, x, 0.12 * s, z, 2.2 * s, 0.21 * s, 1.56 * s, '#94836e')
    for (const side of [-1, 1]) {
      const shingles = this.colors === 3 ? '#ecf1ed' : roof
      this.box(r, x, 1.31 * s, z + side * 0.44 * s, 2.45 * s, 0.13 * s, 1.24 * s, shingles).rotation.x = side * 0.75
      if (cottage) {
        // Stepped shingle courses and a shutter flank each lit casement.
        this.box(r, x, 1.48, z + side * 0.34, 2.47, 0.1, 0.83, shingles).rotation.x = side * 0.75
        this.box(r, x + side * 0.42, 0.61, z - 0.8, 0.12, 0.51, 0.09, '#335c54')
      }
      this.box(r, x + side * 0.66 * s, 0.62 * s, z - 0.75 * s, 0.39 * s, 0.43 * s, 0.08 * s, amber)
      this.box(r, x + side * 1.0 * s, 0.62 * s, z - 0.74 * s, 0.11 * s, 1.08 * s, 0.09 * s, timber)
    }
    if (cottage) {
      // A single small dormer breaks the expanse of roof at phone scale.
      this.box(r, x - 0.37, 1.42, z - 0.59, 0.51, 0.47, 0.53, '#f3dfb0')
      this.box(r, x - 0.37, 1.42, z - 0.87, 0.29, 0.29, 0.04, '#3b5449')
      for (const sign of [-1, 1]) {
        this.box(r, x - 0.37 + sign * 0.17, 1.71, z - 0.58, 0.46, 0.11, 0.75,
          this.colors === 3 ? '#dee8ee' : '#634235').rotation.z = -sign * 0.65
      }
    }
    // Roof ridge beam, stone doorstep slab, and neatly stacked firewood rack beside the gable.
    this.box(r, x, 1.71 * s, z, 2.48 * s, 0.1 * s, 0.12 * s, '#5b3a26')
    this.box(r, x, 0.06 * s, z - 0.92 * s, 0.68 * s, 0.1 * s, 0.32 * s, '#9e998e')
    this.box(r, x, 0.44 * s, z - 0.77 * s, 0.48 * s, 0.82 * s, 0.1 * s, '#4d6258')
    this.box(r, x + 1.18 * s, 0.24 * s, z + 0.06 * s, 0.26 * s, 0.38 * s, 0.72 * s, '#855331')
    this.box(r, x + 0.68 * s, 1.56 * s, z + 0.24 * s, 0.34 * s, 1.12 * s, 0.37 * s, '#ac8463')
    this.box(r, x + 0.68 * s, 2.1 * s, z + 0.24 * s, 0.43 * s, 0.13 * s, 0.46 * s, timber)
    for (let i = 0; i < 5; i++) this.box(r, x, (1.05 + 0.13 * i) * s, z, 2.08 * s, 0.14 * s, (1.38 - i * 0.27) * s, '#c29765')
  }

  private track(parent: TransformNode, path: LotPoint[], width: number, lane = false) {
    // A long chord from the beach to a workshop can sink under the lip
    // of the terrace. Sample both edges together as the grade changes.
    const line = [path[0]]
    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1], b = path[i]
      const n = Math.ceil(lotDist(a, b) / 0.24)
      for (let j = 1; j <= n; j++) {
        line.push({ x: a.x + (b.x - a.x) * j / n, z: a.z + (b.z - a.z) * j / n })
      }
    }
    const edges = [-1, 1].map(side => line.map((p, i) => {
      const a = line[Math.max(0, i - 1)]
      const b = line[Math.min(i + 1, line.length - 1)]
      const d = side * (width + 0.016 * Math.sin(p.x * 2 + p.z)) / lotDist(a, b)
      const z = p.z - (b.x - a.x) * d
      return new Vector3(p.x + (b.z - a.z) * d, this.elevation(z) + (lane ? 0.024 : 0.034), z)
    }))
    this.paint(MeshBuilder.CreateRibbon('Footpath', { pathArray: edges, sideOrientation: Mesh.DOUBLESIDE }, this.scene),
      parent, 0, 0, 0, this.colors === 3 ? '#acbcc6' : lane ? '#a78b65' : '#ae8c61')
  }

  private footpaths(g: LotGame) {
    const bridge = this.rapids && lotBridgeBuilt(g)
    const key = g.plots.reduce((mask, p, i) => p.building ? mask | (1 << i) : mask, (this.colors << 20) | (bridge ? 1 << 24 : 0))
    if (key === this.laneKey) return
    this.laneKey = key
    this.lanes?.dispose()
    const lanes = new TransformNode('Worn paths', this.scene)
    this.lanes = lanes
    if (bridge) {
      const x = this.sites[rapidsSpanLot].x
      this.track(lanes, [{ x, z: -3.1 }, { x, z: -0.55 }], 0.22)
      this.track(lanes, [{ x, z: 3.05 }, { x, z: 3.4 }], 0.22)
    }
    g.plots.forEach((p, i) => {
      if (!p.building || ((this.headland || this.rapids) && this.sites[i].terrain === 'shore')) return
      if (this.rapids && (this.sites[i].terrain === 'span' || this.sites[i].terrain === 'landing')) return
      // Draw only the spur from the existing road to each upper doorstep.
      const route = this.rapids ? rapidsApproach(this.sites[i], false) : this.paths[i]
      this.track(lanes, this.rapids && this.sites[i].z > 3 ? route.slice(portage.length) : route, 0.145, true)
    })
    this.merge(lanes)
  }

  private headlandTracks(parent: TransformNode, snow: boolean) {
    this.track(parent, [
      this.sites[1], { x: -5.1, z: -3.38 }, { x: -3.3, z: -3.03 }, pointFork,
      { x: 2.8, z: -3.15 }, { x: 4.2, z: -3.63 }, this.sites[2],
    ], 0.19)
    this.track(parent, [
      { x: -0.32, z: -7.1 }, { x: -0.52, z: -6.1 }, { x: -0.24, z: -4.9 }, pointFork,
      { x: 0, z: -2.2 }, { x: 0, z: -1.7 }, { x: 0.16, z: -0.3 }, { x: 0.13, z: 0.7 },
      { x: -0.25, z: 2.3 }, { x: 0, z: 3.28 },
    ], 0.26)
    for (const side of [-1, 1]) {
      const x = this.sites[1].x + side * 1.28
      this.cone(parent, x, 0, this.shoreZ(x), 1.55, 0.34, snow ? '#d0dee4' : '#aaa798', 1.4).scaling.z = 0.7
    }
  }

  private buildTerrain(k: number) {
    this.ground?.dispose()
    this.colors = k
    this.keys = []
    const r = (this.ground = new TransformNode('River Terrace', this.scene))

    // Wide St. Lawrence river framing the south (and flanking bays on the rocky headland!).
    if (!this.rapids) {
      this.box(r, 0, -0.28, this.headland ? -4 : -9, 96, 0.24, this.headland ? 48 : 34, k === 3 ? '#9ac6d7' : this.headland ? '#2c7e8c' : '#358c99')
    }

    // Continuous stepped river-terrace or jutting rocky headland mesh.
    const v = new VertexData()
    const pos: number[] = []
    const idx: number[] = []
    const cols: number[] = []
    const steps = this.headland ? 192 : 96
    for (let i = 0; i <= steps; i++) {
      const x = -28 + (56 * i) / steps
      const sz = this.shoreZ(x)
      const sand = this.headland ? (k === 3 ? '#cbdbe2' : x < -2 ? '#b7ac94' : '#e6c990') : k === 3 ? '#d8e7eb' : '#edd595'
      const turf = this.headland ? ['#94b46a', '#a4b560', '#c09b58', '#e4eef3'][k] : grass[k]
      const beach: [number, number, string][] = this.headland ? [
        [sz - 2.2, -0.165, k === 3 ? '#a1d0e1' : '#2d8293'],
        [sz - 0.95, -0.136, k === 3 ? '#aed8e7' : '#409d9d'],
        [sz - 0.18, -0.09, k === 3 ? '#cfe6ef' : '#73c5b4'],
        [sz - 0.07, -0.064, k === 3 ? '#deeff6' : '#d9f4df'],
        [sz + 0.04, -0.02, sand],
        [sz + 0.31, -0.005, sand],
        [sz + 0.68, 0, turf],
      ] : [
        [sz - 0.8, -0.2, k === 3 ? '#b8dce4' : '#5aaeb2'],
        [sz, -0.02, sand],
        [Math.max(sz + 0.7, -2.5), 0.0, turf],
      ]
      const eastSlope = x > 6.2
      const gorgeLow = eastSlope ? (k === 3 ? '#dde9ef' : k === 2 ? '#b69454' : '#869d5c') : k === 3 ? '#b7cbd6' : '#737b7e'
      const gorgeHigh = eastSlope ? (k === 3 ? '#e2edf2' : k === 2 ? '#be9b59' : '#8ea661') : k === 3 ? '#c4d6e0' : '#858d8c'
      const row: [number, number, string][] = this.rapids ? [
        ...beach,
        [Math.max(sz + 0.8, -2.6), 0.0, turf],
        [Math.max(sz + 1.0, -2.1), 0.14, turf],
        [0.4, 0.14, turf],
        [1.1, 0.34, gorgeLow],
        [2.0, 0.68, gorgeHigh],
        [2.6, 0.88, k === 3 ? '#e4eff4' : '#96b064'],
        [6.1, 0.88, k === 3 ? '#e2edf2' : '#8ea75f'],
        [6.8, 1.08, k === 3 ? '#dde9ef' : '#839b59'],
        [24, 1.08, k === 3 ? '#d8e6ed' : '#7b9352'],
      ] : [
        ...beach,
        [Math.max(sz + 0.8, -2.2), 0.0, turf],
        [Math.max(sz + 1.0, -1.7), 0.14, turf],
        [Math.max(sz + 1.3, 5.8), 0.14, turf],
        [Math.max(sz + 1.6, 6.6), 0.34, k === 3 ? '#e2edf2' : '#8da562'],
        [24, 0.34, k === 3 ? '#dde9ef' : '#839b59'],
      ]
      for (const [z, y, c] of row) {
        pos.push(x, y, z)
        const shade = 0.965 + 0.035 * Math.cos(x * 0.35 + z * 0.2)
        const col = Color3.FromHexString(c).scale(shade)
        cols.push(col.r, col.g, col.b, 1)
      }
      if (i) {
        const stride = row.length
        for (let j = 0; j < stride - 1; j++) {
          const t = (i - 1) * stride + j
          idx.push(t, t + 1, t + stride, t + 1, t + stride + 1, t + stride)
        }
      }
    }
    v.positions = pos
    v.indices = idx
    v.colors = cols
    v.normals = pos.map((_, i) => (i % 3 === 1 ? 1 : 0))
    const m = new Mesh(this.headland ? 'Rocky Headland' : 'Ribbon Terrace', this.scene)
    v.applyToMesh(m)
    const mat = new StandardMaterial('terrace-turf', this.scene)
    mat.specularColor.set(0, 0, 0)
    mat.diffuseColor.set(0.93, 0.93, 0.93)
    mat.backFaceCulling = false
    m.material = mat
    m.parent = r
    m.isPickable = false
    m.onDisposeObservable.add(() => mat.dispose())

    const deco = new TransformNode(this.rapids ? 'Rapids gorge & falls' : this.headland ? 'Headland crags & tracks' : 'Côtes road & hedges', this.scene)
    deco.parent = r
    if (this.rapids) {
      // The two channels share one stepped, bank-to-bank mesh. A second
      // layer of rectangular water used to flood the lower field.
      const channel = new Mesh('Sault-au-Moulin river', this.scene)
      const river = rapidsRiver(k === 3)
      const water = new VertexData()
      water.positions = river.positions
      water.indices = river.indices
      water.colors = river.colors
      water.normals = river.positions.map((_, i) => i % 3 === 1 ? 1 : 0)
      water.applyToMesh(channel)
      channel.material = mat
      channel.isPickable = false
      channel.parent = r
      // Organic granite outcrops & springhead grotto framing the waterfall gorge (all merged into deco, zero extra draw calls).
      const rockColor = (n: number) => k === 3 ? (n % 2 ? '#c5d7e2' : '#aebfcc') : n % 3 === 0 ? '#697278' : n % 3 === 1 ? '#838a87' : '#969689'
      const outcrop = (x: number, z: number, w: number, h: number, seed: number, moss = false) => {
        const y = this.elevation(z)
        const base = this.cone(deco, x, y + h * 0.24 - 0.14, z, w, h, rockColor(seed), w * 0.58)
        base.scaling.z = 0.68 + 0.38 * rand(seed + 11)
        base.rotation.y = rand(seed + 5) * 2.2
        base.rotation.z = (rand(seed + 19) - 0.5) * 0.24
        if (moss && k !== 3) {
          this.ball(deco, x + 0.08, y + h * 0.44 - 0.1, z, w * 0.52, 0.18, w * 0.44, k === 2 ? '#7b7c46' : '#567848')
        }
      }
      // Eastern granite springhead rockface (x = 5.0..6.9) issuing the gorge stream cleanly before the x=8.6 portage bend!
      const springRocks: [number, number, number, number, boolean][] = [
        [5.55, 2.28, 1.85, 1.38, true], [6.45, 1.92, 1.65, 1.52, true], [5.85, 1.15, 1.55, 1.12, false],
        [4.95, 2.48, 1.35, 0.96, true], [4.65, 0.62, 1.3, 0.84, false], [6.75, 1.12, 1.25, 0.92, true],
      ]
      springRocks.forEach(([rx, rz, rw, rh, m], n) => outcrop(rx, rz, rw, rh, 10 + n, m))
      // Mid-gorge rocky ledges flanking Mill chute (-2.0) and Portage bridge (2.4) without uniform spacing.
      const gorgeClusters: [number, number, number, number, boolean][] = [
        [-7.35, 2.35, 1.75, 1.22, true], [-6.35, 1.25, 1.45, 0.92, false], [-5.35, 2.45, 1.3, 0.88, true],
        [-4.25, 0.72, 1.48, 0.86, false], [-3.85, 2.25, 1.25, 0.94, true],
        [0.12, 2.32, 1.45, 0.98, true], [0.68, 0.78, 1.32, 0.78, false], [0.92, 2.15, 1.05, 0.72, false],
        [-8.15, -0.35, 1.55, 0.88, true], [-7.65, -2.55, 1.25, 0.68, false],
      ]
      gorgeClusters.forEach(([rx, rz, rw, rh, m], n) => outcrop(rx, rz, rw, rh, 40 + n, m))
      // Rustic timber Portage Milepost signposting the eastern climb around the gorge!
      const px = 6.25, pz = -2.05, py = this.elevation(pz)
      this.box(deco, px, py + 0.56, pz, 0.12, 1.12, 0.12, timber)
      this.box(deco, px + 0.28, py + 0.96, pz + 0.08, 0.72, 0.2, 0.08, '#d9b578').rotation.y = -0.38
      this.ball(deco, px, py + 0.06, pz, 0.56, 0.18, 0.52, '#7d8385')
      // Soft shoreline moss/sedge cushions & subtle upper-plateau meadow stones (merged into deco, zero clutter on lots/docks).
      const cushionColor = k === 3 ? '#cfdce3' : k === 2 ? '#9c8646' : '#567a48'
      const shoreCushions: [number, number, number][] = [
        [-8.3, -4.72, 0.72], [7.82, -4.55, 0.68], [5.38, 2.42, 0.64], [-7.55, -1.55, 0.66],
        [7.48, 1.78, 0.78], [9.85, 1.65, 0.82],
      ]
      shoreCushions.forEach(([cx, cz, cw], n) => {
        const cy = this.elevation(cz)
        this.ball(deco, cx, cy + 0.12, cz, cw, 0.28, cw * 0.82, cushionColor)
        this.ball(deco, cx + 0.24, cy + 0.09, cz - 0.14, cw * 0.62, 0.2, cw * 0.58, n % 2 ? rockColor(n) : cushionColor)
      })
      // Subtle mossy meadow accents breaking up the open upper-plateau grass between lots.
      const meadowAccents: [number, number][] = [[0.15, 8.2], [4.55, 7.65], [-4.45, 7.55]]
      meadowAccents.forEach(([mx, mz], n) => {
        const my = this.elevation(mz)
        this.ball(deco, mx, my + 0.08, mz, 0.56, 0.18, 0.44, rockColor(n + 2))
        this.ball(deco, mx + 0.28, my + 0.06, mz + 0.12, 0.42, 0.14, 0.36, cushionColor)
      })
      // Gently organic eastern portage trail visible from Frame 1 (subtle curve keeps villagers squarely on the path!).
      this.track(deco, [
        { x: 0, z: -6.4 }, ...portage,
        { x: 3.8, z: 3.32 }, { x: 1.8, z: 3.48 },
        { x: -0.8, z: 3.3 }, { x: -3.4, z: 3.52 }, { x: -5.6, z: 3.4 }, { x: -5.6, z: 5.5 },
      ], 0.22)
      this.track(deco, [{ x: 5.2, z: 3.4 }, { x: 6.8, z: 3.44 }], 0.15)
      this.track(deco, [this.sites[1], { x: -3.2, z: -3.8 }, { x: 0, z: -3.8 }, { x: 3.2, z: -3.8 }, this.sites[2]], 0.18)
      // Layered faceted granite crags behind Granite bluff (site 12 at x = -6.8) matching the gorge stonework.
      const bluffCrags: [number, number, number, number, boolean][] = [
        [-7.65, 11.75, 2.1, 1.55, true], [-6.25, 12.15, 2.4, 2.15, true], [-4.85, 11.85, 1.85, 1.65, false],
        [-3.75, 12.35, 1.7, 1.35, true], [-6.95, 12.95, 2.5, 2.45, false], [-5.45, 13.05, 2.2, 2.05, true],
        [-8.45, 12.45, 1.8, 1.45, true], [-4.35, 12.95, 1.9, 1.55, false],
      ]
      bluffCrags.forEach(([bx, bz, bw, bh, moss], n) => {
        outcrop(bx, bz, bw, bh, 140 + n, moss)
        if (k === 3 && n % 2 === 0) {
          const by = this.elevation(bz)
          this.ball(deco, bx, by + bh * 0.56 - 0.1, bz, bw * 0.52, 0.22, bw * 0.44, '#e6eff3')
        }
      })
    } else if (this.headland) {
      this.headlandTracks(deco, k === 3)
      for (const side of [-1, 1]) {
        // Low granite ledges to the west, steeper wooded banks to the east.
        for (let n = 0; n < 14; n++) {
          const x = side * (8.4 + n * 0.33)
          const z = this.shoreZ(x) + rand(321 + n) * 1.2
          const h = (side === -1 ? 0.8 : 1.5) * (0.56 + rand(n + side * 8))
          const rock = this.cone(deco, x, h * 0.36 - 0.15, z, 1.95, h, k === 3 ? '#b8cad6' : n % 2 ? '#737f82' : '#97998a', 1.1)
          rock.scaling.z = 0.65 + 0.6 * rand(n)
          rock.rotation.y = rand(n + 17) * 1.3
          rock.rotation.z = side * (0.08 + rand(n + 3) * 0.22)
          if (n % 4 === 2) this.tree(deco, x, 0, z + 1.05, 0.65 + rand(n) * 0.36, n + 1)
        }
        for (let n = 0; n < 12; n++) {
          const x = side * (n < 7 ? 1.95 + 0.32 * n : 8.55 + (n - 7) * 0.6)
          const z = this.shoreZ(x) - rand(n + 25) * (n < 7 ? 0.35 : 1.55)
          this.ball(deco, x, -0.085, z, 0.56 + rand(n), 0.41 + rand(n + side) * 0.6, 0.8, k === 3 ? '#c8dbe4' : '#7b8583')
        }
      }
      // High western granite crag wall behind Granite crag (site 12 at x = -7.2).
      for (let i = 0; i < 12; i++) {
        const x = -10.4 + rand(140 + i) * 6.4
        const z = 10.1 + rand(540 + i) * 2.3
        this.box(deco, x, 0.62, z, 1.2 + rand(i), 1.1 + rand(i + 20) * 1.5, 1.55, k === 3 ? '#c1d2dc' : i % 2 ? '#7b828a' : '#656d76').rotation.z = 0.12
      }
    } else {
      this.track(deco, Array.from({length: 35}, (_, i) => terraceRoad((i - 17) * 0.82)), 0.24)
      this.track(deco, [{x: 0, z: -4.35}, {x: -0.21, z: -3.2}, {x: -0.08, z: -2.2}, terraceRoad(0)], 0.21)
      // Subtle north–south ribbon-lot dividers between the five long-lot columns.
      for (const x of [-6.6, -2.2, 2.2, 6.6]) {
        this.box(deco, x, 0.17, 1.9, 0.1, 0.06, 7.2, k === 3 ? '#c0d2db' : '#7f9354')
      }
      // Rocky bluff shoulder behind Limestone bluff.
      for (let i = 0; i < 10; i++) {
        const x = 5.4 + rand(120 + i) * 5.8
        const z = 10.1 + rand(520 + i) * 2.2
        this.box(deco, x, 0.55, z, 1.1 + rand(i), 1.0 + rand(i + 20) * 1.4, 1.5, k === 3 ? '#c1d2dc' : i % 2 ? '#8c9094' : '#727980').rotation.z = -0.1
      }
    }

    // Perimeter forest framing the outer shore and far north ridge.
    for (let i = 0; i < 180; i++) {
      const x = rand(i) * 40 - 20
      const z = rand(300 + i) * 24 - 4
      if (z < this.shoreZ(x) + 1.1) continue
      if (this.rapids && x < -7.0 && z > 1.2) continue
      if (Math.abs(x) < (this.headland ? 9.8 : 10.6) && z < 10.2) continue
      if (this.sites.some(s => lotDist(s, { x, z }) < 2.2)) continue
      this.tree(deco, x, this.elevation(z), z, 0.7 + rand(700 + i) * 0.75, i)
    }
    this.merge(deco)
  }

  private pop(node: TransformNode) {
    if (this.motion) this.builtAt.set(node, performance.now())
  }

  private renderPlot(g: LotGame, i: number) {
    const s = this.sites[i]
    const p = g.plots[i]
    const j = lotBusy(g, i)
    const b = p.building
    const stage = j?.plan ? Math.floor((j.age * 3) / (j.work + 2 * j.walk)) : -1
    const crop = !p.ripe || lotFrozen(g) ? 0 : p.ripe <= g.time ? 3 : p.ripe - g.time <= 25 ? 2 : 1
    const logWharf = b === 'wharf' && !!lotPrice('wharf', g, i).logs
    const key = [
      this.colors,
      p.stock,
      p.cleared,
      stage,
      b,
      logWharf,
      crop,
      !!p.brace,
      i === hearthLot ? lotBeds(g) - g.population : 0,
      i === hearthLot ? g.cold : 0,
      b === 'hall' ? !!g.celebrated : false,
    ].join('.')
    if (key === this.keys[i]) return
    this.keys[i] = key
    this.plots[i]?.dispose()
    const r = (this.plots[i] = new TransformNode(s.name, this.scene))
    const y0 = this.elevation(s.z)

    // Subtle fertile loam patch / cleared lot pad.
    if (s.terrain === 'land' || p.cleared) {
      this.ball(r, 0, 0.025, 0, 3.0, 0.05, 2.5, b ? '#ab945f' : this.colors === 3 ? '#d8e6ec' : s.fertile ? '#9a8048' : '#c0b376')
    }

    if (i === hearthLot) {
      // Starter timber cabin for Hearth / Point landing's 2 built-in beds!
      this.house(r, 1.05, 0.48, 0.68, this.headland ? '#3e5e68' : '#587166')
      if (this.headland) {
        // Beacon and boarding planks. Relief boats use this landing even without a trade wharf.
        this.shadow(r, -1.9, -0.66, 1.15, 1.15)
        this.cone(r, -1.9, 0.45, -0.66, 0.84, 0.92, '#8a8f92', 0.5)
        this.box(r, -1.9, 1.36, -0.66, 0.14, 1.1, 0.14, timber)
        this.ball(r, -1.9, 1.91, -0.66, 0.36, 0.49, 0.36, amber)
        this.cone(r, -1.9, 2.23, -0.66, 0.6, 0.31, clay)
        for (let n = 0; n < 5; n++) this.box(r, 0, 0.06, -1.65 - n * 0.25, 1.3, 0.12, 0.22, n % 2 ? '#b78755' : '#cc9864')
        for (const side of [-1, 1]) this.cone(r, side * 0.62, 0.1, -2.64, 0.16, 0.84, timber, 0.14)
      }
      if (lotBeds(g) < g.population) {
        for (const side of g.population - lotBeds(g) <= 2 ? [-1] : [-1, 1]) {
          const x = side < 0 ? -1.05 : 2.43
          this.shadow(r, x, 0.55, 1.5, 1.4)
          this.box(r, x, 0.48, 0.55, 1.12, 0.9, 1, '#cda572')
          for (const q of [-1, 1]) this.box(r, x + q * 0.39, 0.65, 0.55, 0.075, 1.52, 1.64, '#f6e1b1').rotation.z = q * 0.55
          this.box(r, x, 0.5, -0.04, 0.42, 0.94, 0.14, timber)
        }
      }
      for (let u = 0; u < 9; u++) this.ball(r, 0.44 * Math.cos(u * 0.7), 0.11, -0.5 + 0.44 * Math.sin(u * 0.7), 0.3, 0.25, 0.3, '#8c8072')
      // Split hearth logs inside the stone ring; the live flickering flame renders via this.hearthFlame.
      this.box(r, 0, 0.12, -0.5, 0.52, 0.1, 0.12, timber).rotation.y = 0.55
      this.box(r, 0, 0.14, -0.5, 0.52, 0.1, 0.12, '#5e3b26').rotation.y = -0.65
      if (lotBeds(g) >= g.population) this.box(r, -0.95, 0.36, 0.65, 1.5, 0.19, 0.82, '#9c643b')
    } else if (stage >= 0) {
      this.shadow(r, 0, 0, 2.5, 1.9)
      for (const x of [-1, 1]) for (const z of [-0.72, 0.72]) this.box(r, x, 0.24 + stage * 0.2, z, 0.13, 0.48 + stage * 0.4, 0.13, timber)
      for (let v = 0; v <= stage; v++) this.box(r, 0, 0.13 + 0.17 * v, 0, 2, 0.16, 0.23, straw)
    } else if (b === 'house') {
      this.house(r, 0, 0, 1, [clay, '#903e30', '#975539', '#ad613f'][i % 4], true)
    } else if (b === 'granary') {
      // Distinctive timber barn / storehouse with wide gable, loading deck & stacked crates!
      this.shadow(r, 0, 0, 2.85, 2.2)
      this.box(r, 0, 0.62, 0, 2.35, 1.24, 1.72, '#c89b62')
      this.box(r, 0, 0.14, 0, 2.45, 0.24, 1.82, '#8b7f72')
      for (const side of [-1, 1]) {
        this.box(r, 0, 1.52, side * 0.52, 2.68, 0.15, 1.44, this.colors === 3 ? '#ecf1ed' : '#35615e').rotation.x = side * 0.72
      }
      this.box(r, 0, 1.96, 0, 2.7, 0.1, 0.12, '#4e3322')
      this.box(r, 0, 0.52, -0.88, 0.95, 0.98, 0.1, timber)
      this.box(r, 0, 0.52, -0.94, 0.84, 0.08, 0.06, '#a57644').rotation.z = 0.68
      this.box(r, 0, 0.1, -1.08, 1.42, 0.14, 0.44, '#9c6e41')
      this.box(r, 0.95, 0.28, -0.96, 0.55, 0.42, 0.45, straw)
      this.box(r, -0.98, 0.65, -0.95, 0.1, 1.25, 0.1, timber)
      this.box(r, -0.98, 1.3, -0.95, 0.28, 0.34, 0.28, amber)
    } else if (b === 'field') {
      this.shadow(r, 0, 0, 3.05, 2.45)
      this.box(r, 0, 0.09, 0, 2.8, 0.13, 2.2, '#876040')
      for (const fx of [-1.42, 1.42]) {
        for (const fz of [-1.12, 1.12]) this.box(r, fx, 0.24, fz, 0.1, 0.42, 0.1, timber)
        this.box(r, fx, 0.32, 0, 0.06, 0.07, 2.28, '#8a603c')
      }
      for (let n = 0; n < 7; n++) {
        const h = [0.05, 0.18, 0.36, 0.62][crop] * (1 + 0.13 * Math.sin(n * 1.7 + i))
        const color = lotFrozen(g) ? '#dee7e6' : ['#684529', '#729043', '#94a737', '#d7932a'][crop]
        const x = (n - 3) * 0.39
        this.box(r, x, h / 2 + 0.15, 0, 0.17 + crop * 0.04, h, 2, color)
        if (crop === 3) this.box(r, x, h + 0.16, 0, 0.24, 0.1, 1.9, n % 2 ? '#f5c558' : '#ebb442')
      }
    } else if (b === 'oven') {
      this.shadow(r, 0, 0, 2.35, 2.2)
      this.box(r, 0, 0.07, -0.95, 1.35, 0.1, 0.62, '#968b7e')
      this.ball(r, 0, 0.47, 0, 2.0, 1.82, 1.85, '#c46b43')
      this.box(r, 0, 0.45, -0.88, 0.72, 0.58, 0.18, timber)
      this.box(r, 0, 0.38, -0.99, 0.48, 0.3, 0.1, '#ff8936')
      this.box(r, 0.36, 1.22, 0.13, 0.34, 1.24, 0.36, '#94513a')
      this.box(r, 0.36, 1.84, 0.13, 0.42, 0.1, 0.44, timber)
      this.box(r, -1.06, 0.24, -0.22, 0.38, 0.36, 0.66, '#845230')
    } else if (b === 'mill' || b === 'yard') {
      this.shadow(r, 0, 0, 2.75, 2.15)
      for (const x of [-1, 1]) for (const z of [-0.62, 0.62]) this.box(r, x, 0.68, z, 0.13, 1.36, 0.13, timber)
      this.box(r, 0, 1.42, 0, 2.45, 0.18, 1.78, b === 'mill' ? clay : '#3d6864').rotation.x = -0.14
      for (let n = 0; n < 5; n++) this.cone(r, -0.35, 0.2 + Math.floor(n / 3) * 0.28, (n % 3) * 0.28 - 0.5, 0.32, 1.32, '#996239', 0.32).rotation.z = Math.PI / 2
      if (b === 'mill') {
        // Sawhorse bench + stacked freshly sawn pale planks; the animated spinning blade renders via this.blades.
        this.box(r, 0.56, 0.4, -0.56, 0.72, 0.42, 0.5, timber)
        for (let n = 0; n < 3; n++) this.box(r, 0.62, 0.14 + n * 0.11, 0.36, 1.08, 0.08, 0.44, n % 2 ? '#ebd09e' : '#dfbe84')
      }
      if (b === 'yard') {
        this.tree(r, -1.05, 0, 0.9, 0.9, 2)
        this.cone(r, 0.85, 0.22, -0.55, 0.42, 0.42, '#8b5732', 0.4)
        this.box(r, 0.85, 0.52, -0.55, 0.08, 0.36, 0.22, '#9ba3a8').rotation.z = 0.25
      }
    } else if (b === 'pier') {
      this.house(r, 0, 0.58, 0.62, '#295958')
      for (const side of [-1, 1]) {
        this.box(r, side * 0.41, 0, -0.92, 0.16, 0.17, 2.1, timber)
        this.cone(r, side * 0.53, 0.05, -1.89, 0.19, 0.76, timber, 0.17)
        this.cone(r, side * 0.52, 0.08, -0.95, 0.16, 0.56, timber, 0.14)
      }
      for (let n = 0; n < 8; n++) {
        this.box(r, 0, 0.13, -0.12 - n * 0.25, 1.18, 0.1, 0.224, n % 2 ? '#c09364' : '#ba8651')
      }
      this.cone(r, 0.35, 0.4, -0.94, 0.36, 0.46, '#905833', 0.45)
      this.ball(r, 0.35, 0.61, -0.94, 0.4, 0.11, 0.37, '#c7e4d8')
      this.box(r, -0.34, 0.26, -1.52, 0.38, 0.22, 0.34, '#8ecac1')
    } else if (b === 'wharf') {
      if (logWharf) {
        // Rustic log-crib river quay (built from timber logs rather than dressed stone).
        for (const side of [-1.06, 1.06]) {
          for (let tier = 0; tier < 2; tier++) {
            this.cone(r, side, -0.02 + tier * 0.22, -0.52, 0.24, 2.35, tier ? '#8d5b37' : '#6c4228', 0.24).rotation.x = Math.PI / 2
          }
        }
        for (let n = 0; n < 9; n++) {
          this.box(r, 0, 0.24, 0.56 - n * 0.27, 2.28, 0.12, 0.23, n % 2 ? '#b88450' : '#a47040')
        }
        for (const bx of [-0.96, 0.96]) {
          this.cone(r, bx, 0.28, -1.62, 0.22, 0.84, timber, 0.2)
          this.cone(r, bx, 0.22, -0.6, 0.2, 0.68, timber, 0.18)
        }
        this.box(r, -0.62, 0.58, 0.42, 1.18, 0.72, 0.96, '#a97444')
        this.box(r, -0.62, 1.02, 0.42, 1.38, 0.12, 1.18, this.colors === 3 ? '#ecf1ed' : '#4a6b5e').rotation.x = -0.18
        for (let n = 0; n < 2; n++) this.ball(r, 0.68 + n * 0.34, 0.44, -0.62, 0.38, 0.36, 0.36, straw)
        this.cone(r, 0.78, 0.48, -1.16, 0.34, 0.44, '#7d4d2e', 0.36)
      } else {
        for (let n = -2; n <= 2; n++) this.box(r, n * 0.5, 0.08, -0.45, 0.46, 0.48, 2.4, n % 2 ? '#867c72' : '#aca197')
        this.box(r, 0, 0.22, -1.68, 2.52, 0.16, 0.14, timber)
        for (const bx of [-0.98, 0.98]) this.cone(r, bx, 0.38, -1.46, 0.2, 0.36, '#484c50', 0.16)
        this.house(r, -0.65, 0.55, 0.68, '#315861')
        this.box(r, 0.85, 0.44, -0.7, 0.68, 0.44, 0.58, straw)
        this.box(r, 0.85, 0.74, -0.7, 0.52, 0.22, 0.42, '#c58a4c')
      }
    } else if (b === 'quarry') {
      this.shadow(r, 0, 0, 2.9, 2.3)
      for (let n = 0; n < 6; n++) this.box(r, Math.sin(n * 1.4), 0.25 + n * 0.06, Math.cos(n * 1.4) * 0.7, 0.85, 0.65 + n * 0.14, 0.72, n % 2 ? '#747985' : '#afb2ae')
      this.box(r, -0.58, 1.2, -0.5, 0.2, 2.4, 0.2, timber)
      this.box(r, 0.16, 2.18, -0.5, 2.15, 0.17, 0.19, straw).rotation.z = 0.16
      this.box(r, 1.05, 1.68, -0.5, 0.05, 1.05, 0.05, '#c8b38c')
      if (p.brace) {
        // Visible diagonal timber shoring A-frames + neatly dressed stone blocks when shored!
        for (const q of [-1, 1]) {
          this.box(r, q * 0.88, 0.74, 0.46, 0.15, 1.62, 0.15, '#b8844c').rotation.z = q * 0.34
          this.box(r, q * 0.48, 0.24, -0.96, 0.52, 0.34, 0.42, '#adb3b8')
        }
        this.box(r, 0, 1.32, 0.46, 1.78, 0.14, 0.16, '#9c6838')
      }
    } else if (b === 'hall') {
      this.house(r, 0, 0.1, 1.24, '#315861')
      this.cone(r, 0, 2.22, 0.1, 0.64, 0.72, straw, 0.64)
      this.cone(r, 0, 2.84, 0.1, 0.98, 0.74, '#295355')
      if (g.celebrated) {
        for (const q of [-1, 1]) {
          this.box(r, q * 1.6, 1.0, -0.95, 0.09, 2.0, 0.1, timber)
          this.ball(r, q * 1.6, 2.0, -0.95, 0.5, 0.65, 0.5, amber)
        }
        this.box(r, 0, 0.52, -1.85, 3.4, 0.15, 0.82, straw)
        this.box(r, 0, 0.61, -1.85, 3.42, 0.04, 0.36, clay)
        for (let k = -2; k <= 2; k++) this.ball(r, k * 0.58, 0.68, -1.85, 0.3, 0.14, 0.24, k % 2 ? '#f0c453' : '#e6a354')
      }
    } else if (b === 'waterMill' || b === 'gristMill') {
      // Riverside millhouse perched on stone piers beside the spinning 3D waterwheel!
      this.box(r, 0, -0.15, 0, 2.35, 0.52, 1.75, '#7c8184')
      this.house(r, -0.22, 0.08, 0.92, b === 'waterMill' ? clay : '#335c68', false)
      // Distinct architectural silhouette per wheel (placed downstage-west so unoccluded on desktop & phone, clear of bench).
      if (b === 'waterMill') {
        // Timber beam overhang toward the wheel shaft + prominent pale board stack & spruce log cradle on west apron.
        this.box(r, 0.86, 0.88, -0.16, 0.58, 0.12, 0.16, timber)
        for (let n = 0; n < 3; n++) {
          this.cone(r, -1.52, 0.22 + (n === 2 ? 0.2 : 0), 0.18 + (n % 2) * 0.24, 0.24, 0.98, n === 1 ? '#8b5732' : '#714427', 0.24).rotation.x = Math.PI / 2
        }
        for (let n = 0; n < 3; n++) {
          this.box(r, -1.56, 0.15 + n * 0.1, -0.52, 0.54, 0.085, 0.86, n % 2 ? '#f0d8a8' : '#dfc088')
        }
      } else {
        // Carved pale limestone millstone set downstage-west facing the camera + cream flour sacks beside it.
        const stone = this.cone(r, -1.58, 0.36, -0.56, 0.82, 0.19, '#cfcec4', 0.82)
        stone.rotation.x = -0.45
        stone.rotation.z = 0.48
        const eye = this.cone(r, -1.58, 0.36, -0.56, 0.23, 0.21, '#53585c', 0.23)
        eye.rotation.x = -0.45
        eye.rotation.z = 0.48
        for (let n = 0; n < 2; n++) {
          this.ball(r, -1.44, 0.28, 0.02 + n * 0.34, 0.4, 0.44, 0.38, '#f3e7c9')
        }
      }
      // Low loading bench on the basin side, empty between deliveries.
      this.box(r, -0.74, 0.03, -1.06, 1.52, 0.16, 0.54, timber)
      for (const x of [-1.26, -0.22]) this.box(r, x, -0.22, -1.06, 0.13, 0.5, 0.44, '#93613c')
    } else if (b === 'bridge') {
      // Arched stone-pier & heavy-timber Portage Bridge spanning the gorge with twin glowing lanterns!
      for (const z of [-1.05, 1.05]) {
        this.box(r, 0, 0.05, z, 2.15, 0.95, 0.72, '#8b8a82')
        if (this.colors === 3) this.box(r, 0, 0.54, z, 2.18, 0.07, 0.74, '#e6eff2')
      }
      for (let n = -8; n <= 6; n++) {
        const dz = n * 0.28
        const height = bridgeDeck(s.z + dz)
        this.box(r, 0, height - 0.07, dz, 1.65, 0.14, 0.26, n % 2 ? '#b88550' : '#a47240')
      }
      for (const side of [-0.78, 0.78]) {
        this.box(r, side, 0.88, 0, 0.11, 0.12, 2.52, timber)
        if (this.colors === 3) this.box(r, side, 0.95, 0, 0.13, 0.05, 2.5, '#e6eff2')
        for (const pz of [-1.05, 0, 1.05]) this.box(r, side, 0.68, pz, 0.12, 0.48, 0.12, timber)
        // Diagonal timber arch braces beneath the deck framing the gorge channel.
        for (const dir of [-1, 1]) {
          this.box(r, side * 0.82, 0.42, dir * 0.56, 0.1, 0.1, 0.92, '#6c4228').rotation.x = dir * 0.42
        }
      }
      for (const pz of [-1.05, 1.05]) {
        this.box(r, -0.78, 1.15, pz, 0.1, 0.52, 0.1, timber)
        this.ball(r, -0.78, 1.46, pz, 0.28, 0.34, 0.28, amber)
        this.cone(r, -0.78, 1.67, pz, 0.34, 0.16, '#4a3222')
      }
    } else if (s.terrain === 'chute') {
      // Timber sluice raceway awaiting a Water sawmill or Gristmill.
      for (const side of [-0.95, 0.95]) this.box(r, side, 0.15, 0, 0.24, 0.48, 1.8, '#7a7f80')
      this.box(r, 0, 0.26, 0.68, 2.1, 0.14, 0.22, timber)
      this.box(r, 0, 0.26, -0.68, 2.1, 0.14, 0.22, timber)
    } else if (s.terrain === 'span') {
      // Stone bridge abutments waiting on opposite sides of the gorge.
      for (const z of [-1.05, 1.05]) this.box(r, 0, 0.05, z, 1.95, 0.72, 0.62, '#8b8a82')
    } else if (s.terrain === 'landing') {
      // Elevated Upper landing voyageur dock jutting west into the calm upper river channel!
      for (let n = 0; n < 5; n++) this.box(r, -0.55 - n * 0.28, 0.08, 0, 0.24, 0.12, 1.48, n % 2 ? '#c0905b' : '#ac7d4c')
      for (const pz of [-0.66, 0.66]) this.cone(r, -1.78, 0.18, pz, 0.16, 0.76, timber, 0.14)
      this.box(r, 0.55, 0.78, -0.55, 0.12, 1.56, 0.12, timber)
      this.ball(r, 0.55, 1.16, -0.55, 0.3, 0.36, 0.3, amber)
      this.cone(r, 0.55, 1.36, -0.55, 0.34, 0.14, '#4a3222')
      // Small crimson voyageur pennant flying east (clear of the Upper landing pin & dock).
      this.box(r, 0.77, 1.49, -0.55, 0.42, 0.16, 0.04, '#c9412e')
      this.box(r, 1.0, 1.48, -0.55, 0.14, 0.1, 0.04, '#c9412e')
      this.box(r, 0.55, 0.24, 0.45, 0.75, 0.42, 0.68, straw)
    } else if (s.terrain === 'rock') {
      this.shadow(r, 0, 0, 2.85, 2.25)
      for (let n = 0; n < 7; n++) this.box(r, Math.sin(n * 1.4), 0.26 + n * 0.06, Math.cos(n * 1.4) * 0.7, 0.88, 0.68 + n * 0.15, 0.74, n % 2 ? '#787d88' : '#b2b5b0')
    } else if (s.terrain === 'woods' && !p.cleared) {
      for (let n = 0; n < 5; n++) {
        const x = Math.sin(n * 1.35) * 1.05
        const z = Math.cos(n * 1.35) * 0.88
        if (n < Math.ceil(p.stock / 1.6)) this.tree(r, x, 0, z, 0.76 + n * 0.07, n + i)
        else this.cone(r, x, 0.17, z, 0.34, 0.34, timber, 0.34)
      }
    } else if (s.terrain === 'shore') {
      if (lotFrozen(g)) this.ball(r, 0, -0.1, -0.85, 1.05, 0.14, 1.05, '#2b5d6d')
      else if (s.shoal) {
        this.ball(r, 0, -0.13, -0.95, 2.25, 0.04, 1.15, '#68b9b5')
        for (const n of [-1, 0, 1]) this.ball(r, n * 0.56, -0.1, -0.95 + Math.abs(n) * 0.18, 0.42, 0.14, 0.24, '#b8e8da')
      }
    }

    this.merge(r)
    r.position.set(s.x, y0, s.z)
    const completed = b || (p.cleared ? 'c' : '')
    if (completed && this.previousStages[i] !== undefined && completed !== this.previousStages[i]) this.pop(r)
    this.previousStages[i] = completed
  }

  private person(i: number) {
    const root = new TransformNode('lot-neighbor-' + i, this.scene)
    const coat = ['#bb4831', '#355477', '#a04e29', '#415744', '#653f69', '#c19337', '#396462', '#92394a', '#33475e', '#ae6825', '#4c7051', '#7d4d6b'][i]
    this.cone(root, 0, 0.52, 0, 0.44, 0.48, coat, 0.34)
    this.ball(root, 0, 0.91, 0, 0.34, 0.39, 0.34, '#dcaa7a')
    this.cone(root, 0, 1.11, 0, 0.43, 0.21, i % 2 ? '#733a2c' : '#fff2d7', 0.24)
    for (const q of [-1, 1]) {
      this.box(root, 0.1 * q, 0.17, 0, 0.145, 0.34, 0.16, '#432f2c')
      this.box(root, 0.23 * q, 0.58, 0, 0.125, 0.41, 0.13, coat)
    }
    this.box(root, 0, 0.51, 0.31, 0.55, 0.24, 0.23, '#d39249')
    return root
  }

  private voyage(g: LotGame, seconds: number, elapsed: number, fraction: number) {
    if (!this.skiff) return
    const { hull, sail, provisions, repairs, wake } = this.skiff
    // The boat that took relief at Pointe now sits below Basin landing.
    // Tie both legs to the worker, so pause, fast-forward and reload agree.
    if (this.rapids) {
      const job = islandVisitJob(g)
      const visible = !g.celebrated && !lotFrozen(g) && (!!job || this.islandWaiting)
      hull.setEnabled(visible)
      if (!visible) return
      const t = job ? Math.min(1, Math.max(0, (job.age + fraction - job.walk) / job.work)) : 0
      const travel = this.motion ? Math.sin(Math.PI * t) : 0
      const bob = this.motion ? Math.sin(seconds * 2.3) : 0
      const landing = this.sites[hearthLot]
      hull.position.set(landing.x + Math.sin(2 * Math.PI * t) * travel * 1.3,
        -0.145 + bob * 0.038, rapidsShoreZ(landing.x) - 1.45 - travel * 3.3)
      hull.rotation.y = this.motion ? 0.12 + Math.PI * t : 0.12
      hull.rotation.x = bob * 0.031
      sail.scaling.y = 0.16 + travel * 0.84
      sail.rotation.y = -0.11 + 0.055 * bob
      provisions.setEnabled(!!job && (t < 0.5 ? !!job.cost.food : !!job.gain.food))
      repairs.setEnabled(!!job && (t < 0.5 ? !!job.cost.planks : !!job.gain.planks))
      wake.setEnabled(travel > 0.1)
      return
    }
    const final = this.gathering
    const leaving = final || this.departing
    const cargo = g.boats?.at(-1)?.action
    const visible = final || (!lotFrozen(g) && !g.celebrated && (leaving || !cargo || g.population >= 10))
    hull.setEnabled(visible)
    if (!visible) return
    const age = final ? elapsed : (performance.now() - this.launchedAt) / 1000
    const t = leaving ? Math.min(1, Math.max(0, (age - 0.65) / (final ? 5.3 : 4.95))) : 0
    const travel = t * t * (3 - 2 * t)
    const swell = this.motion ? Math.sin(seconds * 2.3) : 0
    const hoist = leaving ? Math.min(1, Math.max(0, age / 1.35)) : 0
    hull.position.set(-0.2 + travel * (final ? 3.1 : 9.4), -0.145 + 0.038 * swell, -10.79 - travel * (final ? 3 : 8.3))
    hull.rotation.y = 0.08 + 0.36 * travel + Math.sin(t * Math.PI) * 0.37
    hull.rotation.x = swell * 0.031
    sail.scaling.y = 0.07 + 0.93 * hoist
    sail.rotation.y = -0.11 + 0.055 * swell
    provisions.setEnabled(leaving && cargo === 'sendProvisions')
    repairs.setEnabled(leaving && cargo === 'sendRepairs')
    wake.setEnabled(t > 0.03 && t < 0.97)
    wake.scaling.x = 0.22 + Math.sin(t * Math.PI)
  }

  private rapidsVoyage(g: LotGame, seconds: number, elapsed: number) {
    if (!this.convoyRig) return
    const { root, moored, raft, canoes, wake, raftSweep, canoePaddles, raftGlow, canoeGlows } = this.convoyRig
    const final = this.gathering
    const leaving = final || this.departing
    const choice = g.convoy?.action
    const visible = final || (!lotFrozen(g) && (!g.celebrated || leaving))
    root.setEnabled(visible)
    if (!visible) return
    const age = final ? elapsed : (performance.now() - this.launchedAt) / 1000
    const t = leaving ? Math.min(1, Math.max(0, (age - castOff) / (5.6 - castOff))) : 0
    const travel = t * t * (3 - 2 * t)
    const swell = this.motion ? Math.sin(seconds * 2.4) : 0
    const u = this.sites[rapidsLandingLot]
    const z = u.z + 0.2 + travel * 6.8
    root.position.set(u.x - 2.85 - travel * 1.15, this.elevation(z) + 0.065 + 0.03 * swell, z)
    root.rotation.y = -0.15 * travel
    moored.setEnabled(!leaving && !choice)
    raft.setEnabled(leaving && choice === 'sendTimberRaft')
    canoes.setEnabled(leaving && choice === 'sendFlourCanoes')
    raftGlow.setEnabled(leaving && choice === 'sendTimberRaft')
    canoeGlows.forEach(glow => glow.setEnabled(leaving && choice === 'sendFlourCanoes'))
    const load = this.convoyRig.lastLoad
    load.root.setEnabled(leaving)
    if (leaving) {
      // Follow the carrier's shoulder, then lower this load onto the near
      // side of the vessel. Reopening a completed voyage skips the walk.
      const onRaft = choice === 'sendTimberRaft'
      load.boards.setEnabled(onRaft)
      load.flour.setEnabled(!onRaft)
      const handoff = final ? Math.min(1, Math.max(0, (age - dockArrival) / (castOff - dockArrival))) : 1
      const carried = 1 - handoff
      const pose = shoulderSpot(this.actors[0])
      load.root.rotation.y = pose.yaw * carried
      load.root.position.set(
        (pose.x - root.position.x) * carried + (onRaft ? 0.42 : 0.72) * handoff,
        (pose.y - root.position.y) * carried + (onRaft ? 0.77 : 0.55) * handoff + Math.sin(handoff * Math.PI) * 0.16,
        (pose.z - root.position.z) * carried + (onRaft ? 0.22 : 0.07) * handoff
      )
      const phase = Math.PI * Math.max(0, paddleStroke(age, onRaft))
      const stroke = this.motion ? Math.sin(phase) : 0
      const dip = this.motion ? Math.cos(phase) : 0
      raftSweep.rotation.y = 0.28 * stroke
      raftSweep.rotation.x = 0.22 + 0.08 * dip
      canoePaddles.forEach((paddle, idx) => {
        const s = idx === 0 ? stroke : -stroke
        const d = idx === 0 ? dip : -dip
        paddle.rotation.x = -0.35 + 0.58 * s
        paddle.rotation.z = (idx === 0 ? -1 : 1) * (0.24 + 0.12 * d)
      })
      raftGlow.visibility = 0.24 + (this.motion ? 0.04 * Math.sin(seconds * 5.2) : 0)
      canoeGlows.forEach((glow, idx) => {
        glow.visibility = 0.22 + (this.motion ? 0.035 * Math.sin(seconds * 5.2 + idx * 1.7) : 0)
      })
    }
    wake.setEnabled(t > 0.04 && t < 0.96)
    wake.scaling.z = 0.25 + Math.sin(t * Math.PI)
  }

  private atmosphere(g: LotGame, seconds: number, fraction: number) {
    const now = performance.now()
    for (const [node, started] of this.builtAt) {
      const t = this.motion ? Math.min(1, (now - started) / 330) : 1
      if (node.isDisposed() || t === 1) this.builtAt.delete(node)
      if (node.isDisposed()) continue
      const lift = t < 0.55 ? 0.84 + 0.22 * Math.sin((t / 0.55) * (Math.PI / 2)) : 1 + 0.03 * (1 + Math.cos(((t - 0.55) / 0.45) * Math.PI))
      node.scaling.y = lift
      node.position.y = this.elevation(node.position.z) + (lift - 1) * 0.5
    }
    const k = lotSeason(g)
    const evening = this.gathering || k === 3
    const flicker = this.motion ? 0.06 * Math.sin(seconds * 5.2) + 0.025 * Math.sin(seconds * 13.4) : 0
    // Distinct seasonal sky, sun angle, and daylight warmth across Spring, Summer, Autumn, Winter, and Gathering.
    this.scene.clearColor = this.gathering ? gatheringSky : seasonSky[k]
    if (this.gathering) {
      this.sun.direction.set(-0.7, -0.72, 0.65)
      this.sun.diffuse.set(0.92, 0.85, 0.78)
      this.sun.intensity = 0.26
      this.sky.intensity = 0.56
      this.sky.diffuse.set(0.74, 0.83, 0.96)
      this.sky.groundColor.set(0.42, 0.36, 0.34)
    } else if (k === 0) {
      this.sun.direction.set(-0.52, -1.0, 0.62)
      this.sun.diffuse.set(1, 0.99, 0.95)
      this.sun.intensity = 0.66
      this.sky.intensity = 0.76
      this.sky.diffuse.set(0.98, 1, 1)
      this.sky.groundColor.set(0.72, 0.62, 0.48)
    } else if (k === 1) {
      this.sun.direction.set(-0.42, -1.12, 0.55)
      this.sun.diffuse.set(1, 0.96, 0.87)
      this.sun.intensity = 0.72
      this.sky.intensity = 0.78
      this.sky.diffuse.set(1, 0.99, 0.96)
      this.sky.groundColor.set(0.79, 0.61, 0.44)
    } else if (k === 2) {
      this.sun.direction.set(-0.82, -0.74, 0.56)
      this.sun.diffuse.set(1, 0.83, 0.58)
      this.sun.intensity = 0.68
      this.sky.intensity = 0.72
      this.sky.diffuse.set(1, 0.93, 0.84)
      this.sky.groundColor.set(0.74, 0.49, 0.31)
    } else {
      this.sun.direction.set(-0.62, -0.85, 0.72)
      this.sun.diffuse.set(0.84, 0.91, 1)
      this.sun.intensity = 0.48
      this.sky.intensity = 0.74
      this.sky.diffuse.set(0.78, 0.88, 1)
      this.sky.groundColor.set(0.62, 0.69, 0.76)
    }
    this.mats.get(amber)?.emissiveColor.set((this.gathering ? 1.02 : evening ? 0.94 : 0.66) + flicker, 0.34 + flicker, 0.04)

    // Animated flickering hearth fire flame at Hearth / Point landing.
    const hs = this.sites[hearthLot]
    this.hearthFlame.setEnabled(!g.cold)
    if (!g.cold) {
      const sway = this.motion ? Math.sin(seconds * 7.8) * 0.05 : 0
      const stretch = this.motion ? 1 + 0.14 * Math.sin(seconds * 11.3) + 0.08 * Math.cos(seconds * 17.1) : 1
      this.hearthFlame.position.set(hs.x + sway, this.elevation(hs.z) + 0.36 * stretch, hs.z - 0.5)
      this.hearthFlame.scaling.set(0.95 + 0.08 * Math.cos(seconds * 9), stretch, 0.95 - 0.06 * Math.sin(seconds * 8.5))
      this.hearthFlame.rotation.z = sway * 2.2
    }

    // Warm light halos: hearth fire, Point landing beacon, gathering hall lanterns, Granaries & active ovens.
    const hallAt = lotHallSite(g)
    let li = 0
    const glowAt = (x: number, y: number, z: number, vis: number, scale = 1) => {
      if (li >= this.lights.length) return
      const m = this.lights[li++]
      m.setEnabled(true)
      m.position.set(x, y, z)
      m.scaling.setAll(scale)
      m.visibility = vis
    }
    if (!g.cold) glowAt(hs.x, this.elevation(hs.z) + 0.42, hs.z - 0.5, (evening ? 0.24 : 0.17) + flicker * 0.7, 1.0)
    if (this.headland) glowAt(hs.x - 1.9, this.elevation(hs.z) + 1.94, hs.z - 0.66, (evening ? 0.26 : 0.15) + flicker * 0.7, evening ? 1.02 : 0.82)
    if (this.rapids) {
      const us = this.sites[rapidsLandingLot]
      glowAt(us.x + 0.55, this.elevation(us.z) + 1.2, us.z - 0.55, (evening ? 0.28 : 0.16) + flicker * 0.7, evening ? 1.05 : 0.8)
      if (lotBridgeBuilt(g)) {
        const bs = this.sites[rapidsSpanLot]
        const by = this.elevation(bs.z)
        glowAt(bs.x - 0.78, by + 1.48, bs.z - 1.05, (evening ? 0.28 : 0.16) + flicker * 0.7, evening ? 1.0 : 0.78)
        glowAt(bs.x - 0.78, by + 1.48, bs.z + 1.05, (evening ? 0.28 : 0.16) + flicker * 0.7, evening ? 1.0 : 0.78)
      }
      // The wheel engages when the operator reaches the mill. The race
      // still runs past a stopped mill while its operator is away.
      const hasWheel = lotHasWaterPower(g)
      const operator = lotBusy(g, rapidsChuteLot)
      const working = operator && operator.age >= operator.walk && operator.age < operator.walk + operator.work
      const turning = hasWheel && !lotFrozen(g) && (working || this.gathering)
      if (this.waterwheel) {
        this.waterwheel.setEnabled(hasWheel)
        if (hasWheel) {
          const cs = this.sites[rapidsChuteLot]
          this.waterwheel.position.set(cs.x + 1.26, this.elevation(cs.z) + 0.54, cs.z - 0.58)
          const rotor = this.waterwheel.getChildren()[0] as TransformNode | undefined
          // Integrate instead of snapping back to a fixed spoke each stop.
          // Less than half a blade spacing per frame avoids backward motion.
          if (rotor && turning && this.motion) {
            rotor.rotation.x += Math.min(0.36, (now - this.lastWheelFrame) * (working ? 0.003 : 0.0016))
          }
        }
        this.lastWheelFrame = now
      }
      // Tumbling white-water cascade foam, west spillway rapids & spinning waterwheel paddle spray!
      const cs = this.sites[rapidsChuteLot]
      this.foam.forEach((m, i) => {
        const frozen = lotFrozen(g)
        if (i >= 14) {
          // Dedicated frothy spray beneath the rotating mill wheel paddles.
          m.setEnabled(!!turning)
          if (!turning) return
          const rate = working ? 1.35 : 0.78
          const u = this.motion ? (seconds * rate + (i - 14) * 0.5) % 1 : 0.35 + (i - 14) * 0.28
          const fz = cs.z - 0.58 - u * 0.72
          m.position.set(cs.x + 1.26 + (i === 14 ? -0.14 : 0.14), this.elevation(fz) + 0.1 + 0.14 * Math.sin(u * Math.PI), fz)
          m.scaling.set(0.52 + 0.55 * Math.sin(u * Math.PI), 1.4, 0.75 + 0.65 * u)
          m.visibility = (working ? 0.72 : 0.5) * Math.sin(u * Math.PI)
          return
        }
        m.setEnabled(!frozen)
        if (frozen) return
        if (i < 10) {
          // Curved gorge waterfall & springhead foam staying strictly within the wet channel (-7.2 .. +4.6).
          const u = this.motion ? (seconds * (0.5 + (i % 3) * 0.11) + i * 0.17) % 1 : (i * 0.17) % 1
          const lane = -6.8 + i * 1.24
          const fx = lane - u * 0.45 + Math.sin(u * 5.2 + i) * 0.14
          const fz = 2.18 - u * 1.52
          m.position.set(fx, this.elevation(fz) + 0.11, fz)
          m.scaling.set(0.62 + 0.78 * Math.sin(u * Math.PI), 1, 0.85 + 0.3 * Math.sin(u * Math.PI))
          m.visibility = 0.62 * Math.sin(u * Math.PI)
        } else {
          // Lower west spillway whitewater sweeping down toward West eddy (-9.2 .. -7.6).
          const kIdx = i - 10
          const u = this.motion ? (seconds * (0.42 + (kIdx % 2) * 0.12) + kIdx * 0.25) % 1 : (kIdx * 0.25) % 1
          const fz = 0.45 - u * 3.85
          const fx = -8.65 + (kIdx % 2 ? 0.55 : -0.35) - u * 0.4
          m.position.set(fx, this.elevation(fz) + 0.08, fz)
          m.scaling.set(0.48 + 0.5 * Math.sin(u * Math.PI), 1, 1.35)
          m.visibility = 0.48 * Math.sin(u * Math.PI)
        }
      })
    }
    if (this.gathering && hallAt >= 0) {
      const s = this.sites[hallAt]
      glowAt(s.x - 1.6, this.elevation(s.z) + 2.0, s.z - 0.95, 0.26 + flicker * 0.7, 1.08)
      glowAt(s.x + 1.6, this.elevation(s.z) + 2.0, s.z - 0.95, 0.26 + flicker * 0.7, 1.08)
    }
    // Spinning sawmill blades & glowing active oven fireboxes!
    let bi = 0
    let oi = 0
    g.plots.forEach((p, i) => {
      const s = this.sites[i]
      const y = this.elevation(s.z)
      const busy = lotBusy(g, i)
      if (p.building === 'mill' && bi < this.blades.length) {
        const blade = this.blades[bi++]
        blade.setEnabled(true)
        const sawing = busy?.cue === 'saw' && busy.age >= busy.walk && busy.age < busy.walk + busy.work
        const jitter = sawing && this.motion ? 0.015 * Math.sin(seconds * 42) : 0
        // Sit on the front edge of the bench, clear of the roof in the high camera.
        blade.position.set(s.x + 0.56, y + 0.56 + jitter, s.z - 0.84)
        const rotor = blade.getChildren()[0] as TransformNode | undefined
        if (rotor) rotor.rotation.y = sawing && this.motion ? seconds * 12 : 0
      }
      if (p.building === 'oven' && oi < this.ovenGlows.length) {
        const baking = !!busy && busy.what === 'Baking'
        const glow = this.ovenGlows[oi++]
        glow.setEnabled(baking)
        if (baking) {
          const pulse = this.motion ? 0.12 * Math.sin(seconds * 8.5 + i) : 0
          glow.position.set(s.x, y + 0.39, s.z - 1.02)
          glow.scaling.set(1 + pulse, 1 + pulse * 1.2, 1)
          glow.visibility = 0.68 + pulse
          glowAt(s.x, y + 0.45, s.z - 1.08, 0.2 + flicker * 0.6, 0.68)
        }
      }
      if (p.building === 'granary' && evening) {
        glowAt(s.x - 0.98, y + 1.32, s.z - 0.95, 0.21 + flicker * 0.6, 0.72)
      }
    })
    for (let i = li; i < this.lights.length; i++) this.lights[i].setEnabled(false)
    for (let i = bi; i < this.blades.length; i++) this.blades[i].setEnabled(false)
    for (let i = oi; i < this.ovenGlows.length; i++) this.ovenGlows[i].setEnabled(false)

    // Subtle expanding shoreline ripples around built piers, wharves, Point landing dock & Upper landing in open water.
    let ri = 0
    if (!lotFrozen(g) && this.motion) {
      const peak = this.gathering ? 0.22 : 0.3
      const rippleAt = (x: number, z: number, seed: number, y = -0.11) => {
        if (ri >= this.ripples.length) return
        const m = this.ripples[ri++]
        const u = (seconds * 0.34 + seed * 0.37) % 1
        m.setEnabled(true)
        m.position.set(x, y, z)
        m.scaling.set(0.55 + u * 1.08, 1, 0.42 + u * 0.8)
        m.visibility = peak * Math.sin(u * Math.PI)
      }
      if (this.headland) rippleAt(hs.x, hs.z - 2.65, 0.2)
      if (this.rapids) {
        const us = this.sites[rapidsLandingLot]
        rippleAt(us.x - 2.35, us.z + 0.15, 0.45, 0.955)
      }
      g.plots.forEach((p, i) => {
        if (p.building === 'pier' || p.building === 'wharf') {
          const s = this.sites[i]
          rippleAt(s.x, s.z - (p.building === 'pier' ? 1.85 : 1.75), i + 1)
        }
      })
    }
    for (let i = ri; i < this.ripples.length; i++) this.ripples[i].setEnabled(false)

    for (const [stand, crown] of this.crowns) {
      const phase = seconds * 1.45 - stand.position.x * 0.22 + stand.position.z * 0.12
      const drift = seconds ? (0.68 * Math.sin(phase) + 0.3 * Math.sin(phase * 1.8)) * (lotFrozen(g) ? 0.45 : 1) : 0
      const edge = stand.parent === this.ground
      crown.position.x = (edge ? 0.08 : 0.045) * drift
      crown.rotation.z = edge ? 0 : -0.03 * drift
    }

    this.glints.forEach((m, i) => {
      m.setEnabled(!lotFrozen(g))
      if (lotFrozen(g)) return
      const t = (seconds * (0.18 + rand(i) * 0.1) + rand(i + 200) * 11) % 1
      if (this.rapids && i >= 22) {
        // Calm sunlit glints drifting gently along the elevated upper river channel above the falls.
        const u = i - 22
        const z = 11.8 - ((u * 1.45 + t * 3.2) % 8.4)
        const x = -11.4 + (u % 3) * 1.15 + Math.sin(u * 2.1 + t * 3) * 0.25
        const gy = z >= 6.8 ? 1.135 : z > 6.1 ? 0.965 + ((z - 6.1) / 0.7) * 0.17 : 0.965
        m.position.set(x, gy, z)
        m.scaling.x = 0.35 + 0.95 * Math.sin(t * Math.PI)
        m.visibility = 0.58 * Math.sin(t * Math.PI)
        return
      }
      const x = -14 + ((i * 1.35 + t * 4.5) % 28)
      const z = this.shoreZ(x) - 1.2 - rand(i + 40) * 4.5
      m.position.set(x, -0.1, z)
      m.scaling.x = 0.4 + 1.4 * Math.sin(t * Math.PI)
      m.visibility = 0.72 * Math.sin(t * Math.PI)
    })

    // The barge waits for the worker, heads into the channel, then docks with the return cargo.
    const wharfIdx = g.plots.findIndex(p => p.building === 'wharf')
    this.barge.setEnabled(wharfIdx >= 0 && !lotFrozen(g))
    if (wharfIdx >= 0 && !lotFrozen(g)) {
      const ws = this.sites[wharfIdx]
      const trade = lotBusy(g, wharfIdx)
      const bob = this.motion ? 0.04 * Math.sin(seconds * 2.4) : 0
      const t = trade?.kind === 'trade' ? Math.max(0, Math.min(1, (trade.age + fraction - trade.walk) / trade.work)) : 0
      const side = Math.sign(ws.x)
      const travel = this.motion ? Math.sin(t * Math.PI) : 0
      this.tradeLoad.setEnabled(t > 0 && t < 0.5)
      this.tradeReturn.setEnabled(t >= 0.5)
      this.barge.position.set(ws.x + side * travel * Math.cos(t * Math.PI) * 1.94, -0.085 + bob, ws.z - 2.42 - travel * 3.55)
      this.barge.rotation.y = side * travel * Math.cos(t * Math.PI)
    }

    let emitters = 0
    const plume = (x: number, h: number, z: number) => {
      if (emitters >= 12) return
      const seed = emitters++
      for (let i = 0; i < 5; i++) {
        const m = this.smoke[seed * 5 + i]
        const p = (seconds * 0.26 + i / 5 + rand(seed)) % 1
        m.setEnabled(true)
        m.position.set(x + p * p * 0.9 + Math.sin(p * 6 + seconds + seed) * p * 0.2, h + p * 2.1, z + p * 0.16)
        m.visibility = 0.5 * (1 - p)
        m.scaling.setAll(0.6 + p * 1.05)
      }
    }
    if (!g.cold) {
      plume(this.sites[hearthLot].x, 0.75, this.sites[hearthLot].z - 0.5)
      g.plots.forEach((p, i) => {
        const s = this.sites[i]
        const y = this.elevation(s.z)
        if (p.building === 'house') plume(s.x + 0.68, y + 2.18, s.z + 0.24)
        if (p.building === 'oven' && lotBusy(g, i)?.what === 'Baking') plume(s.x + 0.36, y + 1.92, s.z + 0.13)
        if (p.building === 'hall') plume(s.x + 0.82, y + 2.6, s.z + 0.34)
      })
    }
    for (let i = emitters * 5; i < this.smoke.length; i++) this.smoke[i].setEnabled(false)
  }

  private cargoFor(j: LotJob): LotResource {
    const bag = j.kind === 'trade' ? j.cost : j.gain
    for (const k of ['food', 'grain', 'planks', 'stone', 'logs'] as const) {
      if ((bag[k] ?? 0) > 0) return k
    }
    return j.cue === 'paddle' ? 'food' : j.cue === 'soil' ? 'grain' : j.cue === 'saw' ? 'planks' : j.cue === 'chisel' ? 'stone' : 'logs'
  }

  render(g: LotGame, fraction: number) {
    this.state = g
    const now = performance.now()
    const ambient = this.motion ? now / 1000 : 0
    const focus = this.gathering ? -1 : this.hover >= 0 ? this.hover : this.selected
    this.marker.setEnabled(focus >= 0)
    if (focus >= 0) {
      const t = this.sites[focus]
      const pulse = focus === this.selected && this.motion ? 0.035 * Math.sin(ambient * 3.4) : 0
      this.marker.position.set(t.x, this.elevation(t.z) + 0.16, t.z)
      this.marker.scaling.setAll((focus === this.selected ? 1.05 : 0.94) + pulse)
    }

    // Show delivery/woodlot radius ring when selecting a Granary/Wood yard or previewing one!
    const selSite = this.selected >= 0 ? this.sites[this.selected] : undefined
    const selBld = this.selected >= 0 ? g.plots[this.selected].building : undefined
    const ringR =
      this.previewRadius > 0
        ? this.previewRadius
        : selBld === 'granary'
          ? 6.8
          : selBld === 'yard' || (selSite && isStandingWood(g, this.selected))
            ? 6.2
            : 0
    this.radiusRing.setEnabled(!this.gathering && this.selected >= 0 && ringR > 0)
    if (this.radiusRing.isEnabled() && selSite) {
      this.radiusRing.position.set(selSite.x, this.elevation(selSite.z) + 0.22, selSite.z)
      this.radiusRing.scaling.set(ringR * 2, 1, ringR * 2)
      this.ringMat.alpha = this.motion ? 0.66 + 0.12 * Math.sin(ambient * 2.8) : 0.72
    }

    if (lotSeason(g) !== this.colors) this.buildTerrain(lotSeason(g))
    if (this.dirty) this.resize()

    this.sites.forEach((_, i) => this.renderPlot(g, i))
    this.footpaths(g)

    if (this.gathering && !this.motion) this.partyStart = -5000
    const elapsed = (now - this.partyStart) / 1000
    const hallAt = lotHallSite(g)
    const table = hallAt >= 0 ? this.sites[hallAt] : this.sites[hearthLot]
    const bridge = this.rapids && lotBridgeBuilt(g)

    for (const gear of this.tackle) gear.root.setEnabled(false)
    let rodIdx = 0
    let delivering = false

    this.actors.forEach((r, i) => {
      r.setEnabled(i < g.population)
      if (i >= g.population) return
      const j = g.jobs.find(t => t.id === i)
      const origin = landingSpot(i, this.mapMode)
      let x = origin.x
      let z = origin.z
      let step = 0
      let leftArm = 0
      let rightArm = 0
      let shoulder = false
      let batch = -1
      let deck = 0
      let loaded = false
      let cargo: LotResource = 'logs'

      if (this.gathering) {
        let t = Math.min(1, elapsed / (1.3 + 0.1 * i))
        if (this.rapids) {
          const path = convoyWalk(i, elapsed)
          t = path.t
          x = path.x
          z = path.z
          shoulder = i === 0 && elapsed < castOff
          if (i === 0 && x < this.sites[rapidsLandingLot].x - 0.36) deck = 0.12
          r.rotation.y = t < 1 || shoulder ? path.yaw : -1.56 + 0.86 * Math.min(1, Math.max(0, elapsed - castOff) / 3)
        } else if (this.headland) {
          const across = i % 6
          x = origin.x * (1 - t) + ((across - 2.5) * 0.64 + (i < 6 ? 0 : 0.14)) * t
          z = origin.z * (1 - t) + (table.z - 1.43 + (i < 6 ? 0 : 0.6)) * t
        } else {
          x = table.x + (i - (g.population - 1) / 2) * (0.48 + 0.1 * (1 - t))
          z = table.z - 2.45 - 1.1 * (1 - t)
        }
        step = t < 1 ? Math.sin(t * 13) : 0
        if (!this.rapids) r.rotation.y = 0.12 * Math.sin(ambient + i)
        rightArm = t < 1 ? step * 0.5 : -0.8 + 0.5 * Math.sin(2 * ambient + i * 1.4)
        leftArm = -step * 0.5
      } else if (j) {
        const age = j.age + fraction
        const back = age >= j.walk + j.work
        const pct = back ? 1 - (age - j.walk - j.work) / j.walk : Math.min(1, age / j.walk)
        // Workers visibly travel between their local Granary hub and the workplace!
        const a = j.hub === hearthLot ? origin : this.sites[j.hub]
        const b = this.sites[j.at]
        const route = bridge ? rapidsApproach(b, true) : this.paths[j.at]
        const trip = this.rapids && j.hub !== hearthLot ? granaryTrip(this.sites[j.hub], b, bridge) : null
        const path = trip ? followApproach(trip[0], trip.slice(1), pct)
          : j.hub !== hearthLot ? followApproach(this.paths[j.hub].at(-1)!, route.slice(-1), pct)
          : this.headland && b.terrain === 'shore' ? coastWalk(a, b, pct) : followApproach(a, route, pct)
        x = path.x
        z = path.z
        r.rotation.y = path.yaw + (back ? Math.PI : 0)
        const working = pct === 1
        const isFishing = j.cue === 'paddle' && b.terrain === 'shore'
        if (isFishing && g.plots[j.at].building === 'pier') {
          const onPier = Math.max(0, (pct - 0.78) / 0.22)
          z -= onPier * 1.48
          deck = 0.2 * onPier
        }
        if (this.motion) {
          if (working) {
            if (isFishing) {
              r.rotation.y = Math.PI
              const lift = Math.sin(age * 2.4 + i)
              rightArm = -1.08 - 0.16 * lift
              leftArm = -0.35
              if (rodIdx < this.tackle.length) {
                const { root, rod, line } = this.tackle[rodIdx++]
                root.setEnabled(true)
                root.position.set(x + 0.18, this.elevation(z) + deck, z - 0.15)
                root.rotation.y = Math.PI
                const rise = 0.45 + 0.16 * lift
                rod.position.set(0, 0.92 + rise * 0.45, 0.72)
                rod.rotation.x = -Math.atan2(rise, 1.45)
                line.scaling.y = 1.05 + rise
                line.position.y = line.scaling.y * 0.5 - 0.14
              }
            } else if (j.cue === 'saw') {
              const stroke = Math.sin(age * 8.5)
              rightArm = -0.78 + stroke * 0.45
              leftArm = -0.78 - stroke * 0.45
            } else if (j.cue === 'soil') {
              const sway = Math.sin(age * 4.2)
              rightArm = -0.55 + sway * 0.45
              leftArm = -0.45 - sway * 0.35
            } else {
              // Crisp two-beat axe / hammer / chisel strike!
              const beat = Math.sin(age * 6.4)
              rightArm = Math.sign(beat) * Math.pow(Math.abs(beat), 0.65) * 1.05
              leftArm = -0.25 + rightArm * 0.25
            }
          } else {
            step = Math.sin(pct * lotDist(a, b) * 5.5)
            leftArm = -step * 0.5
            rightArm = step * 0.5
          }
        }
        loaded = j.kind === 'trade' ? !back : back && !j.plan
        if (loaded) cargo = this.cargoFor(j)
        if (this.millLoad && (j.what === 'Grinding' || j.what === 'Water sawing')) {
          batch = (age - j.walk) / j.work
          if (batch < 0) {
            loaded = true
            cargo = j.what === 'Water sawing' ? 'logs' : 'grain'
          } else {
            loaded = false
            shoulder = batch >= 0.9
            if (!back && batch > 0.84) r.rotation.y += Math.PI * (batch - 0.84) / 0.16
          }
        }
      } else {
        const glance = this.motion ? 0.18 * Math.sin(ambient * 0.85 + i * 1.9) : 0
        const other = i ^ 1
        const face = this.rapids && !g.jobs.some(job => job.id === other) ? landingSpot(other, this.mapMode) : this.sites[hearthLot]
        r.rotation.y = Math.atan2(face.x - x, face.z - z) + glance
        const idleSway = this.motion ? 0.12 * Math.sin(ambient * 1.8 + i * 1.3) : 0
        leftArm = -0.18 + idleSway
        rightArm = -0.18 - idleSway
      }

      if (bridge && Math.abs(x - this.sites[rapidsSpanLot].x) < 0.78 && z > -0.75 && z < 3.2) {
        deck = Math.max(0, this.elevation(this.sites[rapidsSpanLot].z) + bridgeDeck(z) - this.elevation(z))
      }
      r.position.set(x, this.elevation(z) + deck + 0.06 + Math.abs(step) * 0.05, z)
      if (batch >= 0) {
        this.millDelivery(r, j?.what === 'Water sawing', batch)
        delivering = true
      }
      const parts = r.getChildMeshes()
      parts[3].rotation.x = step * 0.6
      parts[5].rotation.x = -step * 0.6
      parts[4].rotation.x = loaded ? -0.9 : leftArm
      parts[6].rotation.x = shoulder ? -2.56 : loaded ? -0.9 : rightArm
      parts[7].setEnabled(loaded)
      if (loaded) parts[7].material = this.cargoMats.get(cargo) ?? parts[7].material
    })

    if (!delivering) this.millLoad?.root.setEnabled(false)
    this.voyage(g, ambient, elapsed, fraction)
    this.rapidsVoyage(g, ambient, elapsed)
    this.atmosphere(g, ambient, fraction)
    this.scene.render()
  }
}
