import { useEffect, useRef, useState } from 'react'
import { ThreeEngine } from '../../core/three/threeEngine'

export default function ThreeViewport() {

  const containerRef = useRef<HTMLDivElement>(null)

  const [error, setError] = useState('')

  useEffect(() => {

    if (!containerRef.current) return

    let engine: ThreeEngine | null = null

    try {

      engine = new ThreeEngine(
        containerRef.current
      )

    } catch (err) {

      setError(String(err))
    }

    return () => {
      engine?.dispose()
    }

  }, [])

  return (
    <section style={{
      border: '1px solid #00e5ff',
      background: '#030a10',
      marginTop: '15px',
      padding: '12px'
    }}>

      <div style={{
        color: '#00e5ff',
        fontSize: '11px',
        letterSpacing: '2px',
        marginBottom: '10px'
      }}>
        NEXUS // THREE-DIMENSIONAL ENGINE
      </div>

      <div
        ref={containerRef}
        style={{
          width: '100%',
          height: '300px',
          overflow: 'hidden'
        }}
      />

      {error && (
        <p style={{ color: '#ff7777' }}>
          {error}
        </p>
      )}

      <div style={{
        color: '#83a6b5',
        fontSize: '10px',
        marginTop: '10px'
      }}>
        OBJECT_001 // CUBE MESH
      </div>

    </section>
  )
}
