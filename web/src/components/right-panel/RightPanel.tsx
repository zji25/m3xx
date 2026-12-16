import { chartGeom } from '../../chart'
import { inkMuted } from '../../colors'
import { type ModelInput, type TargetProfile } from '../../model'
import type { Round } from '../../trace'
import type { RoundAxis } from '../../runState'
import type { EngineCall } from '../../useEngine'
import { FONT, placeholderStyle } from '../../styles'
import { Timeline } from './Timeline'
import { ConvergenceFunnel } from './ConvergenceFunnel'
import { ChainView } from './ChainView'
import { RoundControls } from './RoundControls'
import { RawDump } from './RawDump'

// the right column:
// - the round rail beside the vertical posterior-by-round chart and the
//   convergence funnel (n>=2 only), all sharing the round axis
// - the mode switch
// - the raw engine dump, collapsed by default behind a disclosure
// the home for the interactive controls that will grow here later
export function RightPanel(props: {
  rounds: Round[]
  roundIndex: number
  axis: RoundAxis
  model: ModelInput
  targetProfile: TargetProfile
  segmentRounds: Round[]
  segmentRoundIndex: number
  calls: EngineCall[]
  onSelect: (round: number) => void
  dumpOpen: boolean
  onToggleDump: (open: boolean) => void
}) {
  const {
    rounds,
    roundIndex,
    axis,
    model,
    targetProfile,
    segmentRounds,
    segmentRoundIndex,
    calls,
    onSelect,
    dumpOpen,
    onToggleDump,
  } = props

  const { w: chartW } = chartGeom(rounds)
  const range = targetProfile.range
  // a safety eval carries a tint the charts wash with
  const tint = targetProfile.tint

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '12px',
      }}
    >
      {/* the round rail then the charts, side by side, sharing the round axis */}
      <div style={{ display: 'flex', gap: '12px' }}>
        <RoundControls
          rounds={rounds}
          roundIndex={roundIndex}
          axis={axis}
          onSelect={onSelect}
        />
        <Timeline
          rounds={rounds}
          roundIndex={roundIndex}
          segmentStarts={axis.starts}
          range={range}
          tint={tint}
        />
        {/* one agent has no spread to show */}
        <div style={{ width: chartW }}>
          {rounds[0].posteriors.length > 1 && (
            <ConvergenceFunnel
              rounds={rounds}
              roundIndex={roundIndex}
              segmentStarts={axis.starts}
              range={range}
              tint={tint}
            />
          )}
        </div>
      </div>

      {/* the meet drawn as a connectivity graph */}
      <ChainView model={model} rounds={segmentRounds} roundIndex={segmentRoundIndex} />

      {/* mode switch: read-only. auto is fixed, manual is out of scope in v1 */}
      <span style={{ fontSize: `${FONT.small}px` }}>
        mode:{' '}
        <label>
          <input type="radio" name="mode" checked disabled readOnly />
          auto
        </label>{' '}
        <label style={placeholderStyle}>
          <input type="radio" name="mode" checked={false} disabled readOnly />
          manual (tbd)
        </label>
      </span>

      {/* raw engine json, collapsed by default; expand to inspect the trace */}
      <details open={dumpOpen} onToggle={(e) => onToggleDump(e.currentTarget.open)}>
        <summary
          style={{ fontSize: `${FONT.tiny}px`, color: inkMuted, cursor: 'pointer' }}
        >
          raw dump
        </summary>
        <RawDump calls={calls} roundIndex={segmentRoundIndex} />
      </details>
    </div>
  )
}
