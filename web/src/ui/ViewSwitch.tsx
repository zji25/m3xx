import { sub, type FrameInfo } from '../model/trace'
import type { View } from '../runState'
import { ink, inkDim, line, surface } from '../theme/colors'
import { FONT, selectedControl } from '../theme/styles'
import { SteadyLabel } from './SteadyLabel'

// picks how the round's worlds are drawn. an agent's own view is named by its
// partition Pᵢ, or by its relation Rᵢ off S5
export function ViewSwitch(props: {
  view: View
  frames: FrameInfo[]
  // whether the stage has a grid to offer
  grid?: boolean
  onSelect: (view: View) => void
}) {
  const { view, frames, grid, onSelect } = props
  const options: { value: View; label: string }[] = [
    ...(grid ? [{ value: 'grid' as const, label: 'grid' }] : []),
    { value: 'graph', label: 'all links' },
    ...frames.map((frame, agent) => ({
      value: agent,
      label: `${frame.class === 'S5' ? 'P' : 'R'}${sub(agent + 1)}`,
    })),
  ]
  return (
    <div role="group" aria-label="view of the worlds" style={{ display: 'flex', gap: 6 }}>
      {options.map(({ value, label }) => {
        const selected = value === view
        return (
          <button
            key={value}
            type="button"
            aria-pressed={selected}
            onClick={() => onSelect(value)}
            style={{
              background: surface,
              color: selected ? ink : inkDim,
              border: `1px solid ${line}`,
              padding: '2px 8px',
              fontFamily: 'inherit',
              fontSize: `${FONT.tiny}px`,
              whiteSpace: 'nowrap',
              cursor: 'pointer',
              ...(selected ? selectedControl('center') : null),
            }}
          >
            <SteadyLabel>{label}</SteadyLabel>
          </button>
        )
      })}
    </div>
  )
}
