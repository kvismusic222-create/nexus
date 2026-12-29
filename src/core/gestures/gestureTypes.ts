
export type Gesture =
  | 'OPEN_HAND'
  | 'GRAB'
  | 'PINCH'
  | 'POINT'
  | 'DRAG'
  | 'UNKNOWN'

export interface Landmark {
  x: number
  y: number
  z: number
}

export interface GestureResult {
  gesture: Gesture
  fingers: {
    thumb: boolean
    index: boolean
    middle: boolean
    ring: boolean
    pinky: boolean
  }
  pinchDistance: number
}
