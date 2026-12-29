import type { Landmark } from '../gestures/gestureTypes'

export interface CursorPosition {
  x: number
  y: number
}

export class SpatialCursor {
  private position: CursorPosition | null = null

  private readonly smoothing = 0.35

  update(point: Landmark): CursorPosition {
    const x = Math.max(0, Math.min(1, point.x))
    const y = Math.max(0, Math.min(1, point.y))

    if (!this.position) {
      this.position = { x, y }
    } else {
      this.position = {
        x: this.position.x +
          (x - this.position.x) * this.smoothing,

        y: this.position.y +
          (y - this.position.y) * this.smoothing
      }
    }

    return this.position
  }

  reset(): void {
    this.position = null
  }
}
