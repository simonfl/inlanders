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
const creekX = (z: number) => 10.6 + 1.35 * Math.sin((z + 2) * 0.34) - (z < -2 ? 2.1 * Math.exp(-((z + 4.5) ** 2) / 5.5) : 0)
const timber = '#6d452e'
const clay = '#a84d35'
const straw = '#e8c179'
const snow = '#eef5f8'
const frost = '#84b7ce'
const amber = '#ffc455'

export class RoadView {
  engine: Engine
  scene: Scene
  camera: ArcRotateCamera
  mats = new Map<string, StandardMaterial>()
  ground?: TransformNode
  plots: TransformNode[] = []
  keys: string[] = []
  actors: TransformNode[] = []
  sled: TransformNode
  convoySleds: TransformNode[] = []
  smoke: Mesh[] = []
  lights: Mesh[] = []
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
    this.camera = new ArcRotateCamera('overlook', -Math.PI * 0.48, 0.76, 48, new Vector3(0, 0, 2.0), this.scene)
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

    for (let i = 0; i < 10; i++) this.actors.push(this.person(i))

    const air = new TransformNode('Winter air', this.scene)
    for (let i = 0; i < 10 * 5; i++) this.smoke.push(this.ball(air, 0, 0, 0, 0.28, 0.26, 0.24, '#fff8eb'))
    for (let i = 0; i < 5; i++) this.lights.push(this.ball(air, 0, 0, 0, 1.45, 0.72, 1.45, amber))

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
    const w = this.gathering ? Math.max(5.8, 5.2 * a) : Math.max(11.4, 8.8 * a) / this.zoom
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
    const reach = Math.max(5.2, Math.abs(site.x - home.x) / 2 + 2.8, (Math.abs(site.z - home.z) * 0.4 + 3.2) * aspect)
    this.overview = { target: this.camera.target.clone(), zoom: this.zoom }
    this.camera.target.set((site.x + home.x) / 2, 0, (site.z + home.z) / 2 + 0.3)
    this.zoom = Math.max(1, 11.4 / reach)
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
    this.camera.target.set(0, 0, 2.0)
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
        t.z = Math.min(11, Math.max(-6, t.z + ((cur.z - prev.z) * factor) / 0.72))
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
      if (c === amber || c === '#ff8936') mat.emissiveColor.set(0.68, 0.28, 0.03)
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
    this.box(r, x, 0.52 * s, z, 2.08 * s, 1.04 * s, 1.44 * s, '#e8cfa4')
    this.box(r, x, 0.12 * s, z, 2.18 * s, 0.2 * s, 1.54 * s, '#857d76')
    const win = lit ? amber : '#5b7285'
    for (const side of [-1, 1]) {
      this.box(r, x, 1.3 * s, z + side * 0.43 * s, 2.42 * s, 0.14 * s, 1.22 * s, snow).rotation.x = side * 0.74
      this.box(r, x, 1.21 * s, z + side * 0.44 * s, 2.36 * s, 0.08 * s, 1.18 * s, roof).rotation.x = side * 0.74
      this.box(r, x + side * 0.65 * s, 0.62 * s, z - 0.74 * s, 0.38 * s, 0.42 * s, 0.08 * s, win)
      this.box(r, x + side * 0.99 * s, 0.62 * s, z - 0.73 * s, 0.11 * s, 1.06 * s, 0.09 * s, timber)
    }
    this.box(r, x, 0.44 * s, z - 0.76 * s, 0.46 * s, 0.8 * s, 0.1 * s, '#4c5f5a')
    this.box(r, x + 0.66 * s, 1.55 * s, z + 0.22 * s, 0.34 * s, 1.12 * s, 0.36 * s, '#9c7b63')
    this.box(r, x + 0.66 * s, 2.1 * s, z + 0.22 * s, 0.42 * s, 0.13 * s, 0.44 * s, timber)
    for (let i = 0; i < 5; i++) this.box(r, x, (1.04 + 0.13 * i) * s, z, 2.04 * s, 0.14 * s, (1.36 - i * 0.26) * s, '#ba9161')
  }

  private makeSled(name: string, heavy: boolean) {
    const r = new TransformNode(name, this.scene)
    const len = heavy ? 2.1 : 1.55
    const w = heavy ? 1.02 : 0.82
    for (const q of [-1, 1]) {
      this.box(r, q * (w * 0.42), 0.08, 0, 0.09, 0.12, len, '#5f402c')
      this.box(r, q * (w * 0.42), 0.2, len * 0.54, 0.09, 0.11, 0.36, '#5f402c').rotation.x = -0.65
      this.box(r, q * (w * 0.42), 0.34, 0, 0.08, 0.24, len * 0.72, '#8b5734')
    }
    this.box(r, 0, 0.22, -0.04, w, 0.1, len * 0.82, '#a77447')
    this.box(r, 0, 0.52, -0.18, w * 0.74, 0.48, len * 0.46, heavy ? '#c5924d' : '#b77f45')
    this.box(r, 0, 0.76, -0.18, w * 0.78, 0.08, len * 0.48, snow)
    this.box(r, 0, 0.62, len * 0.36, 0.24, 0.3, 0.24, amber)
    this.ball(r, 0, 0.62, len * 0.36, 0.7, 0.65, 0.7, amber).visibility = 0.26
    return r
  }

  private buildValley() {
    this.ground?.dispose()
    const r = (this.ground = new TransformNode('Winter valley', this.scene))
    // Frozen creek bed underneath, snow blanket over the valley.
    this.box(r, 0, -0.26, 2, 74, 0.22, 68, '#97c7d9')

    // Continuous snowy terrain mesh with an eastern frozen creek carving along the right edge.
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

    // Far eastern bank across the frozen creek.
    this.box(r, 22, -0.01, 2, 19, 0.04, 42, '#dce9f0')

    // Snow-dusted winter road network connecting all valley nodes.
    const segments: [number, number][] = [
      [relaySite, barnSite],
      [relaySite, 1],
      [relaySite, 2],
      [barnSite, westDrift],
      [westDrift, 7],
      [barnSite, centerDrift],
      [centerDrift, 8],
      [8, passSite],
      [barnSite, eastDrift],
      [eastDrift, 9],
    ]
    const roads = new TransformNode('Winter roads', this.scene)
    roads.parent = r
    for (const [aIdx, bIdx] of segments) {
      const a = roadSites[aIdx]
      const b = roadSites[bIdx]
      const len = roadDist(a, b)
      const track = this.box(roads, (a.x + b.x) / 2, 0.025, (a.z + b.z) / 2, 0.62, 0.02, len, '#c5d6e1')
      track.rotation.y = Math.atan2(b.x - a.x, b.z - a.z)
    }

    // Perimeter spruce woods and rocky northern pass shoulders.
    const edge = new TransformNode('Valley pines', this.scene)
    edge.parent = r
    for (let i = 0; i < 210; i++) {
      const x = rand(i) * 34 - 17
      const z = rand(400 + i) * 30 - 11
      if (x > creekX(z) - 1.2 && x < creekX(z) + 2.4) continue
      if (roadSites.some(s => roadDist(s, { x, z }) < 2.2)) continue
      if (Math.abs(x) < 9.6 && z > -6.4 && z < 10.6) continue
      this.pine(edge, x, z, 0.72 + rand(800 + i) * 0.72)
    }
    // High Pass valley cliffs flanking north.
    for (const side of [-1, 1]) {
      for (let n = 0; n < 5; n++) {
        this.box(
          edge,
          side * (2.6 + n * 1.15),
          0.65 + n * 0.25,
          9.8 + rand(n + 50) * 1.4,
          1.6,
          1.4 + n * 0.55,
          1.8,
          n % 2 ? '#8b99a6' : '#adc1cf'
        ).rotation.z = side * -0.14
      }
    }
    // Frozen creek ice streaks.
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
      out ? [out.open, out.warmth, out.tethered].join(':') : '',
      i === passSite ? [g.passCleared, !!g.passBooked, !!g.celebrated].join(':') : '',
      i === relaySite ? [g.cold, !!g.celebrated].join(':') : '',
      i === barnSite ? [p.autoSled, ironRunners(g)].join(':') : '',
    ].join('.')
    if (key === this.keys[i]) return
    this.keys[i] = key
    this.plots[i]?.dispose()
    const r = (this.plots[i] = new TransformNode(site.name, this.scene))

    if (i === relaySite) {
      // Established warm Relay Post: 2 stone-hearth cottages + central snow square + campfire + lantern post.
      this.ball(r, 0, 0.03, 0, 5.2, 0.07, 3.6, '#d6e4ec')
      this.cabin(r, -1.55, 0.65, 0.88, clay, !g.cold)
      this.cabin(r, 1.55, 0.65, 0.88, '#365f65', !g.cold)
      for (let u = 0; u < 8; u++) this.ball(r, 0.45 * Math.cos(u * 0.78), 0.11, -0.85 + 0.45 * Math.sin(u * 0.78), 0.3, 0.24, 0.3, '#837b72')
      if (!g.cold) this.cone(r, 0, 0.4, -0.85, 0.62, 0.82, '#ff8936', 0.05)
      for (const q of [-1, 1]) {
        this.box(r, q * 2.1, 0.68, -0.95, 0.1, 1.36, 0.1, timber)
        this.box(r, q * 2.1, 1.38, -0.95, 0.28, 0.34, 0.28, amber)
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
        // Hitching lantern glows warm when Auto-sled is on.
        this.box(r, 1.35, 0.66, -0.72, 0.1, 1.32, 0.1, timber)
        this.box(r, 1.35, 1.34, -0.72, 0.28, 0.34, 0.28, p.autoSled ? amber : '#6a7c87')
      } else {
        // Marked timber foundation stakes waiting for the Sled barn.
        for (const x of [-1.0, 1.0]) for (const z of [-0.65, 0.65]) this.box(r, x, 0.26, z, 0.14, 0.52, 0.14, timber)
        if (j) for (let n = 0; n < 3; n++) this.box(r, 0, 0.18 + n * 0.18, 0, 2.0, 0.15, 0.24, straw)
      }
    } else if (site.terrain === 'drift') {
      if (!p.cleared) {
        // Sculpted deep snowdrift physically blocking the track!
        this.ball(r, 0, 0.42, 0, 2.7, 1.15, 1.75, snow)
        this.ball(r, -0.75, 0.32, 0.2, 1.65, 0.9, 1.3, '#dce9f2')
        this.ball(r, 0.8, 0.28, -0.18, 1.5, 0.78, 1.25, '#e5f0f6')
        this.box(r, 0, 0.62, -0.75, 0.1, 1.24, 0.1, timber).rotation.z = 0.18
      } else {
        // Cleared road marked with spruce trail stakes on either side.
        for (const q of [-1, 1]) {
          this.box(r, q * 0.95, 0.45, 0, 0.1, 0.9, 0.1, timber)
          this.cone(r, q * 0.95, 0.92, 0, 0.44, 0.52, '#346458')
        }
      }
    } else if (site.terrain === 'outpost' && out) {
      const warm = out.open && out.warmth > 0
      const roofColor = site.outpost === 'mill' ? '#365f65' : site.outpost === 'timber' ? '#8c4c30' : '#4a5562'
      this.cabin(r, 0, 0.1, 0.96, roofColor, warm)
      if (site.outpost === 'mill') {
        // Mill wheel on side wall.
        this.cone(r, -1.16, 0.65, 0.1, 1.1, 0.22, '#7d4f32', 1.1).rotation.z = Math.PI / 2
      } else if (site.outpost === 'timber') {
        // Stacked timber logs beside bunkhouse.
        for (let n = 0; n < 5; n++) this.cone(r, 1.35, 0.18 + Math.floor(n / 3) * 0.26, (n % 3) * 0.3 - 0.3, 0.26, 1.15, '#925b34', 0.26).rotation.z = Math.PI / 2
      } else {
        // Forge stone chimney & glowing hearth anvil.
        this.box(r, -1.25, 0.45, 0.0, 0.72, 0.9, 0.72, '#707782')
        if (warm) this.box(r, -1.25, 0.52, -0.38, 0.42, 0.34, 0.1, '#ff8936')
      }
      // Doorstep snow mound when stranded or cold!
      if (!warm) {
        this.ball(r, 0, 0.24, -0.95, 1.45, 0.54, 0.85, snow)
      }
      // Road signpost with lantern + 3 warmth pips right in 3D!
      this.box(r, -1.3, 0.65, -0.95, 0.1, 1.3, 0.1, timber)
      this.box(r, -1.3, 1.32, -0.95, 0.3, 0.36, 0.3, warm ? amber : out.open ? '#66c0eb' : '#6b7e8c')
      if (out.open) {
        for (let w = 0; w < 3; w++) {
          this.ball(r, -0.45 + w * 0.45, 0.22, -1.35, 0.28, 0.24, 0.28, w < out.warmth ? amber : '#6a7d8a')
        }
      }
    } else if (site.terrain === 'pass') {
      if (!g.passCleared) {
        // Towering ice-and-snow barrier blocking the High Pass.
        for (let n = -2; n <= 2; n++) {
          this.box(r, n * 0.72, 0.68 + (2 - Math.abs(n)) * 0.24, -0.75, 0.85, 1.45 + (2 - Math.abs(n)) * 0.45, 0.95, n % 2 ? '#b7d7e6' : '#dff0f7').rotation.z = n * 0.08
        }
      } else {
        // Cleared corduroy stakes along the open pass!
        for (const q of [-1, 1]) {
          this.box(r, q * 1.25, 0.52, -0.6, 0.12, 1.04, 0.12, timber)
          this.box(r, q * 1.25, 1.06, -0.6, 0.28, 0.34, 0.28, amber)
        }
      }
      // Stranded winter convoy sleds waiting north of the drift (until homecoming!).
      if (!g.celebrated) {
        for (const q of [-0.9, 0.9]) {
          this.box(r, q, 0.35, 0.85, 0.85, 0.46, 1.45, '#9d6a3e')
          this.box(r, q, 0.62, 0.85, 0.88, 0.1, 1.45, snow)
        }
        this.cone(r, 0, 0.36, 0.3, 0.5, 0.68, '#ff8936', 0.06)
      }
    }

    this.merge(r)
    r.position.set(site.x, 0, site.z)
    const stage = p.building || (p.cleared ? 'c' : '') || (out?.open ? 'o' + out.warmth : '') || (i === passSite && g.passCleared ? 'p' : '')
    if (stage && this.previousStages[i] !== undefined && stage !== this.previousStages[i]) this.pop(r)
    this.previousStages[i] = stage
  }

  private person(i: number) {
    const root = new TransformNode('road-worker-' + i, this.scene)
    const coat = ['#b84631', '#355477', '#9c4e29', '#3f5a46', '#653f69', '#bf9137', '#356664', '#92394a', '#33475e', '#ae6825'][i]
    this.cone(root, 0, 0.52, 0, 0.44, 0.48, coat, 0.34)
    this.ball(root, 0, 0.91, 0, 0.34, 0.39, 0.34, '#dcaa7a')
    this.cone(root, 0, 1.11, 0, 0.43, 0.22, i % 2 ? '#733a2c' : '#fff2d7', 0.24)
    for (const q of [-1, 1]) {
      this.box(root, 0.1 * q, 0.17, 0, 0.145, 0.34, 0.16, '#432f2c')
      this.box(root, 0.23 * q, 0.58, 0, 0.125, 0.41, 0.13, coat)
    }
    this.box(root, 0, 0.51, 0.31, 0.52, 0.24, 0.24, '#d39249')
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
    const flicker = this.motion ? 0.06 * Math.sin(seconds * 5) + 0.02 * Math.sin(seconds * 13) : 0
    this.sun.intensity = this.gathering ? 0.34 : 0.54
    this.sky.intensity = this.gathering ? 0.62 : 0.78
    this.mats.get(amber)?.emissiveColor.set((this.gathering ? 0.96 : 0.7) + flicker, 0.34 + flicker, 0.05)

    // Warm glow orbs at Relay Post + warm outposts.
    const lightSpots: [boolean, number, number, number][] = [
      [!g.cold, roadSites[relaySite].x, 0.42, roadSites[relaySite].z - 0.85],
      [g.outposts.mill.open && g.outposts.mill.warmth > 0, roadSites[7].x - 1.3, 1.3, roadSites[7].z - 0.95],
      [g.outposts.timber.open && g.outposts.timber.warmth > 0, roadSites[8].x - 1.3, 1.3, roadSites[8].z - 0.95],
      [g.outposts.forge.open && g.outposts.forge.warmth > 0, roadSites[9].x - 1.3, 1.3, roadSites[9].z - 0.95],
      [this.gathering, roadSites[relaySite].x, 0.9, roadSites[relaySite].z - 1.9],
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
      plume(roadSites[relaySite].x - 1.0, 2.0, roadSites[relaySite].z + 0.8)
      plume(roadSites[relaySite].x + 2.1, 2.0, roadSites[relaySite].z + 0.8)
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
    const focus = this.gathering ? -1 : this.hover >= 0 ? this.hover : this.selected
    this.marker.setEnabled(focus >= 0)
    if (focus >= 0) {
      const t = roadSites[focus]
      this.marker.position.set(t.x, 0.16, t.z)
      this.marker.scaling.setAll(focus === this.selected ? 1.05 : 0.94)
    }
    if (this.dirty) this.resize()

    roadSites.forEach((_, i) => this.renderPlot(g, i))

    const now = performance.now()
    const ambient = this.motion ? now / 1000 : 0
    if (this.gathering && !this.motion) this.partyStart = -9000
    const elapsed = (now - this.partyStart) / 1000

    // Convoy Homecoming animation: 2 loaded sleds roll from High Pass down the road into Relay Post!
    const convoyRoute = [...roadPath(passSite)].reverse()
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
      const leadT = Math.min(1, Math.max(0, elapsed / 5.4))
      const trailT = Math.min(1, Math.max(0, (elapsed - 0.85) / 5.4))
      const poses = [sampleRoute(leadT * 0.94), sampleRoute(trailT * 0.84)]
      this.convoySleds.forEach((s, i) => {
        s.setEnabled(true)
        const p = poses[i]
        s.position.set(p.x + (i ? 0.55 : -0.55) * (leadT > 0.85 ? 1 : 0.25), 0.06, p.z)
        s.rotation.y = p.rot
      })
      // Smoothly follow the lead sled down the valley into the Relay Post.
      this.camera.target.set(poses[0].x * 0.55, 0, poses[0].z * 0.72 - 0.9)
      this.sled.setEnabled(false)
    } else {
      this.convoySleds.forEach(s => s.setEnabled(false))
      const sledJob = g.jobs.find(j => j.sled)
      this.sled.setEnabled(hasBarn(g))
      if (hasBarn(g) && !sledJob) {
        this.sled.position.set(roadSites[barnSite].x - 1.35, 0.06, roadSites[barnSite].z - 0.25)
        this.sled.rotation.y = 0.28
      }
    }

    // Position all workers (and attach the 3D sled to any active sled run!).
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
      const origin = { x: roadSites[relaySite].x + ((i % 4) - 1.5) * 0.65, z: roadSites[relaySite].z - (1.65 + Math.floor(i / 4) * 0.55) }
      let x = origin.x
      let z = origin.z
      let step = 0
      let chop = 0
      let loaded = false

      if (this.gathering) {
        const leadT = Math.min(1, Math.max(0, elapsed / 5.4))
        const p = sampleRoute(Math.max(0, leadT - 0.04 * (i % 3)))
        if (i < 4) {
          x = p.x + (i % 2 ? 0.9 : -0.9)
          z = p.z - (i >= 2 ? 1.0 : -0.2)
          step = leadT < 1 ? Math.sin(elapsed * 9 + i) : 0
          r.rotation.y = leadT < 1 ? p.rot : Math.PI
        } else {
          // Village welcoming crew at Relay post square.
          x = roadSites[relaySite].x + (i - 6.5) * 0.68
          z = roadSites[relaySite].z - 2.25
          r.rotation.y = 0
          chop = this.motion ? -0.7 + 0.5 * Math.sin(ambient * 3 + i) : 0
        }
      } else if (status.tetheredAt >= 0) {
        // Tethered neighbor visibly huddled by their cold outpost doorway!
        const s = roadSites[status.tetheredAt]
        x = s.x + 0.72
        z = s.z - 1.05
        r.rotation.y = Math.PI
      } else if (j) {
        const age = j.age + fraction
        const back = age >= j.walk + j.work
        const pct = back ? 1 - (age - j.walk - j.work) / j.walk : Math.min(1, age / j.walk)
        const route = roadPath(j.at)
        route[0] = origin
        let d = route.slice(1).reduce((s, p, k) => s + roadDist(p, route[k]), 0) * pct
        const working = pct === 1
        if (this.motion) {
          if (working) chop = Math.sin(age * 6)
          else step = Math.sin(d * 5.5)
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
          x += idx * pct * 0.75
          z -= pct * 1.15
        }
        if (j.sled) {
          this.sled.position.set(x - Math.sin(r.rotation.y) * 0.9, 0.06, z - Math.cos(r.rotation.y) * 0.9)
          this.sled.rotation.y = r.rotation.y
        }
        loaded = !j.sled && (j.at >= 7 && j.at <= 9 ? !back : back && !j.plan && j.at !== westDrift && j.at !== centerDrift && j.at !== eastDrift)
      } else {
        r.rotation.y = Math.atan2(roadSites[relaySite].x - x, roadSites[relaySite].z - z)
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
