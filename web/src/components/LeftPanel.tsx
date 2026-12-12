// the left column: the example picker
export function LeftPanel(props: {
  examples: { name: string }[]
  selected: string
  onSelect: (name: string) => void
}) {
  const { examples, selected, onSelect } = props

  const selectedBg = '#eee'

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '2px',
        padding: '8px 10px',
        borderRight: '1px solid',
        borderBottom: '1px solid',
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
              textAlign: 'left',
              fontWeight: active ? 'bold' : 'normal',
              background: active ? selectedBg : 'transparent',
              border: '1px solid',
              borderColor: active ? 'currentColor' : 'transparent',
              borderRadius: '3px',
              padding: '2px 6px',
              cursor: 'pointer',
            }}
          >
            {active ? '\u25b8 ' : ''}
            {e.name}
          </button>
        )
      })}
    </div>
  )
}
