import { ink, inkMuted } from '../../theme/colors'
import type { Segment } from '../../model/shift'
import { coordLabel, type TargetProfile } from '../../model/target'
import type { Round } from '../../model/trace'
import type { RoundAxis } from '../../runState'
import { FONT, placeholderStyle, tableLead } from '../../theme/styles'
import { agentsSeenBy, povOf } from '../../lens/pov'
import { TargetTable } from '../../ui/TargetTable'
import { CellList } from './CellList'
import { ConvergenceFunnel } from './convergence/ConvergenceFunnel'
import { RoundRail } from './convergence/RoundRail'

// coordinate label row
const coordLabelHeight = 18

// the run by round: the round rail beside one posterior-by-round chart per
// coordinate fⱼ, the target table, the cell list, and the mode switch.
// focusing an agent narrows the charts to its own line
export function RunControls(props: {
  // the segment on screen
  segment: Segment
  // the rounds of every segment, with the one on screen at `roundIndex`
  rounds: Round[]
  roundIndex: number
  axis: RoundAxis
  targetProfile: TargetProfile
  coord: number
  onSelectCoord: (c: number) => void
  onSelect: (round: number) => void
  // the focused agent, or null for god's omniscient view
  focus: number | null
}) {
  const { segment, rounds, roundIndex, axis, targetProfile, coord, focus } = props
  const { onSelectCoord, onSelect } = props

  const { model, frames } = segment
  const { coords } = targetProfile
  const round = rounds[roundIndex]
  const drawnAgents = agentsSeenBy(povOf(focus), frames.length)

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '12px',
      }}
    >
      {/* the round rail beside one chart per coordinate; scrolls sideways on
          overflow */}
      <div style={{ ...tableLead, display: 'flex', gap: '8px', overflowX: 'auto' }}>
        <div style={{ flexShrink: 0 }}>
          <div style={{ height: coordLabelHeight }} />
          <RoundRail
            rounds={rounds}
            roundIndex={roundIndex}
            axis={axis}
            onSelect={onSelect}
          />
        </div>
        {coords.map((cp, j) => {
          const selected = j === coord
          return (
            <div
              key={j}
              style={{ display: 'flex', flexDirection: 'column', flexShrink: 0 }}
            >
              {/* names each coordinate fⱼ with its clause and selects it */}
              <div style={{ height: coordLabelHeight, lineHeight: 1 }}>
                <button
                  type="button"
                  onClick={() => onSelectCoord(j)}
                  style={{
                    background: 'transparent',
                    border: 'none',
                    padding: 0,
                    lineHeight: 1,
                    cursor: 'pointer',
                    fontFamily: 'inherit',
                    fontSize: `${FONT.tiny}px`,
                    fontWeight: selected ? 'bold' : 'normal',
                    color: selected ? ink : inkMuted,
                    textAlign: 'left',
                  }}
                >
                  {coordLabel(cp, j)}
                </button>
              </div>
              <ConvergenceFunnel
                rounds={rounds}
                roundIndex={roundIndex}
                segmentStarts={axis.starts}
                coord={j}
                profile={cp}
                agents={drawnAgents}
              />
            </div>
          )
        })}
      </div>

      <TargetTable
        model={model}
        round={round}
        targetProfile={targetProfile}
        coord={coord}
        focus={focus}
        onSelectCoord={onSelectCoord}
      />
      <CellList
        model={model}
        frames={frames}
        round={round}
        rounds={segment.rounds}
        coords={coords}
        coord={coord}
        focus={focus}
      />

      {/* mode switch: read-only. auto is fixed, manual is out of scope in v1 */}
      <span style={{ fontSize: `${FONT.small}px` }}>
        <label>
          <input type="radio" name="mode" checked disabled readOnly />
          auto
        </label>{' '}
        <label style={placeholderStyle}>
          <input type="radio" name="mode" checked={false} disabled readOnly />
          manual (tbd)
        </label>
      </span>
    </div>
  )
}
