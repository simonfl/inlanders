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
import {
  barnSite,
  centerDrift,
  eastDrift,
  hasBarn,
  ironRunners,
  outpostMeta,
  passSite,
  relaySite,
  roadBusy,
  roadDist,
  roadPath,
  roadSites,
  westDrift,
  type RoadGame,
  type RoadPoint,
} from './winterRoad.ts'

const rand = (i: number) => Math.abs(Math.sin(i * 478.13 + 16.7) * 1943.88) % 1
const creekX = (z: number) => 10.9 + 1.3 * Math.sin((z + 2) * 0.34) - (z < -2 ? 2.1 * Math.exp(-((z + 4.5) ** 2) / 5.5) : 0)
const timber = '#6d452e'
const clay = '#a84d35'
const straw = '#e8c179'
const snow = '#eef5f8'
const amber = '#ffc455'
const winterDaySky = Color4.FromHexString('#c3d8e3ff')
const winterDuskSky = Color4.FromHexString('#7c9cb2ff')

export class RoadView {
  engine: Engine
  scene: Scene
  camera: ArcRotateCamera
  mats = new Map<string, StandardMaterial>()
  ground?: TransformNode
  plots: TransformNode[] = []
  keys: string[] = []
  actors: TransformNode[] = []
  travelers: TransformNode[] = []
  travelerLanterns: TransformNode[] = []
  sled: TransformNode
  convoySleds: TransformNode[] = []
  smoke: Mesh[] = []
  lights: Mesh[] = []
  private hearthFlame!: Mesh
  private passFlame!: Mesh
  marker: Mesh
  private crowns = new Map<TransformNode, TransformNode>()
  private builtAt = new Map<TransformNode, number>()
  private previousStages: string[] = []
  private sun: DirectionalLight
  private sky: HemisphericLight
  private readonly reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
  private get motion() {
    return !this.reducedMotion.matches
  }
  selected = -1
  hover = -1
  onSelect: (site: number) => void = () => {}
  gathering = false
  partyStart = 0
  private state?: RoadGame
  private dirty = true
  private overview?: { target: Vector3; zoom: number }
  zoom = 1

  constructor(public canvas: HTMLCanvasElement) {
    this.engine = new Engine(canvas, true, { stencil: true }, true)
    this.engine.setHardwareScalingLevel(1 / Math.min(window.devicePixelRatio || 1, 1.75))
    this.scene = new Scene(this.engine)
    this.scene.clearColor = Color4.FromHexString('#c3d8e3ff')
    this.camera = new ArcRotateCamera('overlook', -Math.PI * 0.48, 0.76, 48, new Vector3(0, 0, 1.9), this.scene)
    this.camera.mode = Camera.ORTHOGRAPHIC_CAMERA
    this.sky = new HemisphericLight('winter-sky', new Vector3(0, 1, 0), this.scene)
    this.sky.intensity = 0.78
    this.sky.diffuse.set(0.87, 0.93, 1)
    this.sky.groundColor = Color3.FromHexString('#95afc2')
    this.sun = new DirectionalLight('winter-sun', new Vector3(-0.55, -1, 0.65), this.scene)
    this.sun.intensity = 0.54
    new ResizeObserver(() => {
      this.dirty = true
    }).observe(canvas)

    this.marker = MeshBuilder.CreateTorus('Site focus', { diameter: 3.1, thickness: 0.12, tessellation: 44 }, this.scene)
    const focus = new StandardMaterial('AmberFocus', this.scene)
    focus.emissiveColor = Color3.FromHexString('#ffd361')
    this.marker.material = focus

    this.sled = this.makeSled('Winter sled', false)
    this.sled.setEnabled(false)
    for (let i = 0; i < 2; i++) {
      const s = this.makeSled('Convoy sled ' + i, true)
      s.setEnabled(false)
      this.convoySleds.push(s)
    }

    for (let i = 0; i < 10; i++) this.actors.push(this.person(i, false))
    // 4 recognizable stranded convoy travelers in warm cream/scarlet/gold winter cloaks!
    for (let i = 0; i < 4; i++) {
      const t = this.person(i, true)
      const lantern = new TransformNode('Traveler lantern ' + i, this.scene)
      this.box(lantern, 0, 0, 0, 0.2, 0.26, 0.2, amber)
      this.ball(lantern, 0, 0, 0, 0.56, 0.54, 0.56, amber).visibility = 0.28
      lantern.parent = t
      lantern.position.set(0.32, 0.68, 0.28)
      this.travelers.push(t)
      this.travelerLanterns.push(lantern)
    }

    const air = new TransformNode('Winter air', this.scene)
    for (let i = 0; i < 10 * 5; i++) this.smoke.push(this.ball(air, 0, 0, 0, 0.28, 0.26, 0.24, '#fff8eb'))
    for (let i = 0; i < 6; i++) {
      const halo = MeshBuilder.CreateSphere('Glow', { diameterX: 1.5, diameterY: 0.75, diameterZ: 1.5, segments: 10 }, this.scene)
      this.lights.push(this.paint(halo, air, 0, 0, 0, amber))
    }
    this.hearthFlame = this.cone(air, 0, 0, 0, 0.64, 0.86, '#ff8936', 0.05)
    this.passFlame = this.cone(air, 0, 0, 0, 0.62, 0.88, '#ff8936', 0.06)
    this.hearthFlame.setEnabled(false)
    this.passFlame.setEnabled(false)

    this.buildValley()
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
    // Keep all 3 lit outposts + Relay post arrival square visible in the homecoming finale!
    const w = this.gathering ? Math.max(9.8, 7.6 * a) : Math.max(12.2, 9.5 * a) / this.zoom
    this.camera.orthoLeft = -w
    this.camera.orthoRight = w
    this.camera.orthoTop = w / a
    this.camera.orthoBottom = -w / a
    this.camera.getProjectionMatrix(true)
  }

