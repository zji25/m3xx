import { accent, line } from '../lib/colors'
import { KEY, useCommandArrowKeys } from '../lib/useKeys'
import { FONT, selectedControl } from '../styles'
import { KeyHint, PairHint } from './KeyHint'

// the left column: the example picker
export function ExamplePicker(props: {
  examples: { name: string }[]
  selected: string
  onSelect: (name: string) => void
}) {
  const { examples, selected, onSelect } = props

  // command + up / down walks the list
  const selectedIndex = examples.findIndex((e) => e.name === selected)
  const step = (delta: number) => {
    const next = examples[selectedIndex + delta]
    if (next) onSelect(next.name)
  }
  useCommandArrowKeys({ onDown: () => step(1), onUp: () => step(-1) })

  const panelW = 86
  const padX = 4
  const textW = panelW - padX * 2 - 6 * 2 - 1 * 2
  const labelChars = Math.max(...examples.map((e) => e.name.length)) + 2
  const fontSize = Math.min(FONT.small, textW / (labelChars * 0.6))

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'flex-start',
        gap: '2px',
        padding: `8px ${padX}px`,
        width: panelW,
        flexShrink: 0,
        borderRight: `1px solid ${line}`,
        borderBottom: `1px solid ${line}`,
      }}
    >
      {examples.map((e) => {
        const active = e.name === selected
        return (
          <button
            key={e.name}
            onClick={() => onSelect(e.name)}
            style={{
              font: 'inherit',
              fontSize,
              whiteSpace: 'nowrap',
              textAlign: 'left',
              background: active ? `${accent}1f` : 'transparent',
              border: '1px solid',
              borderColor: 'transparent',
              borderRadius: '3px',
              padding: '2px 6px',
              cursor: 'pointer',
              ...(active ? selectedControl('left') : null),
            }}
          >
            {e.name}
          </button>
        )
      })}
      {/* command + up / down walks the list */}
      <KeyHint
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 1,
          marginTop: 4,
          paddingLeft: 6,
        }}
      >
        <span style={{ fontSize: 14 }}>{KEY.command}</span>
        <PairHint dir="v" a={KEY.up} b={KEY.down} style={{ fontSize: 8, position: 'relative', top: -1 }} />
      </KeyHint>
    </div>
  )
}
