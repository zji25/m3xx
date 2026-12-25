import type { RunView } from '../../runState'
import { accent, ink, inkDim } from '../../theme/colors'
import { FONT } from '../../theme/styles'
import { SteadyLabel } from '../../ui/SteadyLabel'

const LABEL: Record<RunView, string> = { run: 'this run', worlds: 'every world' }

// this run alone, or the run every world would give
export function ViewSwitch(props: { view: RunView; onSelect: (view: RunView) => void }) {
  const { view, onSelect } = props

  const button = (v: RunView) => {
    const active = v === view
    return (
      <button
        key={v}
        type="button"
        aria-pressed={active}
        onClick={() => onSelect(v)}
        style={{
          font: 'inherit',
          fontWeight: active ? 'bold' : 'normal',
          color: active ? ink : inkDim,
          background: 'transparent',
          border: 'none',
          boxShadow: active ? `inset 0 -1px ${accent}` : 'none',
          padding: '0 0 2px',
          cursor: 'pointer',
        }}
      >
        <SteadyLabel>{LABEL[v]}</SteadyLabel>
      </button>
    )
  }

  return (
    <div
      role="group"
      aria-label="runs shown"
      style={{
        display: 'flex',
        alignItems: 'flex-start',
        gap: '14px',
        height: 26,
        fontSize: `${FONT.small}px`,
        whiteSpace: 'nowrap',
      }}
    >
      {button('run')}
      {button('worlds')}
    </div>
  )
}
