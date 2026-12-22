import type { ReactNode } from 'react'
import { Link } from 'wouter'

import type { ModelInput } from '../model/model'
import { buildTargetProfile, targetSummary, type CoordDecl } from '../model/target'
import { event, line } from '../theme/colors'
import { povOf } from '../lens/pov'
import { FONT } from '../theme/styles'

export const topBarPad = 4

// the app name (also the nav), the page's own controls and, on a page with a
// model, its summary
export function TopBar(props: {
  model?: ModelInput
  coords?: CoordDecl[]
  focus?: number | null
  page: 'run' | 'about'
  children?: ReactNode
}) {
  const { model, coords, focus = null, page, children } = props

  const target = model && coords ? targetSummary(buildTargetProfile(model, coords)) : null
  // f is the act, common knowledge, so a focused agent still reads it; ω* it
  // does not know, so it drops under focus
  const knowsTrueWorld = povOf(focus).kind === 'god'

  // f's signature with ω* beside it
  const summary =
    model && target ? (
      <div
        style={{
          marginLeft: 'auto',
          flexShrink: 0,
          textAlign: 'right',
          lineHeight: 1.3,
          whiteSpace: 'nowrap',
        }}
      >
        <div>
          {knowsTrueWorld && <span style={{ marginLeft: '2ch' }}>&omega;* = {model.true_world}</span>}
          <span style={{ color: event }}> f {target.signature}</span>
        </div>
      </div>
    ) : null

  const href = page === 'about' ? '/' : '/about'

  return (
    <div
      style={{
        borderBottom: `1px solid ${line}`,
        padding: `${topBarPad}px 4px`,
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

      {children}

      {summary}
    </div>
  )
}
