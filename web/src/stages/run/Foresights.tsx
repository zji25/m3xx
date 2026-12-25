import { Fragment } from 'react'

import { foreseeAgreement, foreseeFindings, type Foresight } from '../../model/foresight'
import type { Segment } from '../../model/shift'
import type { CoordProfile } from '../../model/target'
import { formatVector, type Round } from '../../model/trace'
import { ink, inkMuted } from '../../theme/colors'
import { FONT } from '../../theme/styles'
import { Posterior } from '../../ui/Posterior'

const lineHeight = `${FONT.small * 1.4}px`

// what the focused agent makes of the ends it considers possible, under the tree
export function Foresights(props: {
  segment: Segment
  round: Round
  coords: CoordProfile[]
  coord: number
  focus: number
}) {
  const { segment, round, coords, coord, focus } = props
  const findings = foreseeFindings(segment, round, focus, coord, coords[coord])
  return (
    <div style={{ fontSize: '10px', lineHeight, color: inkMuted }}>
      <ForesightLine foresight={foreseeAgreement(segment, round, focus)} coords={coords} />
      {findings && <ForesightLine foresight={findings} coords={coords} />}
    </div>
  )
}

function separator(i: number, count: number): string {
  if (i === 0) return ''
  return i === count - 1 ? ' or ' : ', '
}

// one sentence with its formula beside it. it never wraps, so the slot keeps
// its height: a formula that doesn't fit is left out, a sentence is cut
function ForesightLine(props: { foresight: Foresight; coords: CoordProfile[] }) {
  const { text, values, formula } = props.foresight
  const spoken = values.map((v, i) => separator(i, values.length) + formatVector(v)).join('')
  return (
    <div
      title={`${text}${spoken}\n${formula}`}
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        columnGap: '12px',
        height: lineHeight,
        overflow: 'hidden',
        whiteSpace: 'nowrap',
      }}
    >
      <span
        style={{ maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis', color: ink }}
      >
        {text}
        {values.map((value, i) => (
          <Fragment key={i}>
            {separator(i, values.length)}
            <Posterior value={value} coords={props.coords} tight />
          </Fragment>
        ))}
      </span>
      <span>{formula}</span>
    </div>
  )
}
