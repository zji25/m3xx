import { type ReactNode } from 'react'

import type { Pov, SeenBy } from '../pov'

// keeps a component's footprint whether or not the pov sees it, so focusing an
// agent never moves the layout. an unseen child stays mounted but goes visually
// gone and inert; an optional overlay shares its cell for agent-only content
export function Reserve(props: {
  pov: Pov
  seenBy: SeenBy
  children: ReactNode
  overlay?: ReactNode
}) {
  const { pov, seenBy, children, overlay } = props
  const shown = seenBy(pov)
  return (
    <div style={{ display: 'grid' }}>
      <div
        style={{ gridArea: '1 / 1', visibility: shown ? undefined : 'hidden' }}
        inert={!shown}
        aria-hidden={!shown}
      >
        {children}
      </div>
      {overlay !== undefined && !shown && <div style={{ gridArea: '1 / 1' }}>{overlay}</div>}
    </div>
  )
}
