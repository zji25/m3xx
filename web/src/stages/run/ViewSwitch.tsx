import { ink, inkDim, line, surface } from '../../theme/colors'
import { FONT, selectedControl } from '../../theme/styles'
import { VIEWS, type View } from '../../runState'
import { SteadyLabel } from '../../ui/SteadyLabel'

// picks how the round's worlds are drawn
export function ViewSwitch(props: { view: View; onSelect: (view: View) => void }) {
  const { view, onSelect } = props
  return (
    <div role="group" aria-label="view of the worlds" style={{ display: 'flex', gap: 6 }}>
      {VIEWS.map((v) => {
        const selected = v === view
        return (
          <button
            key={v}
            type="button"
            aria-pressed={selected}
            onClick={() => onSelect(v)}
            style={{
              background: surface,
              color: selected ? ink : inkDim,
              border: `1px solid ${line}`,
              padding: '2px 8px',
              fontFamily: 'inherit',
              fontSize: `${FONT.tiny}px`,
              cursor: 'pointer',
              ...(selected ? selectedControl('center') : null),
            }}
          >
            <SteadyLabel>{v}</SteadyLabel>
          </button>
        )
      })}
    </div>
  )
}
