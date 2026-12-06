import { useArrowKeys } from '../../useKeys'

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

  useArrowKeys({ axis: 'horizontal', onPrev, onNext })

  const btn = { font: 'inherit' }

  return (
    <span>
      <button onClick={onFirst} disabled={roundIndex === 0} style={btn}>
        |&lt;
      </button>
      <button onClick={onPrev} disabled={roundIndex === 0} style={btn}>
        &lt;
      </button>
      <span style={{ margin: '0 6px' }}>
        round {roundIndex} / {roundCount - 1}
      </span>
      <button onClick={onNext} disabled={roundIndex >= roundCount - 1} style={btn}>
        &gt;
      </button>
      <button onClick={onLast} disabled={roundIndex >= roundCount - 1} style={btn}>
        &gt;|
      </button>
    </span>
  )
}
