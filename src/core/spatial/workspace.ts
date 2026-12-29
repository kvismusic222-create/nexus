
export type ObjectKind =
  'cube' | 'sphere' | 'torus' | 'model'

export interface Interaction {
  id: string
  gesture: string
  x: number
  y: number
}

export interface SceneItem {
  id: string
  name: string
  kind: ObjectKind
  x: number
  y: number
  size: number
  targetSize: number
  rotationX: number
  rotationY: number
  files?: File[]
  status: string
}

interface DragSession {
  objectId: string
  owner: string
  offsetX: number
  offsetY: number
  controller?: string
  lastX: number
  lastY: number
}

interface ScaleSession {
  objectId: string
  first: string
  second: string
  distance: number
  size: number
}

const clamp = (v: number, min: number, max: number) =>
  Math.max(min, Math.min(max, v))

export class Workspace {
  private items: SceneItem[] = []
  private sequence = 0
  private selectedId: string | null = null
  private hoveredId: string | null = null
  private drag: DragSession | null = null
  private scaling: ScaleSession | null = null
  private consumed = new Set<string>()

  private aspect = 4 / 3
  readonly limit = 6

  constructor() {
    this.add('cube')
  }

  getItems(): readonly SceneItem[] {
    return this.items
  }

  getSelected(): string | null {
    return this.selectedId
  }

  select(id: string): void {
    if (this.items.some(item => item.id === id)) {
      this.selectedId = id
    }
  }

  getMode(): string {
    if (this.scaling) return 'SCALING'
    if (this.drag?.controller) return 'ROTATING'
    if (this.drag) return 'DRAGGING'
    return 'STANDBY'
  }

  getColor(item: SceneItem): string {
    if (this.scaling?.objectId === item.id) {
      return '#f08cff'
    }

    if (this.drag?.objectId === item.id) {
      return this.drag.controller
        ? '#ffcc00'
        : '#00ff88'
    }

    if (this.hoveredId === item.id) {
      return '#ffffff'
    }

    return '#00e5ff'
  }

  add(kind: ObjectKind, files?: File[]): SceneItem {
    if (this.items.length >= this.limit) {
      throw new Error('Limite de seis objetos atingido.')
    }

    const positions = [
      [0.5, 0.5],
      [0.25, 0.3],
      [0.75, 0.3],
      [0.25, 0.7],
      [0.75, 0.7],
      [0.5, 0.2]
    ]

    const position = positions.find(([x, y]) =>
      this.items.every(item =>
        Math.hypot(item.x - x, item.y - y) > 0.17
      )
    ) ?? [0.5, 0.5]

    const id = `OBJECT_${++this.sequence}`

    const model = files?.find(file =>
      /\.(glb|gltf)$/i.test(file.name)
    )

    const item: SceneItem = {
      id,
      name: model?.name ?? `${kind.toUpperCase()}_${this.sequence}`,
      kind,
      x: position[0],
      y: position[1],
      size: 0.18,
      targetSize: 0.18,
      rotationX: 0.4,
      rotationY: 0.6,
      files,
      status: 'READY'
    }

    this.items.push(item)
    this.selectedId = id
    return item
  }

  importModel(files: File[]): void {
    const models = files.filter(file =>
      /\.(glb|gltf)$/i.test(file.name)
    )

    if (models.length !== 1) {
      throw new Error('Selecione exatamente um modelo GLB ou GLTF.')
    }

    const total = files.reduce(
      (sum, file) => sum + file.size, 0
    )

    if (total > 30 * 1024 * 1024) {
      throw new Error('Modelo e recursos limitados a 30 MB.')
    }

    this.add('model', files)
  }

  removeSelected(): void {
    const id = this.selectedId
    if (!id) return

    if (
      this.drag?.objectId === id ||
      this.scaling?.objectId === id
    ) {
      this.release()
    }

    this.items = this.items.filter(item => item.id !== id)

    this.selectedId =
      this.items[this.items.length - 1]?.id ?? null
  }

  resetSelected(): void {
    const item = this.items.find(
      object => object.id === this.selectedId
    )

    if (!item) return

    item.rotationX = 0.4
    item.rotationY = 0.6
    item.size = 0.18
    item.targetSize = 0.18
    this.release()
  }

  private getItem(id: string): SceneItem | undefined {
    return this.items.find(item => item.id === id)
  }

  halfWidth(item: SceneItem): number {
    return item.size * Math.min(1, 1 / this.aspect) / 2
  }

  halfHeight(item: SceneItem): number {
    return item.size * Math.min(1, this.aspect) / 2
  }

  private hit(
    item: SceneItem,
    point: Interaction
  ): boolean {
    return (
      Math.abs(item.x - point.x) <= this.halfWidth(item) &&
      Math.abs(item.y - point.y) <= this.halfHeight(item)
    )
  }

  private target(point: Interaction): SceneItem | undefined {
    return this.items
      .filter(item => this.hit(item, point))
      .sort((a, b) =>
        Math.hypot(a.x - point.x, a.y - point.y) -
        Math.hypot(b.x - point.x, b.y - point.y)
      )[0]
  }

  private distance(
    first: Interaction,
    second: Interaction
  ): number {
    return Math.hypot(
      (first.x - second.x) * this.aspect,
      first.y - second.y
    )
  }

  private settle(): void {
    for (const item of this.items) {
      if (
        this.drag?.controller &&
        this.drag.objectId === item.id
      ) continue

      item.size += (item.targetSize - item.size) * 0.25

      if (Math.abs(item.targetSize - item.size) < 0.001) {
        item.size = item.targetSize
      }

      const hx = this.halfWidth(item)
      const hy = this.halfHeight(item)

      item.x = clamp(item.x, hx, 1 - hx)
      item.y = clamp(item.y, hy, 1 - hy)
    }
  }

