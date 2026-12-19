import { Link } from 'wouter'

import { buildTargetProfile, targetSummary, type ModelInput } from '../model/model'
import { event, line } from '../lib/colors'
import { povOf } from '../pov'
import { FONT } from '../styles'

// top bar: the app name (also the nav) and the model summary. the summary is
// optional so pages with no model still render
export function TopBar(props: { model?: ModelInput; safety?: boolean; focus?: number | null; page: string }) {
  const { model, safety, focus = null, page } = props

  const target = model ? targetSummary(buildTargetProfile(model, { safety })) : null
  // f is the act, common knowledge, so a focused agent still reads it; ω* it
  // does not know, so it drops under focus
  const knowsTrueWorld = povOf(focus).kind === 'god'

  // the model summary: f's signature with ω* beside it, its coordinate line below
  const summary =
    model && target ? (
      <div style={{ marginLeft: 'auto', textAlign: 'right', lineHeight: 1.3 }}>
        <div>
          {knowsTrueWorld && <span style={{ marginLeft: '2ch' }}>&omega;* = {model.true_world}</span>}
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
