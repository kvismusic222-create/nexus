interface RotationPoint {
  x: number
  y: number
}

export class SpatialRotation {

  private anchor: string | null = null
  private controller: string | null = null

  private previous: RotationPoint | null = null

  private rotationX = 0.4
  private rotationY = 0.6

  private targetX = 0.4
  private targetY = 0.6

  private readonly sensitivity = 6
  private readonly smoothing = 0.35

  isActive(): boolean {
    return this.controller !== null
  }

  getAnchor(): string | null {
    return this.anchor
  }

  getController(): string | null {
    return this.controller
  }

  begin(
    anchor: string,
    controller: string,
    point: RotationPoint
  ): void {

    if (anchor === controller) return
    if (this.isActive()) return

    this.anchor = anchor
    this.controller = controller
    this.previous = { ...point }
  }

  update(point: RotationPoint): void {

    if (!this.previous) return

    const dx = point.x - this.previous.x
    const dy = point.y - this.previous.y

    this.previous = { ...point }

    // Ignorar saltos bruscos de rastreamento.
    if (Math.hypot(dx, dy) > 0.15) return

    if (Math.abs(dx) > 0.001) {
      this.targetY -= dx * this.sensitivity
    }

    if (Math.abs(dy) > 0.001) {
      this.targetX += dy * this.sensitivity
    }
  }

  tick(): void {

    this.rotationX +=
      (this.targetX - this.rotationX) *
      this.smoothing

    this.rotationY +=
      (this.targetY - this.rotationY) *
      this.smoothing
  }

  getRotation() {
    return {
      x: this.rotationX,
      y: this.rotationY
    }
  }

  end(): void {
    this.anchor = null
    this.controller = null
    this.previous = null

    this.targetX = this.rotationX
    this.targetY = this.rotationY
  }

  reset(): void {
    this.end()

    this.rotationX = 0.4
    this.rotationY = 0.6

    this.targetX = 0.4
    this.targetY = 0.6
  }
}
