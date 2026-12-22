import { accent, surface } from '../theme/colors'
import { sub } from '../model/trace'
import { SteadyLabel } from './SteadyLabel'

// names a coordinate fⱼ of a vector target and selects it as the one the views
// tint by
export function CoordButton(props: {
  coord: number
  selected: boolean
  onSelect: (c: number) => void
}) {
  const { coord, selected, onSelect } = props
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={() => onSelect(coord)}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '1px 3px',
        lineHeight: 1,
        cursor: 'pointer',
        fontFamily: 'inherit',
        fontSize: 'inherit',
        fontWeight: selected ? 'bold' : 'normal',
        border: `1px solid ${accent}`,
        borderRadius: 4,
        background: selected ? accent : 'transparent',
        color: selected ? surface : accent,
        opacity: selected ? 1 : 0.7,
      }}
    >
      <SteadyLabel>f{sub(coord + 1)}</SteadyLabel>
    </button>
  )
}
