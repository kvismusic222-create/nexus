
import { useRef, useState, useEffect } from 'react'
import {
  FilesetResolver,
  HandLandmarker,
  DrawingUtils
} from '@mediapipe/tasks-vision'

import { detectGesture } from './core/gestures/gestureEngine'
import { GestureStabilizer } from './core/gestures/gestureStabilizer'
import { SpatialCursor } from './core/spatial/spatialCursor'
import { SpatialObject } from './core/spatial/spatialObject'
import { drawSpatialObject } from './core/spatial/objectRenderer'
import { lazy, Suspense } from 'react'
import { SpatialRotation } from './core/spatial/spatialRotation'
import { Workspace, drawWorkspaceGuides } from './core/spatial/workspace'
import WorkspacePanel from './components/three/WorkspacePanel'
import './App.css'

const ThreeViewport = lazy(
  () => import('./components/three/ThreeViewport')
)

function App() {
  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const detectorRef = useRef<HandLandmarker | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const frameRef = useRef(0)
  const activeRef = useRef(false)
  const [threeActive, setThreeActive] = useState(false)
  const objectRef = useRef(new SpatialObject())
  const workspaceRef = useRef(new Workspace())
  const rotationRef = useRef(new SpatialRotation())
  const threeEnabledRef = useRef(false)
  const cursorRef = useRef(new SpatialCursor())
  const cursorHandRef = useRef<string | null>(null)
  const stabilizerRef = useRef(new GestureStabilizer())

  const [status, setStatus] = useState('STANDBY')
  const [running, setRunning] = useState(false)
  const [loading, setLoading] = useState(false)
  const [hands, setHands] = useState(0)
  const [fps, setFps] = useState(0)
  const [error, setError] = useState('')
  const [gestures, setGestures] = useState<string[]>([])

  function releaseResources() {
    activeRef.current = false
    objectRef.current.reset()
    workspaceRef.current.release()
    rotationRef.current.reset()
    cursorRef.current.reset()
    cursorHandRef.current = null
    stabilizerRef.current.reset()

    cancelAnimationFrame(frameRef.current)

    streamRef.current?.getTracks().forEach(track => {
      track.stop()
    })

    streamRef.current = null

    detectorRef.current?.close()
    detectorRef.current = null

    if (videoRef.current) {
      videoRef.current.srcObject = null
    }

    const canvas = canvasRef.current

    if (canvas) {
      canvas.getContext('2d')?.clearRect(
        0,
        0,
        canvas.width,
        canvas.height
      )
    }
  }

  function stopCamera() {
    releaseResources()

    setRunning(false)
    setHands(0)
    setFps(0)
    setGestures([])
    setStatus('STANDBY')
  }

  useEffect(() => {
    return () => {
      releaseResources()
    }
  }, [])

  async function startCamera() {
    if (loading || activeRef.current) return

    setLoading(true)
    setError('')
    setStatus('INITIALIZING')

    try {
      const vision = await FilesetResolver.forVisionTasks(
        '/wasm'
      )

      const options = {
        baseOptions: {
          modelAssetPath: '/models/hand_landmarker.task'
        },
        runningMode: 'VIDEO' as const,
        numHands: 2,
        minHandDetectionConfidence: 0.5,
        minHandPresenceConfidence: 0.5,
        minTrackingConfidence: 0.5
      }

      try {
        detectorRef.current =
          await HandLandmarker.createFromOptions(
            vision,
            {
              ...options,
              baseOptions: {
                ...options.baseOptions,
                delegate: 'GPU'
              }
            }
          )
      } catch {
        detectorRef.current =
          await HandLandmarker.createFromOptions(
            vision,
            options
          )
      }

      setStatus('CAMERA REQUEST')

      const stream =
        await navigator.mediaDevices.getUserMedia({
          video: {
            width: { ideal: 640 },
            height: { ideal: 480 },
            facingMode: 'user',
            frameRate: {
              ideal: 30,
              max: 30
            }
          },
          audio: false
        })

      streamRef.current = stream

      const video = videoRef.current!
      const canvas = canvasRef.current!

      video.srcObject = stream

      await video.play()

      canvas.width = video.videoWidth
      canvas.height = video.videoHeight

      const ctx = canvas.getContext('2d')!
      const drawing = new DrawingUtils(ctx)

      activeRef.current = true

      setRunning(true)
      setStatus('ONLINE')

      let lastVideoTime = -1
      let lastDetection = 0
      let lastReport = performance.now()
      let frames = 0

      function track(now: number) {
        if (!activeRef.current) return

        try {
          if (
            video.readyState >= 2 &&
            video.currentTime !== lastVideoTime &&
            now - lastDetection >= 50
          ) {
            lastVideoTime = video.currentTime
            lastDetection = now

            const result =
              detectorRef.current!.detectForVideo(
                video,
                now
              )

            ctx.clearRect(
              0,
              0,
              canvas.width,
              canvas.height
            )

            for (const landmarks of result.landmarks) {
              drawing.drawConnectors(
                landmarks,
                HandLandmarker.HAND_CONNECTIONS,
                {
                  color: '#00e5ff',
                  lineWidth: 2
                }
              )

              drawing.drawLandmarks(
                landmarks,
                {
                  color: '#ffffff',
                  fillColor: '#00e5ff',
                  radius: 3
                }
              )
            }

            setHands(result.landmarks.length)

            // GESTURE ENGINE

            const activeHands: string[] = []

            const interactions: {
              id: string
              gesture: string
              x: number
              y: number
            }[] = []

            const cursorCandidates: {
              id: string
              index: number
            }[] = []

            const detectedGestures =
              result.landmarks.map(
                (landmarks, index) => {
                  const points =
                    result.worldLandmarks[index] ??
                    landmarks

                  const detected =
                    detectGesture(points)

                  const hand =
                    result.handedness[index]?.[0]
                      ?.categoryName ?? 'HAND'

                  const handId = hand === 'HAND'
                    ? `HAND_${index}`
                    : hand

                  activeHands.push(handId)

                  const stableGesture =
                    stabilizerRef.current.update(
                      handId,
                      detected.gesture
                    )

                  const indexTip = landmarks[8]
                  const middleTip = landmarks[12]

                  interactions.push({
                    id: handId,
                    gesture: stableGesture,
                    x: stableGesture === 'DRAG'
                      ? (indexTip.x + middleTip.x) / 2
                      : stableGesture === 'GRAB' ||
                        stableGesture === 'OPEN_HAND'
                        ? [0, 5, 9, 13, 17].reduce(
                            (sum, i) => sum + landmarks[i].x,
                            0
                          ) / 5
                        : indexTip.x,
                    y: stableGesture === 'DRAG'
                      ? (indexTip.y + middleTip.y) / 2
                      : stableGesture === 'GRAB' ||
                        stableGesture === 'OPEN_HAND'
                        ? [0, 5, 9, 13, 17].reduce(
                            (sum, i) => sum + landmarks[i].y,
                            0
                          ) / 5
                        : indexTip.y
                  })

                  if (stableGesture === 'POINT') {
                    cursorCandidates.push({
                      id: handId,
                      index
                    })
                  }

                  return `${hand.toUpperCase()}: ${stableGesture}`
                }
              )

            stabilizerRef.current.retain(activeHands)

            if (threeEnabledRef.current) {
              const workspace = workspaceRef.current

              workspace.update(
                interactions,
                canvas.width / canvas.height
              )

              drawWorkspaceGuides(ctx, canvas, workspace)

              const mode = workspace.getMode()

              if (mode !== 'STANDBY') {
                detectedGestures.push(
                  `SPATIAL: ${mode}`
                )
              }

            } else {

            const object = objectRef.current

            object.clearHover()

            const rotation = rotationRef.current
            const owner = object.getOwner()

            const anchor = interactions.find(
              item =>
                item.id === owner &&
                item.gesture === 'DRAG'
            )

            let rotationEnded = false

            if (rotation.isActive()) {

              const controller = interactions.find(
                item =>
                  item.id === rotation.getController() &&
                  item.gesture === 'DRAG'
              )

              if (
                !threeEnabledRef.current ||
                !anchor ||
                !controller ||
                rotation.getAnchor() !== owner
              ) {
                rotation.end()
                rotationEnded = true

                if (anchor) {
                  object.rebaseDrag(
                    anchor.id,
                    anchor.x,
                    anchor.y
                  )
                }
              } else {
                rotation.update(controller)
              }

            } else if (
              threeEnabledRef.current &&
              anchor &&
              owner !== null
            ) {

              const secondHand = interactions.find(
                item =>
                  item.id !== owner &&
                  item.gesture === 'DRAG' &&
                  object.hitTest(item.x, item.y)
              )

              if (secondHand) {
                rotation.begin(
                  owner,
                  secondHand.id,
                  secondHand
                )
              }
            }

            rotation.tick()

            const angles = rotation.getRotation()

            object.setRotation(
              angles.x,
              angles.y,
              rotation.isActive()
            )

            if (rotation.isActive()) {
              detectedGestures.push(
                'DUAL HAND: ROTATING'
              )
            }

            if (rotation.isActive()) {
              // Posicao bloqueada durante a rotacao.
            } else if (owner !== null) {
              const interaction = interactions.find(
                item => item.id === owner
              )

              if (
                interaction &&
                interaction.gesture === 'DRAG'
              ) {
                if (!rotationEnded) {
                  object.move(
                    owner,
                    interaction.x,
                    interaction.y
                  )
                }
              } else {
                object.release()
              }
            } else {
              for (const interaction of interactions) {

                if (
                  interaction.gesture === 'POINT' &&
                  object.hitTest(
                    interaction.x,
                    interaction.y
                  )
                ) {
                  object.hover(
                    interaction.x,
                    interaction.y
                  )
                }

                if (interaction.gesture === 'DRAG') {
                  object.grab(
                    interaction.id,
                    interaction.x,
                    interaction.y
                  )
                }
              }
            }

            const hasGrab = interactions.some(
              item =>
                item.gesture === 'GRAB' &&
                object.hitTest(item.x, item.y)
            )

            const hasOpenHand = interactions.some(
              item =>
                item.gesture === 'OPEN_HAND' &&
                object.hitTest(item.x, item.y)
            )

            if (object.getOwner() === null) {
              if (hasOpenHand) {
                object.restoreSize()
              } else if (hasGrab) {
                object.zoomIn()
              }
            }

            if (!rotation.isActive()) {
              object.updateScale()
            }

            drawSpatialObject(
              ctx,
              canvas,
              object.getState()
            )

            }

            const selected =
              cursorCandidates.find(
                item => item.id === cursorHandRef.current
              ) ?? cursorCandidates[0]

            if (selected) {
              if (cursorHandRef.current !== selected.id) {
                cursorRef.current.reset()
              }

              cursorHandRef.current = selected.id

              const point =
                result.landmarks[selected.index][8]

              const cursor =
                cursorRef.current.update(point)

              const cx = cursor.x * canvas.width
              const cy = cursor.y * canvas.height

              ctx.save()

              ctx.strokeStyle = '#00e5ff'
              ctx.lineWidth = 2
              ctx.shadowColor = '#00e5ff'
              ctx.shadowBlur = 10

              ctx.beginPath()
              ctx.arc(cx, cy, 16, 0, Math.PI * 2)
              ctx.stroke()

              ctx.shadowBlur = 0
              ctx.setLineDash([4, 5])

              ctx.beginPath()
              ctx.arc(cx, cy, 24, 0, Math.PI * 2)
              ctx.stroke()

              ctx.setLineDash([])

              ctx.beginPath()

              ctx.moveTo(cx - 32, cy)
              ctx.lineTo(cx - 18, cy)

              ctx.moveTo(cx + 18, cy)
              ctx.lineTo(cx + 32, cy)

              ctx.moveTo(cx, cy - 32)
              ctx.lineTo(cx, cy - 18)

              ctx.moveTo(cx, cy + 18)
              ctx.lineTo(cx, cy + 32)

              ctx.stroke()

              ctx.fillStyle = '#ffffff'
              ctx.beginPath()
              ctx.arc(cx, cy, 3, 0, Math.PI * 2)
              ctx.fill()

              ctx.restore()

            } else {
              cursorRef.current.reset()
              cursorHandRef.current = null
            }

            setGestures(previous =>
              previous.join('|') ===
              detectedGestures.join('|')
                ? previous
                : detectedGestures
            )

            // PERFORMANCE MONITOR

            frames++

            if (now - lastReport >= 1000) {
              setFps(
                Math.round(
                  frames * 1000 /
                  (now - lastReport)
                )
              )

              frames = 0
              lastReport = now
            }
          }

          frameRef.current =
            requestAnimationFrame(track)

        } catch (err) {
          stopCamera()
          setStatus('ERROR')
          setError(String(err))
        }
      }

      frameRef.current =
        requestAnimationFrame(track)

    } catch (err) {
      stopCamera()
      setStatus('ERROR')
      setError(String(err))

    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="nexus">

      <header>
        <h1>N E X U S</h1>

        <p>SPATIAL INTERACTION SYSTEM</p>

        <small>
          HOLOGRAPHIC ENGINE // V0.6.0
        </small>
      </header>

      <section className="telemetry">

        <div>
          STATUS
          <strong>{status}</strong>
        </div>

        <div>
          HANDS
          <strong>{hands}</strong>
        </div>

        <div>
          TRACKING FPS
          <strong>{fps}</strong>
        </div>

      </section>

      <section className="gesture-panel">

        <small>
          GESTURE ENGINE // LIVE
        </small>

        {gestures.length === 0 ? (
          <strong>
            NO HAND DETECTED
          </strong>
        ) : (
          gestures.map((gesture, index) => (
            <strong key={index}>
              {gesture}
            </strong>
          ))
        )}

      </section>

      <section className="viewport">

        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
        />

        <canvas ref={canvasRef} />
        {threeActive && running && canvasRef.current && (
          <Suspense fallback={null}>
            <ThreeViewport
              source={workspaceRef.current}
              trackingCanvas={canvasRef.current}
            />
          </Suspense>
        )}

        {!running && (
          <div className="standby">
            {loading
              ? 'INITIALIZING...'
              : 'VISION OFFLINE'}
          </div>
        )}

        <span className="camera-label">
          NEXUS // OPTICAL SENSOR
        </span>

      </section>

      <section className="controls">

        <button
          onClick={startCamera}
          disabled={running || loading}
        >
          ACTIVATE VISION
        </button>

        <button
          onClick={stopCamera}
          disabled={!running}
        >
          DEACTIVATE
        </button>

      </section>

      {error && (
        <p className="error">
          {error}
        </p>
      )}

      <section className="controls">
        <button onClick={() => {
          const next = !threeEnabledRef.current
          threeEnabledRef.current = next
          workspaceRef.current.release()
          objectRef.current.release()
          rotationRef.current.end()
          setThreeActive(next)
        }}>
          {threeActive
            ? 'DEACTIVATE 3D ENGINE'
            : 'ACTIVATE 3D ENGINE'}
        </button>
      </section>

      

      {threeActive && (
        <WorkspacePanel source={workspaceRef.current} />
      )}

      <footer>
        LOCAL PROCESSING // MEDIAPIPE ENGINE
      </footer>

    </main>
  )
}

export default App
