export interface SpatialObjectState {
  x: number
  y: number
  size: number
  grabbed: boolean
  hovered: boolean
}

export class SpatialObject {
  private readonly baseSize = 0.16
  private readonly zoomSize = 0.32

  private state: SpatialObjectState = {
    x: 0.5,
    y: 0.5,
    size: 0.16,
    grabbed: false,
    hovered: false
  }

  private owner: string | null = null
  private offsetX = 0
  private offsetY = 0
  private targetSize = this.baseSize

  getState(): SpatialObjectState {
    return { ...this.state }
  }

  getOwner(): string | null {
    return this.owner
  }

  hitTest(x: number, y: number): boolean {
    const half = this.state.size / 2

    return (
      Math.abs(x - this.state.x) <= half &&
      Math.abs(y - this.state.y) <= half
    )
  }

  hover(x: number, y: number): void {
    this.state.hovered = this.hitTest(x, y)
  }

  grab(hand: string, x: number, y: number): void {
    if (this.owner !== null) return
    if (!this.hitTest(x, y)) return

    this.owner = hand
    this.state.grabbed = true
    this.offsetX = this.state.x - x
    this.offsetY = this.state.y - y
  }

  move(hand: string, x: number, y: number): void {
    if (this.owner !== hand) return

    const half = this.state.size / 2

    const targetX = Math.max(
      half,
      Math.min(1 - half, x + this.offsetX)
    )

    const targetY = Math.max(
      half,
      Math.min(1 - half, y + this.offsetY)
    )

    this.state.x += (targetX - this.state.x) * 0.45
    this.state.y += (targetY - this.state.y) * 0.45
  }

  zoomIn(): void {
    this.targetSize = this.zoomSize
  }

  restoreSize(): void {
    this.targetSize = this.baseSize
  }

  updateScale(): void {
    const difference =
      this.targetSize - this.state.size

    if (Math.abs(difference) < 0.001) {
      this.state.size = this.targetSize
    } else {
      this.state.size += difference * 0.20
    }

    const half = this.state.size / 2

    this.state.x = Math.max(
      half,
      Math.min(1 - half, this.state.x)
    )

    this.state.y = Math.max(
      half,
      Math.min(1 - half, this.state.y)
    )
  }

  release(): void {
    this.owner = null
    this.state.grabbed = false
    this.state.hovered = false
  }

  clearHover(): void {
    this.state.hovered = false
  }

  reset(): void {
    this.release()
    this.targetSize = this.baseSize
    this.state.size = this.baseSize
    this.state.x = 0.5
    this.state.y = 0.5
  }
}
