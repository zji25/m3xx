import { asSet, type ModelInput } from '../model'

// top bar: the app name (also the nav) and the model summary. the summary is
// optional so pages with no model still render
export function TopBar(props: { model?: ModelInput; page: string }) {
  const { model, page } = props

  const summary = model
    ? `A = ${asSet(model.event)} \u00b7 \u03c9* = ${model.true_world}`
    : null

  const href = page === 'about' ? '#/' : '#/about'

  return (
    <div
      style={{
        borderBottom: '1px solid',
        padding: '4px',
        display: 'flex',
        alignItems: 'center',
        gap: '12px',
      }}
    >
      <a href={href} style={{ color: 'inherit', textDecoration: 'none' }}>
        <b>m3xx</b>
      </a>

      {summary && <span style={{ marginLeft: 'auto' }}>{summary}</span>}
    </div>
  )
}
