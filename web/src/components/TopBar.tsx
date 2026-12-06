import { asSet, type ModelInput } from '../model'

// top bar: the app name, the example picker and the model summary
export function TopBar(props: {
  examples: { name: string }[]
  selected: string
  onSelect: (name: string) => void
  model: ModelInput
}) {
  const { examples, selected, onSelect, model } = props

  const summary = `A = ${asSet(model.event)} \u00b7 \u03c9* = ${model.true_world}`

  return (
    <div style={{ borderBottom: '1px solid', padding: '4px' }}>
      <b>m3xx</b>
      <select
        value={selected}
        onChange={(e) => onSelect(e.target.value)}
        style={{ marginLeft: '12px' }}
      >
        {examples.map((e) => (
          <option key={e.name} value={e.name}>
            {e.name}
          </option>
        ))}
      </select>
      <span style={{ marginLeft: '12px' }}>{summary}</span>
    </div>
  )
}
