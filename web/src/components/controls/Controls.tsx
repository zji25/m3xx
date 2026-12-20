import { event, ink, inkMuted } from '../../lib/colors'
import { type ModelInput } from '../../model/model'
import { axisTicks, coordLabel, type TargetProfile } from '../../model/target'
import type { Carry } from '../../model/shift'
import type { Round } from '../../model/trace'
import type { RoundAxis } from '../../runState'
import type { EngineCall } from '../../model/useEngine'
import { FONT, placeholderStyle } from '../../styles'
import { washStepped, washTint } from '../../tint'
import { agentsSeenBy, godOnly, povOf } from '../../pov'
import { Reserve } from '../Reserve'
import { ConvergenceFunnel } from './convergence/ConvergenceFunnel'
import { JointView } from './convergence/JointView'
import { GraphView } from '../scene/GraphView'
import { ChainView } from './ChainView'
import { RoundControls } from './convergence/RoundControls'
import { RawDump } from './RawDump'
import { ShiftPanel, type ShiftKind } from './ShiftPanel'
import { chartWidth } from '../../chart'
import { useKeyDown } from '../../lib/useKeys'

// room for the round rail beside three convergence funnels, so a k = 3 vector
// reads without scrolling the column sideways: the rail column is ~67px (its
// margin, svg and border); each funnel is a chart plus its border and the 12px
// row gap; the column pads 12px on each side
const railWidth = 67
const gap = 12
export const controlsPad = 12
export const controlsWidth = railWidth + 3 * (chartWidth + 2 + gap) + 2 * controlsPad

// the panel and drop chart share this, filling the column's inner width
const shiftConsoleWidth = controlsWidth - 2 * controlsPad - 2 * (6 + 1)

// coordinate label row
const coordLabelHeight = 18

// the ground-shift editor's state and handlers
export interface ShiftConsole {
  kind: ShiftKind | null
  onSelectKind: (kind: ShiftKind | null) => void
  reprice: string[]
  onChangeReprice: (index: number, value: string) => void
  onResetReprice: () => void
  onApply: () => void
  error: string | null
}

// the right column: the round rail beside one posterior-by-round chart per
// coordinate fⱼ (the vector's joint view below reads all k together), the
// ground-shift console at a terminal state, the mode switch, and the raw
// engine dump. focusing an agent narrows the charts to its own line and hides
// the god-only blocks, each keeping its space so nothing reflows
export function Controls(props: {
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
  canShift: boolean
  // each world's nearest counterpart labels, for the drop chart's links
  neighbors: string[][] | null
  onDropWorld: (label: string, carry: Carry) => string | null
  addLabel: string
  onAddWorld: (mass: string, target: string[], join: (string | null)[]) => string | null
  shiftConsole: ShiftConsole
  // the focused agent, or null for god's omniscient view
  focus: number | null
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
    canShift,
    neighbors,
    onDropWorld,
    addLabel,
    onAddWorld,
    shiftConsole,
    focus,
  } = props

  const { coords } = targetProfile
  const isVector = coords.length > 1

  const pov = povOf(focus)
  const drawnAgents = agentsSeenBy(pov, model.partitions.length)

  // Enter applies the active reprice / add edit; their input fields have their
  // own Enter handler, so this is the fallback when focus sits outside one
  useKeyDown((e) => {
    if (e.key !== 'Enter' || !canShift || shiftConsole.kind === null) return false
    shiftConsole.onApply()
    return true
  })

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
      <div style={{ display: 'flex', gap: '12px', overflowX: 'auto' }}>
        <div style={{ flexShrink: 0 }}>
          <div style={{ height: coordLabelHeight }} />
          <RoundControls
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
        {isVector && (
          <div style={{ display: 'flex', flexDirection: 'column', flexShrink: 0 }}>
            <div style={{ height: coordLabelHeight }} />
            <JointView
              rounds={rounds}
              roundIndex={roundIndex}
              coords={coords}
              agents={drawnAgents}
            />
          </div>
        )}
      </div>

      {/* the ground-shift console: authored only at a segment's terminal stable
          round, but rendered always — dimmed and inert otherwise — so stepping
          rounds never reflows the column. god-only: moving the shared ground is
          not a focused agent's to do */}
      <Reserve pov={pov} seenBy={godOnly}>
        <div
          aria-disabled={!canShift}
          style={{
            pointerEvents: canShift ? 'auto' : 'none',
            opacity: canShift ? 1 : 0.4,
          }}
        >
          <ShiftPanel
            model={model}
            width={shiftConsoleWidth}
            neighbors={neighbors ?? model.worlds.map(() => [])}
            onDrop={onDropWorld}
            targetProfile={targetProfile}
            addLabel={addLabel}
            onAdd={onAddWorld}
            available={canShift}
            {...shiftConsole}
          />
        </div>
      </Reserve>

      {/* the worlds and the links between them as a Kripke frame; god-only,
          since a focused agent does not know the meet */}
      <Reserve pov={pov} seenBy={godOnly}>
        <GraphView
          model={model}
          round={segmentRounds[segmentRoundIndex]}
          targetProfile={targetProfile}
          coord={coord}
          width={shiftConsoleWidth}
        />
      </Reserve>

      {/* the same links as a one-row connectivity chain, ω*'s component its
          cluster */}
      <Reserve pov={pov} seenBy={godOnly}>
        <ChainView model={model} rounds={segmentRounds} roundIndex={segmentRoundIndex} />
      </Reserve>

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