  release(): void {
    this.drag = null
    this.scaling = null
    this.hoveredId = null
    this.consumed.clear()
  }

  update(
    hands: Interaction[],
    aspect: number
  ): void {
    this.aspect = Math.max(0.1, aspect)
    this.hoveredId = null

    for (const id of this.consumed) {
      const hand = hands.find(hand => hand.id === id)

      if (!hand || (
        hand.gesture !== 'GRAB' &&
        hand.gesture !== 'OPEN_HAND'
      )) {
        this.consumed.delete(id)
      }
    }

    const pointers = hands.filter(
      hand => hand.gesture === 'POINT'
    )

    const drags = hands.filter(
      hand => hand.gesture === 'DRAG'
    )

    const fists = hands.filter(
      hand => hand.gesture === 'GRAB'
    )

    // Redimensionamento capturado com duas maos.

    if (this.scaling) {
      const session = this.scaling

      const first = fists.find(
        hand => hand.id === session.first
      )

      const second = fists.find(
        hand => hand.id === session.second
      )

      const item = this.getItem(session.objectId)

      if (first && second && item) {
        const ratio =
          this.distance(first, second) / session.distance

        item.targetSize = clamp(
          session.size * ratio, 0.08, 0.52
        )

        this.settle()
        return
      }

      this.consumed.add(session.first)
      this.consumed.add(session.second)

      if (item) item.targetSize = item.size

      this.scaling = null
      this.settle()
      return
    }

    // Arraste e rotacao com duas maos.

    if (this.drag) {
      const session = this.drag

      const anchor = drags.find(
        hand => hand.id === session.owner
      )

      const item = this.getItem(session.objectId)

      if (!anchor || !item) {
        this.drag = null
        this.settle()
        return
      }

      if (session.controller) {
        const controller = drags.find(
          hand => hand.id === session.controller
        )

        if (!controller) {
          session.controller = undefined
          session.offsetX = item.x - anchor.x
          session.offsetY = item.y - anchor.y
        } else {
          const dx = controller.x - session.lastX
          const dy = controller.y - session.lastY

          session.lastX = controller.x
          session.lastY = controller.y

          if (Math.hypot(dx, dy) < 0.15) {
            item.rotationY -= dx * 5
            item.rotationX += dy * 5
          }
        }

        this.settle()
        return
      }

      const second = drags.find(hand =>
        hand.id !== session.owner &&
        this.hit(item, hand)
      )

      if (second) {
        session.controller = second.id
        session.lastX = second.x
        session.lastY = second.y
      } else {
        item.x += (
          anchor.x + session.offsetX - item.x
        ) * 0.45

        item.y += (
          anchor.y + session.offsetY - item.y
        ) * 0.45
      }

      this.settle()
      return
    }

    // Selecao individual pelo indicador.

    for (const hand of pointers) {
      const item = this.target(hand)

      if (item) {
        this.hoveredId = item.id
        this.selectedId = item.id
      }
    }

    // Duas maos fechadas iniciam escala continua.
    // Ambas precisam estar na area do mesmo objeto.

    if (fists.length >= 2) {
      const first = fists[0]
      const second = fists[1]

      const item = this.target(first)
      const distance = this.distance(first, second)

      if (
        item &&
        this.hit(item, second) &&
        distance > 0.045 &&
        first.id !== second.id &&
        !this.consumed.has(first.id) &&
        !this.consumed.has(second.id)
      ) {
        this.selectedId = item.id

        this.scaling = {
          objectId: item.id,
          first: first.id,
          second: second.id,
          distance,
          size: item.size
        }

        this.settle()
        return
      }
    }

    // Captura de um unico objeto.

    for (const hand of drags) {
      const item = this.target(hand)

      if (!item) continue

      this.selectedId = item.id

      this.drag = {
        objectId: item.id,
        owner: hand.id,
        offsetX: item.x - hand.x,
        offsetY: item.y - hand.y,
        lastX: hand.x,
        lastY: hand.y
      }

      return
    }

    // Escala localizada com uma mao.

    const changed = new Set<string>()

    for (const hand of hands) {
      if (this.consumed.has(hand.id)) continue

      if (
        hand.gesture !== 'GRAB' &&
        hand.gesture !== 'OPEN_HAND'
      ) continue

      const item = this.target(hand)

      if (!item || changed.has(item.id)) continue

      this.selectedId = item.id

      item.targetSize =
        hand.gesture === 'GRAB' ? 0.36 : 0.18

      changed.add(item.id)
    }

    this.settle()
  }
}

export function drawWorkspaceGuides(
  ctx: CanvasRenderingContext2D,
  canvas: HTMLCanvasElement,
  source: Workspace
): void {
  for (const item of source.getItems()) {
    const x = item.x * canvas.width
    const y = item.y * canvas.height

    const hx =
      source.halfWidth(item) * canvas.width

    const hy =
      source.halfHeight(item) * canvas.height

    const color = source.getColor(item)

    ctx.save()
    ctx.translate(x, y)
    ctx.strokeStyle = color
    ctx.globalAlpha =
      source.getSelected() === item.id ? 0.9 : 0.4

    ctx.lineWidth = 1
    ctx.setLineDash([4, 5])
    ctx.strokeRect(-hx, -hy, hx * 2, hy * 2)
    ctx.setLineDash([])

    ctx.scale(-1, 1)
    ctx.fillStyle = color
    ctx.font = '10px monospace'
    ctx.textAlign = 'center'

    ctx.fillText(
      item.name.slice(0, 18),
      0,
      y + hy + 14 < canvas.height
        ? hy + 14
        : -hy + 12
    )

    ctx.restore()
  }
}