  watch(at: number) {
    const site = roadSites[at]
    const home = roadSites[relaySite]
    const aspect = this.canvas.clientWidth / this.canvas.clientHeight
    const reach = Math.max(5.4, Math.abs(site.x - home.x) / 2 + 2.8, (Math.abs(site.z - home.z) * 0.4 + 3.2) * aspect)
    this.overview = { target: this.camera.target.clone(), zoom: this.zoom }
    this.camera.target.set((site.x + home.x) / 2, 0, (site.z + home.z) / 2 + 0.3)
    this.zoom = Math.max(1, 12.2 / reach)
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
    this.camera.target.set(0, 0, 1.9)
    this.resize()
  }

  hit(x: number, y: number) {
    const g = this.state
    if (!g) return -1
    const scale = this.canvas.clientWidth / (2 * this.camera.orthoRight!)
    let best = 1
    let found = -1
    roadSites.forEach((s, i) => {
      const h = s.terrain === 'trees' || s.terrain === 'outpost' || s.terrain === 'relay' ? 2.1 : s.terrain === 'pass' ? 2.4 : 1.3
      const low = this.project(s, 0)
      const top = this.project(s, h)
      const dx = (x - low.x) / Math.max(23, scale * 1.65)
      const dy = (y - Math.min(low.y, Math.max(top.y, y))) / Math.max(20, scale * 0.9)
      const score = dx * dx + dy * dy
      if (score < best) {
        best = score
        found = i
      }
    })
    return found
  }

  inputs() {
    const c = this.canvas
    const surface = c.parentElement!
    const pts = new Map<number, RoadPoint>()
    let pinch = 0
    let tap: number | null = null
    const locate = (e: PointerEvent) => {
      const pin = (e.target as Element).closest<HTMLElement>('[data-site]')
      if (pin) {
        const r = pin.getBoundingClientRect()
        if (Math.hypot(e.clientX - r.left - 22, e.clientY - r.top - 22) < 17) return Number(pin.dataset.site)
      }
      const rect = c.getBoundingClientRect()
      return this.hit(e.clientX - rect.left, e.clientY - rect.top)
    }
    surface.onpointerdown = e => {
      if ((e.target as Element).closest('#zoom') || e.button !== 0) return
      tap = pts.size ? null : locate(e)
      surface.setPointerCapture(e.pointerId)
      pts.set(e.pointerId, { x: e.clientX, z: e.clientY })
    }
    surface.onpointerleave = () => {
      this.hover = -1
    }
    surface.onpointermove = e => {
      const prev = pts.get(e.pointerId)
      if (!prev) {
        this.hover = e.pointerType === 'mouse' ? locate(e) : -1
        return
      }
      const cur = { x: e.clientX, z: e.clientY }
      if (tap !== null && roadDist(prev, cur) < 9) return
      this.overview = undefined
      tap = null
      this.hover = -1
      pts.set(e.pointerId, cur)
      if (pts.size === 2) {
        const [a, b] = [...pts.values()]
        const d = roadDist(a, b)
        if (pinch > 0) this.scale(d / pinch)
        pinch = d
      } else {
        const factor = (2 * this.camera.orthoRight!) / c.clientWidth
        const t = this.camera.target
        t.x = Math.min(9, Math.max(-9, t.x - (cur.x - prev.x) * factor))
        t.z = Math.min(11, Math.max(-7, t.z + ((cur.z - prev.z) * factor) / 0.72))
      }
    }
    surface.onpointerup = surface.onpointercancel = e => {
      if (!pts.delete(e.pointerId)) return
      const target = tap
      tap = null
      pinch = 0
      if (e.type === 'pointercancel' || target === null) return
      this.onSelect(target)
    }
    surface.onwheel = e => {
      e.preventDefault()
      this.scale(e.deltaY > 0 ? 0.91 : 1.1)
    }
  }

  project(p: RoadPoint, height = 0.25) {
    return Vector3.Project(
      new Vector3(p.x, height, p.z),
      Matrix.Identity(),
      this.scene.getTransformMatrix(),
      this.camera.viewport.toGlobal(this.canvas.clientWidth, this.canvas.clientHeight)
    )
  }

