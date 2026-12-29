import { useEffect, useRef, useState } from 'react'

import { ThreeEngine } from '../../core/three/threeEngine'

import type { SpatialObject } from '../../core/spatial/spatialObject'

interface Props {
  source: SpatialObject
  trackingCanvas: HTMLCanvasElement
}

export default function ThreeViewport({
  source,
  trackingCanvas
}: Props) {

  const containerRef = useRef<HTMLDivElement>(null)

  const [error, setError] = useState('')

  useEffect(() => {

    if (!containerRef.current) return

    let engine: ThreeEngine | null = null

    try {

      engine = new ThreeEngine(
        containerRef.current,
        source,
        trackingCanvas
      )

    } catch (err) {

      setError(String(err))
    }

    return () => {
      engine?.dispose()
    }

  }, [source, trackingCanvas])

  return (
    <div
      ref={containerRef}
      className="three-overlay"
    >
      {error && (
        <p className="three-error">
          {error}
        </p>
      )}
    </div>
  )
}
