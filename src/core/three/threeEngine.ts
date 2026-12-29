import * as THREE from 'three'
import type { SpatialObject } from '../spatial/spatialObject'

export class ThreeEngine {

  private scene = new THREE.Scene()

  private camera = new THREE.OrthographicCamera(
    -1, 1, 1, -1, 0.1, 100
  )

  private renderer: THREE.WebGLRenderer

  private geometry = new THREE.BoxGeometry(1, 1, 1)

  private material = new THREE.MeshBasicMaterial({
    color: '#00e5ff',
    transparent: true,
    opacity: 0.15,
    depthWrite: false
  })

  private edgeGeometry = new THREE.EdgesGeometry(
    this.geometry
  )

  private edgeMaterial = new THREE.LineBasicMaterial({
    color: '#00e5ff'
  })

  private object = new THREE.Group()

  private frame = 0
  private width = 0
  private height = 0

  private source: SpatialObject
  private trackingCanvas: HTMLCanvasElement

  constructor(
    container: HTMLElement,
    source: SpatialObject,
    trackingCanvas: HTMLCanvasElement
  ) {

    this.source = source
    this.trackingCanvas = trackingCanvas

    this.camera.position.set(0, 0, 5)

    this.renderer = new THREE.WebGLRenderer({
      alpha: true,
      antialias: false,
      powerPreference: 'low-power'
    })

    this.renderer.setClearColor(0x000000, 0)
    this.renderer.setPixelRatio(1)

    const canvas = this.renderer.domElement

    canvas.style.position = 'absolute'
    canvas.style.inset = '0'
    canvas.style.width = '100%'
    canvas.style.height = '100%'
    canvas.style.objectFit = 'contain'
    canvas.style.pointerEvents = 'none'

    container.appendChild(canvas)

    const mesh = new THREE.Mesh(
      this.geometry,
      this.material
    )

    const edges = new THREE.LineSegments(
      this.edgeGeometry,
      this.edgeMaterial
    )

    this.object.add(mesh)
    this.object.add(edges)

    this.object.rotation.set(0.4, 0.6, 0)

    this.scene.add(this.object)

    this.animate()
  }

  private resize(): void {

    const width = Math.max(
      this.trackingCanvas.width, 1
    )

    const height = Math.max(
      this.trackingCanvas.height, 1
    )

    if (
      width === this.width &&
      height === this.height
    ) return

    this.width = width
    this.height = height

    const aspect = width / height

    this.camera.left = -aspect
    this.camera.right = aspect
    this.camera.top = 1
    this.camera.bottom = -1

    this.camera.updateProjectionMatrix()

    this.renderer.setSize(width, height, false)
  }

  private animate = (): void => {

    this.frame = requestAnimationFrame(
      this.animate
    )

    this.resize()

    const state = this.source.getState()

    const aspect = this.width / this.height

    this.object.position.set(
      (1 - 2 * state.x) * aspect,
      1 - 2 * state.y,
      0
    )

    const scale =
      (state.size * 2 *
        Math.min(aspect, 1)) / Math.sqrt(3)

    this.object.scale.setScalar(scale)

    this.object.rotation.set(
      state.rotationX,
      state.rotationY,
      0
    )

    const color = state.rotating
      ? '#ffcc00'
      : state.grabbed
        ? '#00ff88'
        : state.hovered
          ? '#ffffff'
          : '#00e5ff'

    this.material.color.set(color)
    this.edgeMaterial.color.set(color)

    this.renderer.render(
      this.scene,
      this.camera
    )
  }

  dispose(): void {

    cancelAnimationFrame(this.frame)

    this.geometry.dispose()
    this.material.dispose()
    this.edgeGeometry.dispose()
    this.edgeMaterial.dispose()

    this.scene.clear()

    this.renderer.dispose()
    this.renderer.domElement.remove()
  }
}
