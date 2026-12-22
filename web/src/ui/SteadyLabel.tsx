import type { ReactNode } from 'react'

// a control's label at its bold width whether or not it is bold, so selecting
// the control moves nothing beside it
export function SteadyLabel(props: { children: ReactNode }) {
  return (
    <span style={{ display: 'inline-grid', justifyItems: 'center' }}>
      <span style={{ gridArea: '1 / 1' }}>{props.children}</span>
      <span aria-hidden style={{ gridArea: '1 / 1', visibility: 'hidden', fontWeight: 'bold' }}>
        {props.children}
      </span>
    </span>
  )
}
