import { useEffect, useRef } from 'react'

// the round clicker: first / prev / next / last with a "round i / n" readout.
// steps on the left / right arrow keys
export function RoundControls(props: {
  roundIndex: number
  roundCount: number
  onFirst: () => void
  onPrev: () => void
  onNext: () => void
  onLast: () => void
}) {
  const { roundIndex, roundCount, onFirst, onPrev, onNext, onLast } = props

  // hold the latest handlers in a ref so the window listener binds once yet
  // always calls the current closures (which clamp at the bounds)
  const handlers = useRef({ onPrev, onNext })
  handlers.current = { onPrev, onNext }
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // leave browser/app shortcuts and focused form fields alone
      if (e.metaKey || e.ctrlKey || e.altKey) return
      const t = e.target as HTMLElement | null
      if (
        t &&
        (t.tagName === 'INPUT' ||
          t.tagName === 'SELECT' ||
          t.tagName === 'TEXTAREA' ||
          t.isContentEditable)
      )
        return
      const h = handlers.current
      switch (e.key) {
        case 'ArrowLeft':
          h.onPrev()
          break
        case 'ArrowRight':
          h.onNext()
          break
        default:
          return
      }
      e.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return (
    <span>
      <button onClick={onFirst} disabled={roundIndex === 0}>
        |&lt;
      </button>
      <button onClick={onPrev} disabled={roundIndex === 0}>
        &lt;
      </button>
      <span style={{ margin: '0 6px' }}>
        round {roundIndex} / {roundCount - 1}
      </span>
      <button onClick={onNext} disabled={roundIndex >= roundCount - 1}>
        &gt;
      </button>
      <button onClick={onLast} disabled={roundIndex >= roundCount - 1}>
        &gt;|
      </button>
    </span>
  )
}
