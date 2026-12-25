import { ink, inkMuted } from '../../theme/colors'
import type { Segment } from '../../model/shift'
import type { FocusRegress } from '../../model/regress'
import { coordLabel, type TargetProfile } from '../../model/target'
import type { Round } from '../../model/trace'
import { roundAxis, type RoundAxis, type RunView } from '../../runState'
import { FONT, placeholderStyle, tableLead } from '../../theme/styles'
import { TargetTable } from '../../ui/TargetTable'
import { CellList } from './CellList'
import { ConvergenceFunnel } from './convergence/ConvergenceFunnel'
import { RoundRail } from './convergence/RoundRail'
import { Foresights } from './Foresights'
import { RunTree } from './RunTree'
import { ViewSwitch } from './ViewSwitch'

// coordinate label row
const coordLabelHeight = 18

// the run by round: the round rail beside one posterior-by-round chart per
// coordinate fⱼ or beside the tree of every world's run, the target table, the
// cell list, and the mode switch. focusing an agent narrows the charts to its
// own line. the charts run on across ground shifts; a tree belongs to one
// segment, so beside it the rail keeps to that segment too
export function RunControls(props: {
  // the segment on screen
  segment: Segment
  segmentIndex: number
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
  regress: FocusRegress | null
  view: RunView
  onSelectView: (view: RunView) => void
}) {
  const { segment, segmentIndex, rounds, roundIndex, axis, targetProfile, coord } = props
  const { onSelectCoord, onSelect, focus, regress, view, onSelectView } = props

  const { model, frames, tree } = segment
  const everyWorld = view === 'worlds'
  const { coords } = targetProfile
  const round = rounds[roundIndex]
  const drawnAgents = focus === null ? frames.map((_, a) => a) : [focus]

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '12px',
      }}
    >
      <div style={tableLead}>
        <ViewSwitch view={view} onSelect={onSelectView} />
        {/* scrolls sideways on overflow */}
        <div style={{ display: 'flex', gap: '8px', overflowX: 'auto' }}>
          <div style={{ flexShrink: 0 }}>
            <div style={{ height: coordLabelHeight }} />
            {everyWorld ? (
              <RoundRail
                rounds={segment.rounds}
                roundIndex={round.round}
                axis={roundAxis([segment.rounds.length])}
                firstSegment={segmentIndex}
                rowCount={tree.levels.length}
                onSelect={(r) => onSelect(axis.indexOf(segmentIndex, r))}
              />
            ) : (
              <RoundRail
                rounds={rounds}
                roundIndex={roundIndex}
                axis={axis}
                firstSegment={0}
                rowCount={rounds.length}
                onSelect={onSelect}
              />
            )}
          </div>
          {everyWorld ? (
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ height: coordLabelHeight, lineHeight: 1 }}>
                <span style={{ fontSize: `${FONT.tiny}px` }}>{coordLabel(coords[coord], coord)}</span>
              </div>
              <RunTree
                segment={segment}
                round={round}
                coords={coords}
                coord={coord}
                trueWorld={focus === null ? model.true_world : null}
                focus={focus}
                regress={regress}
              />
            </div>
          ) : (
            coords.map((cp, j) => {
              const selected = j === coord
              return (
                <div
                  key={j}
                  style={{ display: 'flex', flexDirection: 'column', flexShrink: 0 }}
                >
                  {/* names fⱼ with its clause and selects it */}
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
            })
          )}
        </div>
        {everyWorld && focus !== null && (
          <Foresights segment={segment} round={round} coords={coords} coord={coord} focus={focus} />
        )}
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
