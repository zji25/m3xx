import { event, ink, inkMuted } from '../../lib/colors'
import { type ModelInput, type TargetProfile } from '../../model/model'
import { sub, type Round } from '../../model/trace'
import type { RoundAxis } from '../../runState'
import type { EngineCall } from '../../model/useEngine'
import { FONT, placeholderStyle } from '../../styles'
import { valueTint } from '../../tint'
import { ConvergenceFunnel } from './ConvergenceFunnel'
import { JointView } from './JointView'
import { ChainView } from './ChainView'
import { RoundControls } from './RoundControls'
import { RawDump } from './RawDump'

// the right column: the round rail beside one posterior-by-round chart per
// coordinate fⱼ (the vector's joint view below reads all k together), the mode
// switch, and the raw engine dump. the home for the interactive controls
export function RightPanel(props: {
  rounds: Round[]
  roundIndex: number
  axis: RoundAxis
  model: ModelInput
  targetProfile: TargetProfile
  coord: number
  onSelectCoord: (c: number) => void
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
    coord,
    onSelectCoord,
    segmentRounds,
    segmentRoundIndex,
    calls,
    onSelect,
    dumpOpen,
    onToggleDump,
  } = props

  const { coords } = targetProfile
  const isVector = coords.length > 1

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '12px',
      }}
    >
      {/* the round rail then one chart per coordinate, sharing the round axis */}
      <div style={{ display: 'flex', gap: '12px' }}>
        <RoundControls
          rounds={rounds}
          roundIndex={roundIndex}
          axis={axis}
          onSelect={onSelect}
        />
        {coords.map((cp, j) => {
          const selected = j === coord
          return (
            <div key={j} style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
              {/* names each coordinate and selects it, driving the scene */}
              {isVector && (
                <button
                  type="button"
                  onClick={() => onSelectCoord(j)}
                  style={{
                    background: 'transparent',
                    border: 'none',
                    padding: 0,
                    cursor: 'pointer',
                    fontFamily: 'inherit',
                    fontSize: `${FONT.tiny}px`,
                    fontWeight: selected ? 'bold' : 'normal',
                    color: selected ? ink : inkMuted,
                    textAlign: 'left',
                  }}
                >
                  <span style={{ color: event }}>f{sub(j + 1)}</span>
                </button>
              )}
              <ConvergenceFunnel
                rounds={rounds}
                roundIndex={roundIndex}
                segmentStarts={axis.starts}
                coord={j}
                range={cp.range}
                tint={valueTint(cp.range)}
              />
            </div>
          )
        })}
      </div>

      {/* all k coordinates read together, converging to one agreed point */}
      {isVector && <JointView rounds={rounds} roundIndex={roundIndex} coords={coords} />}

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
