// Shared Babylon.js overlook camera, lighting, material cache, and low-poly primitive helpers.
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
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'

export function createOverlook(
  canvas: HTMLCanvasElement,
  target: Vector3,
  clearHex: string,
  onResize: () => void,
  opts: { alpha?: number; radius?: number } = {}
) {
  const engine = new Engine(canvas, true, { stencil: true }, true)
  engine.setHardwareScalingLevel(1 / Math.min(window.devicePixelRatio || 1, 1.75))
  const scene = new Scene(engine)
  scene.clearColor = Color4.FromHexString(clearHex)
  const camera = new ArcRotateCamera('overlook', opts.alpha ?? -Math.PI * 0.48, 0.76, opts.radius ?? 48, target, scene)
  camera.mode = Camera.ORTHOGRAPHIC_CAMERA
  const sky = new HemisphericLight('day', new Vector3(0, 1, 0), scene)
  const sun = new DirectionalLight('sun', new Vector3(-0.6, -1, 0.65), scene)
  new ResizeObserver(onResize).observe(canvas)
  return { engine, scene, camera, sky, sun }
}

export function paintMesh(
  scene: Scene,
  mats: Map<string, StandardMaterial>,
  m: Mesh,
  parent: TransformNode,
  x: number,
  y: number,
  z: number,
  color: string,
  onMaterial?: (mat: StandardMaterial, color: string) => void
) {
  let mat = mats.get(color)
  if (!mat) {
    mat = new StandardMaterial(color, scene)
    mat.diffuseColor = Color3.FromHexString(color)
    mat.specularColor.set(0, 0, 0)
    if (onMaterial) onMaterial(mat, color)
    else if (color === '#ffc455' || color === '#ff8936') mat.emissiveColor.set(0.64, 0.25, 0.02)
    mats.set(color, mat)
  }
  m.material = mat
  m.parent = parent
  m.position.set(x, y, z)
  m.isPickable = false
  return m
}

export function projectWorldPoint(
  scene: Scene,
  camera: ArcRotateCamera,
  canvas: HTMLCanvasElement,
  x: number,
  y: number,
  z: number
) {
  return Vector3.Project(
    new Vector3(x, y, z),
    Matrix.Identity(),
    scene.getTransformMatrix(),
    camera.viewport.toGlobal(canvas.clientWidth, canvas.clientHeight)
  )
}

export function mergeNode(
  node: TransformNode,
  crowns: Map<TransformNode, TransformNode>
) {
  const canopy = crowns.get(node)
  if (canopy) mergeNode(canopy, crowns)
  const children = node.getChildMeshes(!!canopy) as Mesh[]
  if (children.length < 2) return
  const mesh = Mesh.MergeMeshes(children, true, true, undefined, false, true)
  if (mesh) {
    mesh.parent = node
    mesh.isPickable = false
  }
}

export function createFocusMarker(scene: Scene, diameter: number, thickness: number, tessellation = 48) {
  const marker = MeshBuilder.CreateTorus('Site focus', { diameter, thickness, tessellation }, scene)
  const focus = new StandardMaterial('AmberFocus', scene)
  focus.emissiveColor = Color3.FromHexString('#ffd361')
  marker.material = focus
  return marker
}
