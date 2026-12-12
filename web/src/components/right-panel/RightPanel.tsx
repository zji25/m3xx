import type { Round } from '../../trace'
import type { EngineCall } from '../../useEngine'
import { FONT, placeholderStyle } from '../../styles'
import { Timeline } from './Timeline'
import { ConvergenceFunnel } from './ConvergenceFunnel'
import { RoundControls } from './RoundControls'
import { RawDump } from './RawDump'

// the right column: the posterior-by-round line chart over the convergence
// funnel (two or more agents only), then the mode switch and round clicker.
// the raw engine dump sits last, collapsed by default behind a disclosure.
// the home for the interactive controls that will grow here later
export function RightPanel(props: {
  rounds: Round[]
  roundIndex: number
  roundCount: number
  calls: EngineCall[]
  onFirst: () => void
  onPrev: () => void
  onNext: () => void
  onLast: () => void
}) {
  const { rounds, roundIndex, roundCount, calls, onFirst, onPrev, onNext, onLast } =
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

      {/* raw engine json, collapsed by default; expand to inspect the trace */}
      <details>
        <summary
          style={{ fontSize: `${FONT.tiny}px`, color: '#999', cursor: 'pointer' }}
        >
          raw dump
        </summary>
        <RawDump calls={calls} roundIndex={roundIndex} />
      </details>
    </div>
  )
}
