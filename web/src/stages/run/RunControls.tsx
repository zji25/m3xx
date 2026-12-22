import { event, ink, inkMuted } from '../../theme/colors'
import type { ModelInput } from '../../model/model'
import { axisTicks, coordLabel, type TargetProfile } from '../../model/target'
import type { FrameInfo, Round } from '../../model/trace'
import type { RoundAxis } from '../../runState'
import type { EngineCall } from '../../model/useEngine'
import { FONT, placeholderStyle, tableLead } from '../../theme/styles'
import { washStepped, washTint } from '../../theme/tint'
import { agentsSeenBy, godOnly, povOf } from '../../lens/pov'
import { Reserve } from '../../lens/Reserve'
import { TargetTable } from '../../ui/TargetTable'
import { CellList } from './CellList'
import { ConvergenceFunnel } from './convergence/ConvergenceFunnel'
import { RoundRail } from './convergence/RoundRail'
import { RawDump } from './RawDump'

// coordinate label row
const coordLabelHeight = 18

// the run by round: the round rail beside one posterior-by-round chart per
// coordinate fⱼ, the target table, the cell list, the mode switch, and the raw
// engine dump. focusing an agent narrows the charts to its own line and hides
// the god-only dump, which keeps its space so nothing reflows
export function RunControls(props: {
  model: ModelInput
  frames: FrameInfo[]
  // the round on screen, at `roundIndex` of `rounds`
  round: Round
  rounds: Round[]
  segmentRounds: Round[]
  roundIndex: number
  axis: RoundAxis
  numAgents: number
  targetProfile: TargetProfile
  coord: number
  onSelectCoord: (c: number) => void
  segmentRoundIndex: number
  calls: EngineCall[]
  onSelect: (round: number) => void
  dumpOpen: boolean
  onToggleDump: (open: boolean) => void
  // the focused agent, or null for god's omniscient view
  focus: number | null
}) {
  const {
    model,
    frames,
    round,
    rounds,
    segmentRounds,
    roundIndex,
    axis,
    numAgents,
    targetProfile,
    coord,
    onSelectCoord,
    segmentRoundIndex,
    calls,
    onSelect,
    dumpOpen,
    onToggleDump,
    focus,
  } = props

  const { coords } = targetProfile

  const pov = povOf(focus)
  const drawnAgents = agentsSeenBy(pov, numAgents)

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
                  <span style={{ color: event }}>{coordLabel(cp, j)}</span>
                </button>
              </div>
              <ConvergenceFunnel
                rounds={rounds}
                roundIndex={roundIndex}
                segmentStarts={axis.starts}
                coord={j}
                range={cp.range}
                tint={washTint(cp.hue, cp.range)}
                ticks={axisTicks(cp)}
                stepped={washStepped(cp.hue)}
                noun={cp.noun}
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
        rounds={segmentRounds}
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

      {/* raw engine json, collapsed by default; expand to inspect the trace.
          god-only: the full trace, beyond a focused agent's reach */}
      <Reserve pov={pov} seenBy={godOnly}>
        <details open={dumpOpen} onToggle={(e) => onToggleDump(e.currentTarget.open)}>
          <summary
            style={{ fontSize: `${FONT.tiny}px`, color: inkMuted, cursor: 'pointer' }}
          >
            raw dump
          </summary>
          <RawDump calls={calls} roundIndex={segmentRoundIndex} />
        </details>
      </Reserve>
    </div>
  )
}
