
import { useEffect, useRef, useState } from 'react'
import type {
  Workspace,
  ObjectKind
} from '../../core/spatial/workspace'

interface Props {
  source: Workspace
}

export default function WorkspacePanel({ source }: Props) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [, refresh] = useState(0)
  const [error, setError] = useState('')

  useEffect(() => {
    const timer = window.setInterval(
      () => refresh(value => value + 1), 250
    )

    return () => window.clearInterval(timer)
  }, [])

  const items = source.getItems()

  const selected = items.find(
    item => item.id === source.getSelected()
  )

  function add(kind: ObjectKind) {
    try {
      source.add(kind)
      setError('')
      refresh(value => value + 1)
    } catch (err) {
      setError(String(err))
    }
  }

  return (
    <section className="workspace-panel">

      <div className="workspace-heading">
        <strong>SPATIAL WORKSPACE</strong>
        <span>{items.length}/{source.limit} OBJECTS</span>
      </div>

      <div className="workspace-actions">
        <button onClick={() => add('cube')}>
          + CUBO
        </button>

        <button onClick={() => add('sphere')}>
          + ESFERA
        </button>

        <button onClick={() => add('torus')}>
          + ANEL
        </button>

        <button onClick={() => inputRef.current?.click()}>
          IMPORTAR 3D
        </button>
      </div>

      <input
        hidden
        ref={inputRef}
        type="file"
        multiple
        accept=".glb,.gltf,.bin,.png,.jpg,.jpeg,.webp"
        onChange={event => {
          try {
            const files = Array.from(
              event.target.files ?? []
            )

            if (files.length) {
              source.importModel(files)
              setError('')
              refresh(value => value + 1)
            }
          } catch (err) {
            setError(String(err))
          }

          event.target.value = ''
        }}
      />

      <div className="workspace-heading">
        <span>OBJECT LIBRARY</span>
        <strong>{source.getMode()}</strong>
      </div>

      <div className="workspace-list">
        {items.map(item => (
          <button
            key={item.id}
            className={
              item.id === source.getSelected()
                ? 'selected-object'
                : ''
            }
            onClick={() => {
              source.select(item.id)
              refresh(value => value + 1)
            }}
          >
            <span>{item.name}</span>
            <small>{item.status}</small>
          </button>
        ))}
      </div>

      {selected && (
        <div className="workspace-inspector">
          <span>
            SCALE {Math.round(selected.size / 0.18 * 100)}%
          </span>
          <span>
            X {Math.round(selected.rotationX * 180 / Math.PI)}°
          </span>
          <span>
            Y {Math.round(selected.rotationY * 180 / Math.PI)}°
          </span>
        </div>
      )}

      <div className="workspace-actions">
        <button
          disabled={!selected}
          onClick={() => source.resetSelected()}
        >
          RESTAURAR
        </button>

        <button
          disabled={!selected}
          onClick={() => source.removeSelected()}
        >
          REMOVER
        </button>
      </div>

      <p className="gesture-hint">
        ☝ Mirar · ✌ Arrastar · ✊ Ampliar · 🖐 Restaurar
      </p>

      <p className="gesture-hint">
        Duas mãos: ✌ + ✌ Rotação | ✊ + ✊ Escala
      </p>

      {error && <p className="error">{error}</p>}

    </section>
  )
}
