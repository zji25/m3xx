import { Fragment, useMemo } from 'react'

import {
  foreseeAgreement,
  foreseeFindings,
  foreseeInsight,
  insightFormulas,
  type Foresight,
} from '../../model/foresight'
import type { Segment } from '../../model/shift'
import type { CoordProfile } from '../../model/target'
import { formatVector, type Round } from '../../model/trace'
import { evaluate } from '../../model/useEngine'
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
  const insights = useMemo(() => evaluate(segment, insightFormulas(segment)), [segment])
  // the slot has room for two lines, and who finds out about A already tells
  // who knows what
  const second =
    foreseeFindings(segment, round, focus, coord, coords[coord]) ??
    foreseeInsight(segment, round, focus, insights)
  return (
    <div style={{ fontSize: '10px', lineHeight, color: inkMuted }}>
      <ForesightLine foresight={foreseeAgreement(segment, round, focus)} coords={coords} />
      {second && <ForesightLine foresight={second} coords={coords} />}
    </div>
  )
}

function separator(i: number, count: number): string {
  if (i === 0) return ''
  return i === count - 1 ? ' or ' : ', '
}

// one sentence with its formula beside it, or under it where both don't fit
function ForesightLine(props: { foresight: Foresight; coords: CoordProfile[] }) {
  const { text, values, formula, shorthands = [] } = props.foresight
  const spoken = values.map((v, i) => separator(i, values.length) + formatVector(v)).join('')
  return (
    <div
      title={[`${text}${spoken}`, formula, ...shorthands].join('\n')}
      style={{ display: 'flex', flexWrap: 'wrap', columnGap: '12px' }}
    >
      <span style={{ color: ink }}>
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
