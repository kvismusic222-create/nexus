import type {
  SpatialObjectState
} from './spatialObject'

export function drawSpatialObject(
  ctx: CanvasRenderingContext2D,
  canvas: HTMLCanvasElement,
  object: SpatialObjectState
): void {

  const x = object.x * canvas.width
  const y = object.y * canvas.height

  const width = object.size * canvas.width
  const height = object.size * canvas.height

  const color = object.grabbed
    ? '#00ff88'
    : object.hovered
      ? '#ffffff'
      : '#00e5ff'

  ctx.save()

  ctx.translate(x, y)

  ctx.strokeStyle = color
  ctx.lineWidth = 2

  ctx.shadowColor = color
  ctx.shadowBlur = 12

  ctx.fillStyle = object.grabbed
    ? 'rgba(0,255,136,0.15)'
    : 'rgba(0,229,255,0.10)'

  ctx.fillRect(
    -width / 2,
    -height / 2,
    width,
    height
  )

  ctx.strokeRect(
    -width / 2,
    -height / 2,
    width,
    height
  )

  ctx.shadowBlur = 0
  ctx.lineWidth = 1

  ctx.strokeRect(
    -width / 2 + 6,
    -height / 2 + 6,
    width - 12,
    height - 12
  )

  ctx.beginPath()
  ctx.moveTo(-10, 0)
  ctx.lineTo(10, 0)
  ctx.moveTo(0, -10)
  ctx.lineTo(0, 10)
  ctx.stroke()

  ctx.scale(-1, 1)

  ctx.fillStyle = color
  ctx.font = '11px monospace'
  ctx.textAlign = 'center'

  ctx.fillText(
    'OBJECT_001',
    0,
    height / 2 + 15
  )

  ctx.fillText(
    object.grabbed
      ? 'CAPTURED'
      : object.hovered
        ? 'TARGET LOCK'
        : 'STANDBY',
    0,
    -height / 2 - 8
  )

  ctx.restore()
}
