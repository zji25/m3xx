import { asSet, type ModelInput } from '../model'

// top bar: the app name and the model summary
export function TopBar(props: { model: ModelInput }) {
  const { model } = props

  const summary = `A = ${asSet(model.event)} \u00b7 \u03c9* = ${model.true_world}`

  return (
    <div style={{ borderBottom: '1px solid', padding: '4px' }}>
      <b>m3xx</b>
      <span style={{ marginLeft: '12px' }}>{summary}</span>
    </div>
  )
}
