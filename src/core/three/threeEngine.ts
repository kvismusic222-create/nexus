import * as THREE from 'three'

export class ThreeEngine {

  private scene: THREE.Scene
  private camera: THREE.PerspectiveCamera
  private renderer: THREE.WebGLRenderer

  private geometry: THREE.BoxGeometry
  private material: THREE.MeshBasicMaterial
  private edgeGeometry: THREE.EdgesGeometry
  private edgeMaterial: THREE.LineBasicMaterial

  private object: THREE.Group
  private frame = 0
  private observer: ResizeObserver

  private container: HTMLElement

  constructor(container: HTMLElement) {

    this.container = container

    this.scene = new THREE.Scene()
    this.scene.background = new THREE.Color('#030a10')

    this.camera = new THREE.PerspectiveCamera(
      45,
      1,
      0.1,
      100
    )

    this.camera.position.set(0, 0, 5)

    this.renderer = new THREE.WebGLRenderer({
      antialias: false,
      powerPreference: 'low-power'
    })

    this.renderer.setPixelRatio(
      Math.min(window.devicePixelRatio, 1.5)
    )

    container.appendChild(
      this.renderer.domElement
    )

    this.geometry = new THREE.BoxGeometry(
      1.5,
      1.5,
      1.5
    )

    this.material = new THREE.MeshBasicMaterial({
      color: '#00e5ff',
      transparent: true,
      opacity: 0.12,
      depthWrite: false
    })

    const mesh = new THREE.Mesh(
      this.geometry,
      this.material
    )

    this.edgeGeometry = new THREE.EdgesGeometry(
      this.geometry
    )

    this.edgeMaterial = new THREE.LineBasicMaterial({
      color: '#00e5ff'
    })

    const edges = new THREE.LineSegments(
      this.edgeGeometry,
      this.edgeMaterial
    )

    this.object = new THREE.Group()

    this.object.add(mesh)
    this.object.add(edges)

    this.object.rotation.x = 0.4
    this.object.rotation.y = 0.6

    this.scene.add(this.object)

    this.observer = new ResizeObserver(
      () => this.resize()
    )

    this.observer.observe(container)

    this.resize()
    this.animate()
  }

  private resize(): void {

    const width = Math.max(
      this.container.clientWidth,
      1
    )

    const height = Math.max(
      this.container.clientHeight,
      1
    )

    this.camera.aspect = width / height

    this.camera.updateProjectionMatrix()

    this.renderer.setSize(width, height)
  }

  private animate = (): void => {

    this.frame = requestAnimationFrame(
      this.animate
    )

    this.object.rotation.y =
      performance.now() * 0.0005

    this.renderer.render(
      this.scene,
      this.camera
    )
  }

  dispose(): void {

    cancelAnimationFrame(this.frame)

    this.observer.disconnect()

    this.geometry.dispose()
    this.material.dispose()
    this.edgeGeometry.dispose()
    this.edgeMaterial.dispose()

    this.scene.clear()

    this.renderer.dispose()

    this.renderer.domElement.remove()
  }
}
