import { accent, ink, inkDim, inkFaint } from '../theme/colors'
import { KEY, useArrowKeys } from '../lib/useKeys'
import { describeShiftPoint, type Segment } from '../model/shift'
import { STAGES, type Stage } from '../runState'
import { PairHint } from '../ui/KeyHint'
import { topBarPad } from './TopBar'

// the stages of one run as top-bar tabs, in dependency order
export function StageSwitcher(props: {
  stage: Stage
  canShift: boolean
  segments: Segment[]
  onSelect: (stage: Stage) => void
}) {
  const { stage, canShift, segments, onSelect } = props

  const locked = (s: Stage) => s === 'shift' && !canShift

  // left / right walks the stages, stopping at a locked one
  const step = (delta: number) => {
    const next = STAGES[STAGES.indexOf(stage) + delta]
    if (next && !locked(next)) onSelect(next)
  }
  useArrowKeys({ onLeft: () => step(-1), onRight: () => step(1) })

  return (
    <nav
      aria-label="stage"
      style={{
        display: 'flex',
        alignSelf: 'stretch',
        // the underline lands on the bar's bottom border
        margin: `${-topBarPad}px 0 ${-topBarPad - 1}px`,
        flexShrink: 0,
      }}
    >
      {STAGES.map((s) => {
        const active = s === stage
        const disabled = locked(s)
        return (
          <button
            key={s}
            type="button"
            disabled={disabled}
            aria-current={active ? 'step' : undefined}
            title={
              disabled
                ? `the ground can shift once the run is stable, at ${describeShiftPoint(segments)}`
                : undefined
            }
            onClick={() => {
              if (!active) onSelect(s)
            }}
            style={{
              font: 'inherit',
              fontWeight: active ? 'bold' : 'normal',
              color: active ? ink : disabled ? inkFaint : inkDim,
              background: 'transparent',
              border: 'none',
              boxShadow: active ? `inset 0 -2px ${accent}` : 'none',
              padding: '0 10px',
              cursor: disabled ? 'default' : 'pointer',
            }}
          >
            {s}
          </button>
        )
      })}
      <PairHint dir="h" a={KEY.left} b={KEY.right} style={{ paddingLeft: 6 }} />
    </nav>
  )
}