  private paint(m: Mesh, parent: TransformNode, x: number, y: number, z: number, c: string) {
    let mat = this.mats.get(c)
    if (!mat) {
      mat = new StandardMaterial(c, this.scene)
      mat.diffuseColor = Color3.FromHexString(c)
      mat.specularColor.set(0, 0, 0)
      if (c === amber || c === '#ff8936' || c === '#ff6a2b') mat.emissiveColor.set(0.68, 0.28, 0.03)
      if (c === '#66c0eb') mat.emissiveColor.set(0.08, 0.24, 0.38)
      this.mats.set(c, mat)
    }
    m.material = mat
    m.parent = parent
    m.position.set(x, y, z)
    m.isPickable = false
    return m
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

  private merge(r: TransformNode) {
    const canopy = this.crowns.get(r)
    if (canopy) this.merge(canopy)
    const children = r.getChildMeshes(!!canopy) as Mesh[]
    if (children.length < 2) return
    const mesh = Mesh.MergeMeshes(children, true, true, undefined, false, true)
    if (mesh) {
      mesh.parent = r
      mesh.isPickable = false
    }
  }

  private pine(r: TransformNode, x: number, z: number, s: number) {
    this.ball(r, x - 0.2 * s, 0.03, z + 0.2 * s, 1.45 * s, 0.04, 1.2 * s, '#b6cad6')
    this.cone(r, x, 0.48 * s, z, 0.22 * s, 1.0 * s, timber, 0.12 * s)
    let crown = this.crowns.get(r)
    if (!crown) {
      crown = new TransformNode('Canopy', this.scene)
      crown.parent = r
      this.crowns.set(r, crown)
      const base = r
      base.onDisposeObservable.add(() => this.crowns.delete(base))
    }
    this.cone(crown, x, 1.25 * s, z, 1.42 * s, 1.85 * s, '#365f62')
    this.cone(crown, x, 1.92 * s, z, 1.05 * s, 1.48 * s, '#dcebf0')
  }

  private cabin(r: TransformNode, x: number, z: number, s: number, roof: string, lit: boolean) {
    const sh = MeshBuilder.CreateCylinder('sh', { diameter: 1, height: 0.012, tessellation: 16 }, this.scene)
    this.paint(sh, r, x - 0.1 * s, 0.052, z + 0.12 * s, '#aec2d0')
    sh.scaling.set(2.24 * s, 1, 1.66 * s)
    this.box(r, x, 0.52 * s, z, 2.08 * s, 1.04 * s, 1.44 * s, '#e8cfa4')
    this.box(r, x, 0.12 * s, z, 2.18 * s, 0.2 * s, 1.54 * s, '#857d76')
    const win = lit ? amber : '#5b7285'
    for (const side of [-1, 1]) {
      this.box(r, x, 1.3 * s, z + side * 0.43 * s, 2.42 * s, 0.14 * s, 1.22 * s, snow).rotation.x = side * 0.74
      this.box(r, x, 1.21 * s, z + side * 0.44 * s, 2.36 * s, 0.08 * s, 1.18 * s, roof).rotation.x = side * 0.74
      this.box(r, x + side * 0.65 * s, 0.62 * s, z - 0.74 * s, 0.38 * s, 0.42 * s, 0.08 * s, win)
      this.box(r, x + side * 0.99 * s, 0.62 * s, z - 0.73 * s, 0.11 * s, 1.06 * s, 0.09 * s, timber)
    }
    this.box(r, x, 1.71 * s, z, 2.44 * s, 0.1 * s, 0.12 * s, '#5c3c28')
    this.box(r, x, 0.06 * s, z - 0.9 * s, 0.66 * s, 0.09 * s, 0.3 * s, '#969ca1')
    this.box(r, x + 1.16 * s, 0.24 * s, z + 0.06 * s, 0.25 * s, 0.38 * s, 0.7 * s, '#825230')
    this.box(r, x, 0.44 * s, z - 0.76 * s, 0.46 * s, 0.8 * s, 0.1 * s, '#4c5f5a')
    this.box(r, x + 0.66 * s, 1.55 * s, z + 0.22 * s, 0.34 * s, 1.12 * s, 0.36 * s, '#9c7b63')
    this.box(r, x + 0.66 * s, 2.1 * s, z + 0.22 * s, 0.42 * s, 0.13 * s, 0.44 * s, timber)
    for (let i = 0; i < 5; i++) this.box(r, x, (1.04 + 0.13 * i) * s, z, 2.04 * s, 0.14 * s, (1.36 - i * 0.26) * s, '#ba9161')
  }

  private makeSled(name: string, heavy: boolean) {
    const r = new TransformNode(name, this.scene)
    const len = heavy ? 2.15 : 1.55
    const w = heavy ? 1.04 : 0.82
    for (const q of [-1, 1]) {
      this.box(r, q * (w * 0.42), 0.08, 0, 0.09, 0.12, len, '#5f402c')
      this.box(r, q * (w * 0.42), 0.2, len * 0.54, 0.09, 0.11, 0.36, '#5f402c').rotation.x = -0.65
      this.box(r, q * (w * 0.42), 0.34, 0, 0.08, 0.24, len * 0.72, '#8b5734')
    }
    this.box(r, 0, 0.22, -0.04, w, 0.1, len * 0.82, '#a77447')
    this.box(r, 0, 0.54, -0.18, w * 0.76, 0.5, len * 0.48, heavy ? '#c58a42' : '#b77f45')
    this.box(r, 0, 0.8, -0.18, w * 0.8, 0.08, len * 0.5, snow)
    this.box(r, 0, 0.66, len * 0.36, 0.26, 0.32, 0.26, amber)
    this.ball(r, 0, 0.66, len * 0.36, 0.75, 0.7, 0.75, amber).visibility = 0.28
    return r
  }

  private buildValley() {
    this.ground?.dispose()
    const r = (this.ground = new TransformNode('Winter valley', this.scene))
    this.box(r, 0, -0.26, 2, 76, 0.22, 68, '#97c7d9')

    const v = new VertexData()
    const pos: number[] = []
    const idx: number[] = []
    const cols: number[] = []
    const steps = 80
    for (let i = 0; i <= steps; i++) {
      const z = -16 + (38 * i) / steps
      const bank = creekX(z)
      const row: [number, number, string][] = [
        [-28, 0, '#dce8ef'],
        [-11, 0, '#e6f0f5'],
        [bank - 1.2, 0, '#ebf3f7'],
        [bank - 0.3, -0.02, '#d5e5ee'],
        [bank + 0.15, -0.16, '#aad2e2'],
      ]
      for (const [x, y, c] of row) {
        pos.push(x, y, z)
        const shade = 0.97 + 0.03 * Math.cos(z * 0.5 + x * 0.15)
        const col = Color3.FromHexString(c).scale(shade)
        cols.push(col.r, col.g, col.b, 1)
      }
      if (i) {
        for (let j = 0; j < 4; j++) {
          const t = (i - 1) * 5 + j
          idx.push(t, t + 1, t + 5, t + 1, t + 6, t + 5)
        }
      }
    }
    v.positions = pos
    v.indices = idx
    v.colors = cols
    v.normals = pos.map((_, i) => (i % 3 === 1 ? 1 : 0))
    const m = new Mesh('Valley snow', this.scene)
    v.applyToMesh(m)
    const mat = new StandardMaterial('snow-turf', this.scene)
    mat.specularColor.set(0, 0, 0)
    mat.diffuseColor.set(0.95, 0.97, 0.99)
    mat.backFaceCulling = false
    m.material = mat
    m.parent = r
    m.isPickable = false
    m.onDisposeObservable.add(() => mat.dispose())

    this.box(r, 22, -0.01, 2, 19, 0.04, 42, '#dce9f0')

    // Snow-dusted winter road network with open central convoy road!
    const hub = { x: 0, z: -1.6 }
    const segments: [RoadPoint, RoadPoint][] = [
      [roadSites[relaySite], hub],
      [hub, roadSites[barnSite]],
      [roadSites[relaySite], roadSites[1]],
      [roadSites[relaySite], roadSites[2]],
      [hub, roadSites[westDrift]],
      [roadSites[westDrift], roadSites[7]],
      [hub, roadSites[centerDrift]],
      [roadSites[centerDrift], roadSites[8]],
      ...(['walk', 'ride'] as const).flatMap(plan => {
        const path = roadPath(passSite, plan).slice(2)
        return path.slice(1).map((b, i): [RoadPoint, RoadPoint] => [path[i], b])
      }),
      [hub, roadSites[eastDrift]],
      [roadSites[eastDrift], roadSites[9]],
    ]
    const roads = new TransformNode('Winter roads', this.scene)
    roads.parent = r
    for (const [a, b] of segments) {
      const len = roadDist(a, b)
      const track = this.box(roads, (a.x + b.x) / 2, 0.025, (a.z + b.z) / 2, 0.64, 0.02, len, '#c5d6e1')
      track.rotation.y = Math.atan2(b.x - a.x, b.z - a.z)
    }

    // Perimeter spruce woods — KEEP THE FOREGROUND ARRIVAL SQUARE (|x|<5.5, z in [-9.5..-3.5]) COMPLETELY OPEN!
    const edge = new TransformNode('Valley pines', this.scene)
    edge.parent = r
    for (let i = 0; i < 210; i++) {
      const x = rand(i) * 34 - 17
      const z = rand(400 + i) * 30 - 11
      if (x > creekX(z) - 1.2 && x < creekX(z) + 2.4) continue
      if (roadSites.some(s => roadDist(s, { x, z }) < 2.3)) continue
      if (Math.abs(x) < 10.0 && z > -8.6 && z < 11.2) continue
      this.pine(edge, x, z, 0.72 + rand(800 + i) * 0.72)
    }
    // Flanking cliffs on either side of High Pass (leaving the pass & waiting convoy wide open in center!).
    for (const side of [-1, 1]) {
      for (let n = 0; n < 5; n++) {
        this.box(
          edge,
          side * (3.5 + n * 1.15),
          0.65 + n * 0.25,
          8.6 + rand(n + 50) * 1.3,
          1.55,
          1.35 + n * 0.5,
          1.7,
          n % 2 ? '#8b99a6' : '#adc1cf'
        ).rotation.z = side * -0.14
      }
    }
    for (let i = 0; i < 36; i++) {
      const z = rand(910 + i) * 26 - 9
      const x = creekX(z) + 0.5 + rand(i) * 1.6
      this.box(edge, x, -0.12, z, 0.08, 0.02, 0.65 + rand(i) * 0.9, '#d8f0f7').rotation.y = 0.25 * Math.cos(z * 0.34)
    }
    this.merge(edge)
    this.merge(roads)
  }

  private pop(node: TransformNode) {
    if (this.motion) this.builtAt.set(node, performance.now())
  }

  private renderPlot(g: RoadGame, i: number) {
    const site = roadSites[i]
    const p = g.plots[i]
    const j = roadBusy(g, i)
    const out = site.outpost ? g.outposts[site.outpost] : undefined
    const key = [
      p.building,
      p.cleared,
      !!j,
      out ? [out.open, out.hauled, out.warmth, out.tethered].join(':') : '',
      i === passSite ? [g.passCleared, !!g.passBooked, !!g.celebrated].join(':') : '',
      i === relaySite ? [g.cold, !!g.celebrated, g.outposts.mill.hauled, g.outposts.timber.hauled, g.outposts.forge.hauled].join(':') : '',
      i === barnSite ? [p.autoSled, ironRunners(g)].join(':') : '',
    ].join('.')
    if (key === this.keys[i]) return
    this.keys[i] = key
    this.plots[i]?.dispose()
    const r = (this.plots[i] = new TransformNode(site.name, this.scene))

    if (i === relaySite) {
      // Wide, open lantern-lit Arrival Square between two warm Relay Post cottages!
      this.ball(r, 0, 0.03, -0.7, 6.8, 0.07, 4.6, '#d6e4ec')
      this.cabin(r, -2.4, 0.72, 0.88, clay, !g.cold)
      this.cabin(r, 2.4, 0.72, 0.88, '#365f65', !g.cold)
      for (let u = 0; u < 8; u++) this.ball(r, 0.45 * Math.cos(u * 0.78), 0.11, -1.55 + 0.45 * Math.sin(u * 0.78), 0.3, 0.24, 0.3, '#837b72')
      this.box(r, 0, 0.12, -1.55, 0.52, 0.1, 0.12, timber).rotation.y = 0.55
      this.box(r, 0, 0.14, -1.55, 0.52, 0.1, 0.12, '#5a3824').rotation.y = -0.65
      for (const q of [-1, 1]) {
        this.box(r, q * 2.95, 0.68, -1.15, 0.1, 1.36, 0.1, timber)
        this.box(r, q * 2.95, 1.38, -1.15, 0.28, 0.34, 0.28, amber)
      }
      // Tangible 3D rescue cargoes stacked visibly in the Relay Post yard as each sled haul arrives!
      if (g.outposts.mill.hauled) {
        // Flour sacks on west side of square.
        for (let n = 0; n < 3; n++) this.ball(r, -1.65 + n * 0.36, 0.26, -0.55, 0.4, 0.46, 0.36, '#f6e7c5')
      }
      if (g.outposts.timber.hauled) {
        // Bound corduroy pass stakes on north-west yard.
        for (let n = 0; n < 4; n++) this.cone(r, -1.1, 0.18 + Math.floor(n / 2) * 0.22, 0.8 + (n % 2) * 0.26, 0.22, 1.1, '#986137', 0.22).rotation.z = Math.PI / 2
      }
      if (g.outposts.forge.hauled) {
        // Heavy iron tow chain rack on east side of square.
        this.box(r, 1.7, 0.25, -0.55, 0.75, 0.36, 0.52, '#4e5864')
        this.box(r, 1.7, 0.48, -0.55, 0.62, 0.16, 0.38, '#7c8996')
      }
    } else if (site.terrain === 'trees') {
      for (let n = 0; n < 5; n++) {
        this.pine(r, Math.sin(n * 1.3) * 1.15, Math.cos(n * 1.3) * 0.95, 0.75 + n * 0.06)
      }
      if (p.building === 'shed') {
        for (const x of [-0.95, 0.95]) for (const z of [-0.6, 0.6]) this.box(r, x, 0.62, z, 0.13, 1.24, 0.13, timber)
        this.box(r, 0, 1.32, 0, 2.35, 0.18, 1.7, snow).rotation.x = -0.14
        for (let n = 0; n < 4; n++) this.cone(r, -0.25, 0.2 + Math.floor(n / 2) * 0.28, (n % 2) * 0.34 - 0.2, 0.3, 1.25, '#96613a', 0.3).rotation.z = Math.PI / 2
      }
    } else if (site.terrain === 'fish') {
      this.ball(r, 0.7, -0.06, 0, 1.35, 0.14, 1.35, '#2b5e72')
      this.ball(r, 0.7, -0.02, 0, 1.55, 0.08, 1.55, '#d5eaf2')
      if (p.building === 'shanty') {
        this.cabin(r, -0.75, 0.1, 0.68, '#2d5c62', true)
      } else {
        this.box(r, -0.45, 0.38, 0.15, 0.1, 0.76, 0.1, timber)
        this.box(r, -0.45, 0.78, 0.15, 0.24, 0.28, 0.24, amber)
      }
    } else if (site.terrain === 'barn') {
      this.ball(r, 0, 0.03, 0, 2.8, 0.06, 2.2, '#cadbe6')
      if (p.building === 'barn') {
        for (const x of [-1.05, 1.05]) for (const z of [-0.72, 0.72]) this.box(r, x, 0.75, z, 0.16, 1.5, 0.16, timber)
        this.box(r, 0, 1.56, 0, 2.65, 0.2, 1.95, clay).rotation.x = -0.12
        this.box(r, 0, 1.68, 0, 2.62, 0.1, 1.9, snow).rotation.x = -0.12
        this.box(r, 1.35, 0.66, -0.72, 0.1, 1.32, 0.1, timber)
        this.box(r, 1.35, 1.34, -0.72, 0.28, 0.34, 0.28, p.autoSled ? amber : '#6a7c87')
      } else {
        for (const x of [-1.0, 1.0]) for (const z of [-0.65, 0.65]) this.box(r, x, 0.26, z, 0.14, 0.52, 0.14, timber)
        if (j) for (let n = 0; n < 3; n++) this.box(r, 0, 0.18 + n * 0.18, 0, 2.0, 0.15, 0.24, straw)
      }
    } else if (site.terrain === 'drift') {
      if (!p.cleared) {
        this.ball(r, 0, 0.42, 0, 2.7, 1.15, 1.75, snow)
        this.ball(r, -0.75, 0.32, 0.2, 1.65, 0.9, 1.3, '#dce9f2')
        this.ball(r, 0.8, 0.28, -0.18, 1.5, 0.78, 1.25, '#e5f0f6')
        this.box(r, 0, 0.62, -0.75, 0.1, 1.24, 0.1, timber).rotation.z = 0.18
      } else {
        for (const q of [-1, 1]) {
          this.box(r, q * 0.95, 0.45, 0, 0.1, 0.9, 0.1, timber)
          this.cone(r, q * 0.95, 0.92, 0, 0.44, 0.52, '#346458')
        }
      }
    } else if (site.terrain === 'outpost' && out) {
      const warm = out.open && out.warmth > 0
      const low = out.open && out.warmth === 1
      const roofColor = site.outpost === 'mill' ? '#365f65' : site.outpost === 'timber' ? '#8c4c30' : '#4a5562'
      this.cabin(r, 0, 0.1, 0.96, roofColor, warm)
      if (site.outpost === 'mill') {
        this.cone(r, -1.16, 0.65, 0.1, 1.1, 0.22, '#7d4f32', 1.1).rotation.z = Math.PI / 2
      } else if (site.outpost === 'timber') {
        for (let n = 0; n < 5; n++) this.cone(r, 1.35, 0.18 + Math.floor(n / 3) * 0.26, (n % 3) * 0.3 - 0.3, 0.26, 1.15, '#925b34', 0.26).rotation.z = Math.PI / 2
      } else {
        this.box(r, -1.25, 0.45, 0.0, 0.72, 0.9, 0.72, '#707782')
        if (warm) this.box(r, -1.25, 0.52, -0.38, 0.42, 0.34, 0.1, '#ff8936')
      }
      // Waiting rescue cargo crate by the road until hauled by sled!
      if (out.open && !out.hauled) {
        this.box(r, 1.15, 0.28, -0.9, 0.72, 0.46, 0.56, site.outpost === 'mill' ? '#f6e7c5' : site.outpost === 'timber' ? '#9c6236' : '#586472')
        this.box(r, 1.15, 0.56, -0.9, 0.32, 0.12, 0.32, amber)
      }
      if (!warm) this.ball(r, 0, 0.24, -0.95, 1.45, 0.54, 0.85, snow)
      this.box(r, -1.3, 0.65, -0.95, 0.1, 1.3, 0.1, timber)
      this.box(r, -1.3, 1.32, -0.95, 0.3, 0.36, 0.3, low ? '#ff6a2b' : warm ? amber : out.open ? '#66c0eb' : '#6b7e8c')
      if (out.open) {
        for (let w = 0; w < 3; w++) {
          this.ball(r, -0.45 + w * 0.45, 0.22, -1.35, 0.28, 0.24, 0.28, w < out.warmth ? (low ? '#ff6a2b' : amber) : '#6a7d8a')
        }
      }
    } else if (site.terrain === 'pass') {
      if (!g.passCleared) {
        for (let n = -2; n <= 2; n++) {
          this.box(r, n * 0.72, 0.44 + (2 - Math.abs(n)) * 0.11, -0.78, 0.82, 0.88 + (2 - Math.abs(n)) * 0.2, 0.74, n % 2 ? '#b7d7e6' : '#dff0f7').rotation.z = n * 0.08
        }
      } else {
        for (const q of [-1, 1]) {
          this.box(r, q * 1.25, 0.52, -0.5, 0.12, 1.04, 0.12, timber)
          this.box(r, q * 1.25, 1.06, -0.5, 0.28, 0.34, 0.28, amber)
        }
      }
      // Stranded winter convoy sleds & bright signal fire clearly visible above the pass from Frame 1!
      if (!g.celebrated) {
        for (const q of [-1.5, 1.5]) {
          this.box(r, q, 0.36, 0.95, 0.92, 0.48, 1.55, '#a66d3c')
          this.box(r, q, 0.64, 0.95, 0.95, 0.1, 1.55, snow)
          this.box(r, q, 0.6, 0.25, 0.24, 0.28, 0.24, amber)
        }
        this.box(r, 0, 0.12, 0.75, 0.5, 0.1, 0.12, timber).rotation.y = 0.5
        this.box(r, 0, 0.14, 0.75, 0.5, 0.1, 0.12, '#5a3824').rotation.y = -0.6
      }
    }

    this.merge(r)
    r.position.set(site.x, 0, site.z)
    const stage = p.building || (p.cleared ? 'c' : '') || (out?.open ? 'o' + out.warmth + (out.hauled ? 'h' : '') : '') || (i === passSite && g.passCleared ? 'p' : '')
    if (stage && this.previousStages[i] !== undefined && stage !== this.previousStages[i]) this.pop(r)
    this.previousStages[i] = stage
  }

  private person(i: number, traveler: boolean) {
    const root = new TransformNode((traveler ? 'traveler-' : 'road-worker-') + i, this.scene)
    const coat = traveler
      ? ['#c93b2b', '#e3a52c', '#f2e4c4', '#b84b36'][i % 4]
      : ['#b84631', '#355477', '#9c4e29', '#3f5a46', '#653f69', '#bf9137', '#356664', '#92394a', '#33475e', '#ae6825'][i]
    this.cone(root, 0, 0.54, 0, traveler ? 0.5 : 0.44, 0.5, coat, 0.36)
    this.ball(root, 0, 0.94, 0, 0.35, 0.4, 0.35, '#dcaa7a')
    this.cone(root, 0, 1.14, 0, 0.45, 0.23, traveler ? '#fff6de' : i % 2 ? '#733a2c' : '#fff2d7', 0.25)
    for (const q of [-1, 1]) {
      this.box(root, 0.1 * q, 0.18, 0, 0.145, 0.35, 0.16, '#432f2c')
      this.box(root, 0.24 * q, 0.6, 0, 0.13, 0.42, 0.13, coat)
    }
    this.box(root, 0, 0.52, 0.32, 0.52, 0.24, 0.24, '#d39249')
    return root
  }

  private atmosphere(g: RoadGame, seconds: number) {
    const now = performance.now()
    for (const [node, started] of this.builtAt) {
      const t = this.motion ? Math.min(1, (now - started) / 330) : 1
      if (node.isDisposed() || t === 1) this.builtAt.delete(node)
      if (node.isDisposed()) continue
      const lift = t < 0.55 ? 0.85 + 0.21 * Math.sin((t / 0.55) * (Math.PI / 2)) : 1 + 0.03 * (1 + Math.cos(((t - 0.55) / 0.45) * Math.PI))
      node.scaling.y = lift
      node.position.y = (lift - 1) * 0.5
    }
    const flicker = this.motion ? 0.06 * Math.sin(seconds * 5.2) + 0.025 * Math.sin(seconds * 13.4) : 0
    this.scene.clearColor = this.gathering ? winterDuskSky : winterDaySky
    this.sun.intensity = this.gathering ? 0.34 : 0.54
    this.sky.intensity = this.gathering ? 0.62 : 0.78
    this.mats.get(amber)?.emissiveColor.set((this.gathering ? 1.02 : 0.72) + flicker, 0.36 + flicker, 0.05)

    // Flickering winter hearth fire at Relay Post and signal fire above High Pass!
    const animateFire = (m: Mesh, on: boolean, x: number, z: number, seed: number) => {
      m.setEnabled(on)
      if (!on) return
      const sway = this.motion ? Math.sin(seconds * 7.6 + seed) * 0.05 : 0
      const stretch = this.motion ? 1 + 0.15 * Math.sin(seconds * 10.9 + seed) + 0.07 * Math.cos(seconds * 16.5) : 1
      m.position.set(x + sway, 0.38 * stretch, z)
      m.scaling.set(0.95 + 0.08 * Math.cos(seconds * 8.8 + seed), stretch, 0.95 - 0.06 * Math.sin(seconds * 8.2))
      m.rotation.z = sway * 2.1
    }
    animateFire(this.hearthFlame, !g.cold, roadSites[relaySite].x, roadSites[relaySite].z - 1.55, 0)
    animateFire(this.passFlame, !g.celebrated, roadSites[passSite].x, roadSites[passSite].z + 0.75, 2.3)

    const lightSpots: [boolean, number, number, number][] = [
      [!g.cold, roadSites[relaySite].x, 0.44, roadSites[relaySite].z - 1.55],
      [g.outposts.mill.open && g.outposts.mill.warmth > 0, roadSites[7].x - 1.3, 1.3, roadSites[7].z - 0.95],
      [g.outposts.timber.open && g.outposts.timber.warmth > 0, roadSites[8].x - 1.3, 1.3, roadSites[8].z - 0.95],
      [g.outposts.forge.open && g.outposts.forge.warmth > 0, roadSites[9].x - 1.3, 1.3, roadSites[9].z - 0.95],
      [!g.celebrated, roadSites[passSite].x, 0.5, roadSites[passSite].z + 0.85],
      [this.gathering, roadSites[relaySite].x, 0.9, roadSites[relaySite].z - 2.3],
    ]
    this.lights.forEach((m, i) => {
      const [on, x, y, z] = lightSpots[i]
      m.setEnabled(on)
      m.visibility = 0.2 + flicker
      m.position.set(x, y, z)
    })

    for (const [stand, crown] of this.crowns) {
      const phase = seconds * 1.4 - stand.position.x * 0.22 + stand.position.z * 0.12
      const drift = seconds ? (0.65 * Math.sin(phase) + 0.3 * Math.sin(phase * 1.8)) * 0.45 : 0
      const edge = stand.parent === this.ground
      crown.position.x = (edge ? 0.075 : 0.04) * drift
      crown.rotation.z = edge ? 0 : -0.028 * drift
    }

    let emitters = 0
    const plume = (x: number, h: number, z: number) => {
      const seed = emitters++
      for (let i = 0; i < 5; i++) {
        const m = this.smoke[seed * 5 + i]
        const p = (seconds * 0.26 + i / 5 + rand(seed)) % 1
        m.setEnabled(true)
        m.position.set(x + p * p * 0.85 + Math.sin(p * 6 + seconds + seed) * p * 0.18, h + p * 2.05, z + p * 0.14)
        m.visibility = 0.5 * (1 - p)
        m.scaling.setAll(0.6 + p * 1.05)
      }
    }
    if (!g.cold) {
      plume(roadSites[relaySite].x - 1.85, 2.0, roadSites[relaySite].z + 0.85)
      plume(roadSites[relaySite].x + 2.95, 2.0, roadSites[relaySite].z + 0.85)
    }
    for (const kind of ['mill', 'timber', 'forge'] as const) {
      const st = g.outposts[kind]
      if (st.open && st.warmth > 0) {
        const s = roadSites[outpostMeta[kind].site]
        plume(s.x + 0.64, 2.15, s.z + 0.3)
      }
    }
    for (let i = emitters * 5; i < this.smoke.length; i++) this.smoke[i].setEnabled(false)
  }

  render(g: RoadGame, fraction: number) {
    this.state = g
    const now = performance.now()
    const ambient = this.motion ? now / 1000 : 0
    const focus = this.gathering ? -1 : this.hover >= 0 ? this.hover : this.selected
    this.marker.setEnabled(focus >= 0)
    if (focus >= 0) {
      const t = roadSites[focus]
      const pulse = focus === this.selected && this.motion ? 0.035 * Math.sin(ambient * 3.4) : 0
      this.marker.position.set(t.x, 0.16, t.z)
      this.marker.scaling.setAll((focus === this.selected ? 1.05 : 0.94) + pulse)
    }
    if (this.dirty) this.resize()

    roadSites.forEach((_, i) => this.renderPlot(g, i))

    if (this.gathering && !this.motion) this.partyStart = -9000
    const elapsed = (now - this.partyStart) / 1000

    const convoyRoute = roadPath(passSite, g.plan).reverse()
    convoyRoute[0] = { x: 0, z: roadSites[passSite].z + 0.9 }
    convoyRoute[convoyRoute.length - 1] = { x: 0, z: roadSites[relaySite].z - 0.5 }
    const totalLen = convoyRoute.slice(1).reduce((s, p, k) => s + roadDist(convoyRoute[k], p), 0)
    const sampleRoute = (progress: number) => {
      let d = Math.max(0, Math.min(1, progress)) * totalLen
      for (let n = 1; n < convoyRoute.length; n++) {
        const a = convoyRoute[n - 1]
        const b = convoyRoute[n]
        const l = roadDist(a, b)
        if (d <= l + 0.001) {
          const u = d / Math.max(0.01, l)
          return { x: a.x + u * (b.x - a.x), z: a.z + u * (b.z - a.z), rot: Math.atan2(b.x - a.x, b.z - a.z) }
        }
        d -= l
      }
      const last = convoyRoute[convoyRoute.length - 1]
      return { x: last.x, z: last.z, rot: Math.PI }
    }

    if (this.gathering) {
      const leadT = Math.min(1, Math.max(0, elapsed / 4.8))
      const trailT = Math.min(1, Math.max(0, (elapsed - 0.75) / 4.8))
      const arrived = leadT >= 1
      const poses = [sampleRoute(leadT), sampleRoute(trailT * 0.9)]
      this.convoySleds.forEach((s, i) => {
        s.setEnabled(g.plan === 'ride')
        const p = poses[i]
        // Park side-by-side cleanly in the wide open square between the cottages!
        const spread = arrived ? (i ? 1.15 : -1.15) : (i ? 0.45 : -0.45) * Math.max(0, (leadT - 0.7) / 0.3)
        s.position.set(p.x + spread, 0.06, p.z + (arrived ? 0.35 : 0))
        s.rotation.y = arrived ? Math.PI : p.rot
      })
      // Frame the welcome at the end of either path.
      this.camera.target.set(0, 0, 1.4 - 1.5 * leadT)
      this.sled.setEnabled(false)
    } else {
      this.convoySleds.forEach(s => s.setEnabled(false))
      const sledJob = g.jobs.find(j => j.sled)
      this.sled.setEnabled(hasBarn(g))
      if (hasBarn(g) && !sledJob) {
        this.sled.position.set(roadSites[barnSite].x + 1.35, 0.06, roadSites[barnSite].z - 0.15)
        this.sled.rotation.y = -0.3
      }
    }

    // Position the 4 recognizable rescued convoy travelers!
    // Before celebration: visibly waiting around the signal fire above High pass!
    // During celebration: escorting the sleds down, then stepping into the clear foreground!
    this.travelers.forEach((t, i) => {
      t.setEnabled(true)
      const parts = t.getChildMeshes()
      parts[7].setEnabled(false)
      if (!g.celebrated && !this.gathering) {
        const angle = (i - 1.5) * 0.7
        t.position.set(roadSites[passSite].x + Math.sin(angle) * 1.8, 0.06, roadSites[passSite].z + 1.5 + Math.cos(angle) * 0.3)
        t.rotation.y = Math.PI
        this.travelerLanterns[i].setEnabled(true)
        parts[3].rotation.x = parts[5].rotation.x = 0
        parts[4].rotation.x = this.motion ? -0.9 + 0.35 * Math.sin(ambient * 2.5 + i) : -0.8
        parts[6].rotation.x = -0.9
      } else if (this.gathering) {
        const leadT = Math.min(1, Math.max(0, elapsed / 4.8))
        const stepOut = Math.min(1, Math.max(0, (elapsed - 4.6) / 1.2))
        const p = sampleRoute(Math.max(0, leadT - 0.04 * i))
        const targetX = (i - 1.5) * 0.95
        const targetZ = roadSites[relaySite].z - 2.45
        const x = leadT < 1 ? p.x + (i % 2 ? 0.95 : -0.95) : p.x + (targetX - p.x) * stepOut
        const z = leadT < 1 ? p.z - (i >= 2 ? 0.9 : 0) : p.z + (targetZ - p.z) * stepOut
        const walkStep = stepOut < 1 && this.motion ? Math.sin(elapsed * 9 + i) : 0
        t.position.set(x, 0.06 + Math.abs(walkStep) * 0.05, z)
        t.rotation.y = stepOut >= 1 ? Math.PI : p.rot
        this.travelerLanterns[i].setEnabled(true)
        parts[3].rotation.x = walkStep * 0.6
        parts[5].rotation.x = -walkStep * 0.6
        parts[4].rotation.x = stepOut >= 1 && this.motion ? -0.85 + 0.5 * Math.sin(ambient * 3 + i) : -0.8
        parts[6].rotation.x = -0.9
      } else {
        // After Keep tending: travelers resting warmly by the Relay Post hearth!
        t.position.set(roadSites[relaySite].x + (i - 1.5) * 0.85, 0.06, roadSites[relaySite].z - 2.35)
        t.rotation.y = Math.PI
        this.travelerLanterns[i].setEnabled(false)
      }
    })

    const openByWorker = (id: number) => {
      if (id < 4) return { active: true, tetheredAt: -1 }
      for (const kind of ['mill', 'timber', 'forge'] as const) {
        const meta = outpostMeta[kind]
        const st = g.outposts[kind]
        if (meta.pair[0] === id) return { active: st.open, tetheredAt: -1 }
        if (meta.pair[1] === id) return { active: st.open, tetheredAt: st.tethered ? meta.site : -1 }
      }
      return { active: false, tetheredAt: -1 }
    }

    this.actors.forEach((r, i) => {
      const status = openByWorker(i)
      r.setEnabled(status.active)
      if (!status.active) return
      const j = g.jobs.find(t => t.id === i)
      const origin = { x: roadSites[relaySite].x + ((i % 5) - 2) * 0.62, z: roadSites[relaySite].z - (2.1 + Math.floor(i / 5) * 0.52) }
      let x = origin.x
      let z = origin.z
      let step = 0
      let chop = 0
      let loaded = false

      if (this.gathering) {
        // Welcoming semicircle in the wide open foreground facing the arriving sleds & travelers!
        const side = i < 5 ? -1 : 1
        const slot = i % 5
        x = roadSites[relaySite].x + side * (2.25 + slot * 0.42)
        z = roadSites[relaySite].z - 1.25 - slot * 0.42
        r.rotation.y = side * -1.1
        chop = this.motion ? -0.75 + 0.5 * Math.sin(ambient * 3 + i) : 0
      } else if (status.tetheredAt >= 0 && !j) {
        const s = roadSites[status.tetheredAt]
        x = s.x + 0.72
        z = s.z - 1.05
        r.rotation.y = Math.PI
      } else if (j) {
        const age = j.age + fraction
        const back = age >= j.walk + j.work
        const pct = back ? 1 - (age - j.walk - j.work) / j.walk : Math.min(1, age / j.walk)
        const route = roadPath(j.at, g.plan)
        route[0] = origin
        let d = route.slice(1).reduce((s, p, k) => s + roadDist(p, route[k]), 0) * pct
        const working = pct === 1
        if (this.motion) {
          if (working) {
            const beat = Math.sin(age * 6.4)
            chop = Math.sign(beat) * Math.pow(Math.abs(beat), 0.65) * 1.05
          } else step = Math.sin(d * 5.5)
        }
        for (let n = 1; n < route.length; n++) {
          const a = route[n - 1]
          const b = route[n]
          const l = roadDist(a, b)
          if (d <= l + 0.001) {
            const u = d / Math.max(0.01, l)
            x = a.x + u * (b.x - a.x)
            z = a.z + u * (b.z - a.z)
            r.rotation.y = Math.atan2(b.x - a.x, b.z - a.z) + (back ? Math.PI : 0)
            break
          }
          d -= l
        }
        if (j.at === passSite) {
          const crew = g.jobs.filter(other => other.at === passSite)
          const idx = crew.indexOf(j) - (crew.length - 1) / 2
          x += idx * pct * 0.46
          z -= pct * 1.15
        }
        if (j.sled) {
          this.sled.position.set(x - Math.sin(r.rotation.y) * 0.9, 0.06, z - Math.cos(r.rotation.y) * 0.9)
          this.sled.rotation.y = r.rotation.y
        }
        loaded = !j.sled && (j.at >= 7 && j.at <= 9 ? (j.kind === 'haul' ? back : !back) : back && !j.plan && j.at !== westDrift && j.at !== centerDrift && j.at !== eastDrift)
      } else {
        const glance = this.motion ? 0.16 * Math.sin(ambient * 0.9 + i * 1.7) : 0
        r.rotation.y = Math.atan2(roadSites[relaySite].x - x, roadSites[relaySite].z - z) + glance
      }

      r.position.set(x, 0.06 + Math.abs(step) * 0.05, z)
      const parts = r.getChildMeshes()
      parts[3].rotation.x = step * 0.6
      parts[5].rotation.x = -step * 0.6
      parts[4].rotation.x = loaded ? -0.9 : -step * 0.5
      parts[6].rotation.x = loaded ? -0.9 : chop * 0.95 + step * 0.5
      parts[7].setEnabled(loaded)
    })

    this.atmosphere(g, ambient)
    this.scene.render()
  }
}
