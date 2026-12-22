import { Fragment } from 'react'

import type { CoordProfile } from '../model/target'
import type { Q } from '../model/trace'
import { inkMuted } from '../theme/colors'
import { valueInk } from '../theme/tint'

// a whole posterior vector, each coordinate inked as f's values are, or —
// where the agent has no posterior. a selected coordinate mutes the others
export function Posterior(props: {
  value: Q[] | null
  coords: CoordProfile[]
  selected?: number
  // no space between coordinates
  tight?: boolean
}) {
  const { value, coords, selected, tight } = props
  if (value === null || value.length === 0) return <>—</>

  const entry = (q: Q, c: number) => {
    const muted = selected !== undefined && c !== selected
    return <span style={{ color: muted ? inkMuted : valueInk(coords[c])(q) }}>{q}</span>
  }
  if (value.length === 1) return entry(value[0], 0)
  return (
    <>
      <span style={{ color: inkMuted }}>⟨</span>
      {value.map((q, c) => (
        <Fragment key={c}>
          {c > 0 && <span style={{ color: inkMuted }}>{tight ? ',' : ', '}</span>}
          {entry(q, c)}
        </Fragment>
      ))}
      <span style={{ color: inkMuted }}>⟩</span>
    </>
  )
}
