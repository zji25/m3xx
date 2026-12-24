import { type ReactNode } from 'react'

// the slot for content that is agent `owner`'s own: seen by god (no focus) and
// by that agent. it keeps its footprint either way, so focusing an agent never
// moves the layout. an unseen child stays mounted but goes visually gone and
// inert; an optional overlay shares its cell for agent-only content
export function Reserve(props: {
  focus: number | null
  owner: number
  children: ReactNode
  overlay?: ReactNode
}) {
  const { focus, owner, children, overlay } = props
  const shown = focus === null || focus === owner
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
