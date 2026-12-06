import type { Round } from '../../trace'
import { placeholderStyle } from '../../styles'
import { Timeline } from './Timeline'
import { ConvergenceFunnel } from './ConvergenceFunnel'
import { RoundControls } from './RoundControls'

// the right column: the posterior-by-round line chart over the convergence
// funnel, then the mode switch and round clicker. the home for the
// interactive controls that will grow here later
export function RightPanel(props: {
  rounds: Round[]
  roundIndex: number
  roundCount: number
  mode: 'auto' | 'manual'
  onMode: (mode: 'auto' | 'manual') => void
  onFirst: () => void
  onPrev: () => void
  onNext: () => void
  onLast: () => void
}) {
  const {
    rounds,
    roundIndex,
    roundCount,
    mode,
    onMode,
    onFirst,
    onPrev,
    onNext,
    onLast,
  } = props

  return (
    <div
      style={{
        marginLeft: 'auto',
        display: 'flex',
        flexDirection: 'column',
        gap: '12px',
      }}
    >
      <Timeline rounds={rounds} roundIndex={roundIndex} />
      <ConvergenceFunnel rounds={rounds} roundIndex={roundIndex} />

      {/* mode switch: manual is out of scope for v1, disabled */}
      <span>
        mode:{' '}
        <label>
          <input
            type="radio"
            name="mode"
            checked={mode === 'auto'}
            disabled
            onChange={() => onMode('auto')}
          />
          auto
        </label>{' '}
        <label style={placeholderStyle()}>
          <input
            type="radio"
            name="mode"
            checked={mode === 'manual'}
            disabled
            onChange={() => onMode('manual')}
          />
          manual (later)
        </label>
      </span>

      <RoundControls
        roundIndex={roundIndex}
        roundCount={roundCount}
        onFirst={onFirst}
        onPrev={onPrev}
        onNext={onNext}
        onLast={onLast}
      />
    </div>
  )
}
