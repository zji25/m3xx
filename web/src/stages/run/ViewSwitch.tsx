import type { RunView } from '../../runState'
import { accent, ink, inkDim, inkFaint } from '../../theme/colors'
import { FONT } from '../../theme/styles'
import { SteadyLabel } from '../../ui/SteadyLabel'

const LABEL: Record<RunView, string> = { run: 'this run', worlds: 'every world' }

const lockedReason =
  'there is no tree here: at some point the speaker would speak in some worlds and stay silent in others. silence rules nothing out, so the runs do not split into branches'

// this run alone, or the run every world would give. the second is locked where
// the runs form no tree
export function ViewSwitch(props: {
  view: RunView
  hasTree: boolean
  onSelect: (view: RunView) => void
}) {
  const { view, hasTree, onSelect } = props

  const button = (v: RunView) => {
    const active = v === view
    const locked = v === 'worlds' && !hasTree
    return (
      <button
        key={v}
        type="button"
        disabled={locked}
        aria-pressed={active}
        title={locked ? lockedReason : undefined}
        onClick={() => onSelect(v)}
        style={{
          font: 'inherit',
          fontWeight: active ? 'bold' : 'normal',
          color: active ? ink : locked ? inkFaint : inkDim,
          background: 'transparent',
          border: 'none',
          boxShadow: active ? `inset 0 -1px ${accent}` : 'none',
          padding: '0 0 2px',
          cursor: locked ? 'default' : 'pointer',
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
