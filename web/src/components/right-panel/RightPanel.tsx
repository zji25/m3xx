import type { Round } from '../../trace'
import { FONT, placeholderStyle } from '../../styles'
import { Timeline } from './Timeline'
import { ConvergenceFunnel } from './ConvergenceFunnel'
import { RoundControls } from './RoundControls'

// the right column: the posterior-by-round line chart over the convergence
// funnel (two or more agents only), then the mode switch and round clicker.
// the home for the interactive controls that will grow here later
export function RightPanel(props: {
  rounds: Round[]
  roundIndex: number
  roundCount: number
  onFirst: () => void
  onPrev: () => void
  onNext: () => void
  onLast: () => void
}) {
  const { rounds, roundIndex, roundCount, onFirst, onPrev, onNext, onLast } =
    props

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '12px',
      }}
    >
      <Timeline rounds={rounds} roundIndex={roundIndex} />
      {/* one agent has no spread to show */}
      {rounds[0].posteriors.length > 1 && (
        <ConvergenceFunnel rounds={rounds} roundIndex={roundIndex} />
      )}

      {/* mode switch: read-only. auto is fixed, manual is out of scope in v1 */}
      <span style={{ fontSize: `${FONT.body}px` }}>
        mode:{' '}
        <label>
          <input type="radio" name="mode" checked disabled readOnly />
          auto
        </label>{' '}
        <label style={placeholderStyle}>
          <input type="radio" name="mode" checked={false} disabled readOnly />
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
