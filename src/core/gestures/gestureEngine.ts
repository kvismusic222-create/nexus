import type {
  Landmark,
  Gesture,
  GestureResult
} from './gestureTypes'

function distance(a: Landmark, b: Landmark): number {
  return Math.hypot(
    a.x - b.x,
    a.y - b.y,
    a.z - b.z
  )
}

function angle(
  a: Landmark,
  b: Landmark,
  c: Landmark
): number {
  const ab = {
    x: a.x - b.x,
    y: a.y - b.y,
    z: a.z - b.z
  }

  const cb = {
    x: c.x - b.x,
    y: c.y - b.y,
    z: c.z - b.z
  }

  const dot =
    ab.x * cb.x +
    ab.y * cb.y +
    ab.z * cb.z

  const length =
    Math.hypot(ab.x, ab.y, ab.z) *
    Math.hypot(cb.x, cb.y, cb.z)

  if (length === 0) return 0

  const cosine = Math.max(
    -1,
    Math.min(1, dot / length)
  )

  return Math.acos(cosine) * 180 / Math.PI
}

function fingerExtended(
  points: Landmark[],
  base: number,
  joint: number,
  tip: number
): boolean {

  const jointAngle = angle(
    points[base],
    points[joint],
    points[tip]
  )

  const tipDistance = distance(
    points[0],
    points[tip]
  )

  const jointDistance = distance(
    points[0],
    points[joint]
  )

  return (
    jointAngle > 145 &&
    tipDistance > jointDistance * 1.05
  )
}

export function detectGesture(
  points: Landmark[]
): GestureResult {

  const empty = {
    thumb: false,
    index: false,
    middle: false,
    ring: false,
    pinky: false
  }

  if (points.length !== 21) {
    return {
      gesture: 'UNKNOWN',
      fingers: empty,
      pinchDistance: 0
    }
  }

  const palmSize = Math.max(
    distance(points[0], points[9]),
    0.0001
  )

  const thumbDistance =
    distance(points[4], points[5]) / palmSize

  const fingers = {
    thumb: thumbDistance > 0.45,
    index: fingerExtended(points, 5, 6, 8),
    middle: fingerExtended(points, 9, 10, 12),
    ring: fingerExtended(points, 13, 14, 16),
    pinky: fingerExtended(points, 17, 18, 20)
  }

  const pinchDistance =
    distance(points[4], points[8]) / palmSize

  const extendedCount = [
    fingers.index,
    fingers.middle,
    fingers.ring,
    fingers.pinky
  ].filter(Boolean).length

  let gesture: Gesture = 'UNKNOWN'

  if (extendedCount === 4) {
    gesture = 'OPEN_HAND'
  }

  else if (extendedCount === 0) {
    gesture = 'GRAB'
  }

  else if (
    fingers.index &&
    fingers.middle &&
    !fingers.ring &&
    !fingers.pinky
  ) {
    gesture = 'DRAG'
  }

  else if (
    fingers.index &&
    !fingers.middle &&
    !fingers.ring &&
    !fingers.pinky
  ) {
    gesture = 'POINT'
  }

  else if (pinchDistance < 0.25) {
    gesture = 'PINCH'
  }

  return {
    gesture,
    fingers,
    pinchDistance
  }
}
