import { buildTargetProfile, targetSummary, type ModelInput } from '../model'
import { event, line } from '../colors'
import { FONT } from '../styles'

// top bar: the app name (also the nav) and the model summary. the summary is
// optional so pages with no model still render
export function TopBar(props: { model?: ModelInput; page: string }) {
  const { model, page } = props

  const summary = model ? (
    <>
      <span style={{ color: event }}>f {targetSummary(buildTargetProfile(model))}</span>
      <span style={{ marginLeft: '2ch' }}>&omega;* = {model.true_world}</span>
    </>
  ) : null

  const href = page === 'about' ? '#/' : '#/about'

  return (
    <div
      style={{
        borderBottom: `1px solid ${line}`,
        padding: '4px',
        fontSize: `${FONT.label}px`,
        display: 'flex',
        alignItems: 'center',
        gap: '12px',
        flexShrink: 0,
      }}
    >
      <a href={href} style={{ color: 'inherit', textDecoration: 'none' }}>
        <b>m3xx</b>
      </a>

      {summary && <span style={{ marginLeft: 'auto' }}>{summary}</span>}
    </div>
  )
}
