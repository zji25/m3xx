import { Link } from 'wouter'

import { buildTargetProfile, targetSummary, type ModelInput } from '../model/model'
import { event, line } from '../lib/colors'
import { FONT } from '../styles'

// top bar: the app name (also the nav) and the model summary. the summary is
// optional so pages with no model still render
export function TopBar(props: { model?: ModelInput; safety?: boolean; page: string }) {
  const { model, safety, page } = props

  const target = model ? targetSummary(buildTargetProfile(model, { safety })) : null

  // the model summary: f's signature with ω* beside it, its coordinate line below
  const summary =
    model && target ? (
      <div style={{ marginLeft: 'auto', textAlign: 'right', lineHeight: 1.3 }}>
        <div>
          <span style={{ marginLeft: '2ch' }}>&omega;* = {model.true_world}</span>
          <span style={{ color: event }}> f {target.signature}</span>
        </div>
        {target.coords && <div style={{ color: event }}>{target.coords}</div>}
      </div>
    ) : null

  const href = page === 'about' ? '/' : '/about'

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
      <Link href={href} style={{ color: 'inherit', textDecoration: 'none' }}>
        <b>m3xx</b>
      </Link>

      {summary}
    </div>
  )
}
