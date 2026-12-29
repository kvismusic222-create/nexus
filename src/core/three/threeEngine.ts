
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import type {
  Workspace,
  SceneItem
} from '../spatial/workspace'

interface Visual {
  root: THREE.Group
  primitive?: THREE.Group
  surface?: THREE.MeshBasicMaterial
  edges?: THREE.LineBasicMaterial
}

function disposeTree(root: THREE.Object3D): void {
  const geometries = new Set<THREE.BufferGeometry>()
  const materials = new Set<THREE.Material>()
  const textures = new Set<THREE.Texture>()

  root.traverse(object => {
    const mesh = object as THREE.Mesh

    if (mesh.geometry) {
      geometries.add(mesh.geometry)
    }

    if (mesh.material) {
      const list = Array.isArray(mesh.material)
        ? mesh.material
        : [mesh.material]

      for (const material of list) {
        materials.add(material)

        for (const value of Object.values(material)) {
          if (value instanceof THREE.Texture) {
            textures.add(value)
          }
        }
      }
    }
  })

  textures.forEach(texture => texture.dispose())
  materials.forEach(material => material.dispose())
  geometries.forEach(geometry => geometry.dispose())
}

export class ThreeEngine {
  private scene = new THREE.Scene()

  private camera = new THREE.OrthographicCamera(
    -1, 1, 1, -1, 0.1, 100
  )

  private renderer: THREE.WebGLRenderer

  private source: Workspace
  private trackingCanvas: HTMLCanvasElement

  private nodes = new Map<string, Visual>()

  private frame = 0
  private lastFrame = 0
  private width = 0
  private height = 0
  private disposed = false

  constructor(
    container: HTMLElement,
    source: Workspace,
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

    this.renderer.setPixelRatio(1)
    this.renderer.setClearColor(0, 0)

    const canvas = this.renderer.domElement

    canvas.style.position = 'absolute'
    canvas.style.inset = '0'
    canvas.style.width = '100%'
    canvas.style.height = '100%'
    canvas.style.objectFit = 'contain'
    canvas.style.pointerEvents = 'none'

    container.appendChild(canvas)

    this.scene.add(
      new THREE.AmbientLight(0xffffff, 1.8)
    )

    const light = new THREE.DirectionalLight(
      0xa5eaff, 2
    )

    light.position.set(3, 4, 5)
    this.scene.add(light)

    this.frame = requestAnimationFrame(this.animate)
  }

  private geometry(item: SceneItem): THREE.BufferGeometry {
    if (item.kind === 'sphere') {
      return new THREE.SphereGeometry(0.5, 20, 12)
    }

    if (item.kind === 'torus') {
      return new THREE.TorusGeometry(0.34, 0.12, 10, 24)
    }

    return new THREE.BoxGeometry(1, 1, 1)
  }

  private createVisual(item: SceneItem): Visual {
    const root = new THREE.Group()
    const primitive = new THREE.Group()

    const geometry = this.geometry(item)

    geometry.computeBoundingSphere()

    const radius = geometry.boundingSphere?.radius ?? 1

    primitive.scale.setScalar(
      0.5 / Math.max(radius, 0.001)
    )

    const surface = new THREE.MeshBasicMaterial({
      color: '#00e5ff',
      transparent: true,
      opacity: 0.12,
      depthWrite: false
    })

    const edges = new THREE.LineBasicMaterial({
      color: '#00e5ff',
      transparent: true,
      opacity: 0.85
    })

    primitive.add(new THREE.Mesh(geometry, surface))

    const wire = item.kind === 'cube'
      ? new THREE.EdgesGeometry(geometry)
      : new THREE.WireframeGeometry(geometry)

    primitive.add(
      new THREE.LineSegments(wire, edges)
    )

    root.add(primitive)
    this.scene.add(root)

    const visual: Visual = {
      root,
      primitive,
      surface,
      edges
    }

    this.nodes.set(item.id, visual)

    if (item.kind === 'model') {
      void this.loadModel(item, visual)
    }

    return visual
  }

