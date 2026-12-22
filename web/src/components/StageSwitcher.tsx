import { accent, ink, inkDim, inkFaint } from '../lib/colors'
import { STAGES, type Stage } from '../runState'
import { topBarPad } from './TopBar'

// the stages of one run as top-bar tabs, in dependency order
export function StageSwitcher(props: {
  stage: Stage
  canShift: boolean
  onSelect: (stage: Stage) => void
}) {
  const { stage, canShift, onSelect } = props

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
        const disabled = s === 'shift' && !canShift
        return (
          <button
            key={s}
            type="button"
            disabled={disabled}
            aria-current={active ? 'step' : undefined}
            title={disabled ? 'the ground can shift once the run is stable' : undefined}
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
    </nav>
  )
}
