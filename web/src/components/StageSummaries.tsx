import { inkDim, inkMuted } from '../lib/colors'
import { describeOutcome, describeShiftPoint, type Segment } from '../model/shift'
import { STAGES, type Stage } from '../runState'
import { FONT } from '../styles'

function setupLine({ model, frames }: Segment): string {
  const classes = frames.map((frame, a) => `agent ${a + 1} ${frame.class}`).join(', ')
  return `${model.worlds.length} worlds · ${classes}`
}

function runLine(segments: Segment[], seg: number, round: number): string {
  const segment = segments[seg]
  const last = segment.rounds.length - 1
  const parts = [`round ${round} of ${last}`]
  if (segments.length > 1) parts.unshift(`segment ${seg}`)
  if (round === last && segment.rounds[last].stable) parts.push(describeOutcome(segment))
  return parts.join(' · ')
}

function shiftLine(segments: Segment[], canShift: boolean): string {
  const made = segments.length - 1
  const count = made === 0 ? 'no shifts yet' : made === 1 ? '1 shift' : `${made} shifts`
  return canShift ? count : `${count} · opens at ${describeShiftPoint(segments)}`
}

// the stages out of view, one line each: where the run stands in the layers
// the open stage does not show. a line too long is cut, never wrapped, so
// changing the round moves nothing below
export function StageSummaries(props: {
  stage: Stage
  canShift: boolean
  segments: Segment[]
  seg: number
  round: number
  onSelect: (stage: Stage) => void
}) {
  const { stage, canShift, segments, seg, round, onSelect } = props
  const lines: Record<Stage, string> = {
    setup: setupLine(segments[seg]),
    run: runLine(segments, seg, round),
    shift: shiftLine(segments, canShift),
  }

  return (
    <div style={{ marginBottom: '12px' }}>
      {STAGES.filter((s) => s !== stage).map((s) => {
        const disabled = s === 'shift' && !canShift
        return (
          <button
            key={s}
            type="button"
            disabled={disabled}
            title={lines[s]}
            onClick={() => onSelect(s)}
            style={{
              display: 'flex',
              maxWidth: '100%',
              whiteSpace: 'nowrap',
              gap: '1ch',
              background: 'transparent',
              border: 'none',
              padding: '1px 0',
              fontFamily: 'inherit',
              fontSize: `${FONT.small}px`,
              textAlign: 'left',
              color: inkMuted,
              cursor: disabled ? 'default' : 'pointer',
            }}
          >
            <span style={{ width: '6ch', flexShrink: 0, color: disabled ? inkMuted : inkDim }}>
              {s}
            </span>
            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{lines[s]}</span>
          </button>
        )
      })}
    </div>
  )
}