  private async loadModel(
    item: SceneItem,
    visual: Visual
  ): Promise<void> {
    const files = item.files ?? []

    const rootFile = files.find(file =>
      /\.(glb|gltf)$/i.test(file.name)
    )

    if (!rootFile) {
      item.status = 'ERROR: modelo ausente'
      return
    }

    item.status = 'LOADING'

    const urls = new Map<string, string>()

    try {
      const manager = new THREE.LoadingManager()

      manager.setURLModifier(url => {
        if (
          url.startsWith('data:') ||
          url.startsWith('blob:')
        ) return url

        let name = url.split(/[\\/]/).pop() ?? url

        try {
          name = decodeURIComponent(name)
        } catch {
          // Manter nome original.
        }

        const file = files.find(
          resource => resource.name === name
        )

        if (!file) {
          throw new Error(
            `Recurso local nao encontrado: ${name}`
          )
        }

        let localUrl = urls.get(name)

        if (!localUrl) {
          localUrl = URL.createObjectURL(file)
          urls.set(name, localUrl)
        }

        return localUrl
      })

      const loader = new GLTFLoader(manager)

      const result = await loader.parseAsync(
        await rootFile.arrayBuffer(),
        ''
      )

      if (
        this.disposed ||
        this.nodes.get(item.id) !== visual
      ) {
        disposeTree(result.scene)
        return
      }

      const bounds = new THREE.Box3().setFromObject(
        result.scene
      )

      const sphere = bounds.getBoundingSphere(
        new THREE.Sphere()
      )

      if (
        !Number.isFinite(sphere.radius) ||
        sphere.radius <= 0
      ) {
        disposeTree(result.scene)
        throw new Error('Modelo sem geometria valida.')
      }

      let vertices = 0

      result.scene.traverse(object => {
        const mesh = object as THREE.Mesh

        vertices += mesh.geometry?.attributes
          ?.position?.count ?? 0
      })

      if (vertices > 500000) {
        disposeTree(result.scene)
        throw new Error('Modelo muito complexo para o modo leve.')
      }

      const centered = new THREE.Group()
      centered.add(result.scene)
      centered.position.copy(sphere.center).multiplyScalar(-1)

      const normalized = new THREE.Group()
      normalized.add(centered)

      normalized.scale.setScalar(
        0.5 / sphere.radius
      )

      if (visual.primitive) {
        visual.root.remove(visual.primitive)
        disposeTree(visual.primitive)
        visual.primitive = undefined
        visual.surface = undefined
        visual.edges = undefined
      }

      visual.root.add(normalized)

      item.status = 'READY'

    } catch (error) {
      item.status = `ERROR: ${String(error)}`
    } finally {
      urls.forEach(url => URL.revokeObjectURL(url))
    }
  }

  private resize(): void {
    const width = Math.max(1, this.trackingCanvas.width)
    const height = Math.max(1, this.trackingCanvas.height)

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

  private animate = (now: number): void => {
    if (this.disposed) return

    this.frame = requestAnimationFrame(this.animate)

    // Limitar renderizacao a aproximadamente 30 FPS.
    if (now - this.lastFrame < 33) return

    if (document.hidden) return

    this.lastFrame = now

    this.resize()

    const items = this.source.getItems()
    const activeIds = new Set(items.map(item => item.id))

    for (const [id, visual] of this.nodes) {
      if (!activeIds.has(id)) {
        this.scene.remove(visual.root)
        disposeTree(visual.root)
        this.nodes.delete(id)
      }
    }

    const aspect = this.width / this.height

    for (const item of items) {
      const visual =
        this.nodes.get(item.id) ?? this.createVisual(item)

      visual.root.position.set(
        (1 - 2 * item.x) * aspect,
        1 - 2 * item.y,
        0
      )

      visual.root.rotation.set(
        item.rotationX,
        item.rotationY,
        0
      )

      visual.root.scale.setScalar(
        item.size * 2 * Math.min(aspect, 1)
      )

      const color = this.source.getColor(item)

      visual.surface?.color.set(color)
      visual.edges?.color.set(color)
    }

    this.renderer.render(this.scene, this.camera)
  }

  dispose(): void {
    if (this.disposed) return

    this.disposed = true

    cancelAnimationFrame(this.frame)

    for (const visual of this.nodes.values()) {
      disposeTree(visual.root)
    }

    this.nodes.clear()
    this.scene.clear()

    this.renderer.dispose()
    this.renderer.domElement.remove()
  }
}
