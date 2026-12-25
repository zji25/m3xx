import { rowGeom, segmentBoundaryY, segmentRule } from './chart'
import { accent, ink } from '../../../theme/colors'
import type { Round } from '../../../model/trace'
import type { RoundAxis } from '../../../runState'
import { FONT } from '../../../theme/styles'

// the round axis as an interactive rail beside the posterior charts or the
// tree, sharing their vertical geometry so a notch lines up with each row:
// - one notch per round
// - a bead on the current round
// - click a notch to move
// - a segment column on the left
// rounds are the ticks of the announce-and-revise dynamics
export function RoundRail(props: {
  rounds: Round[]
  roundIndex: number
  axis: RoundAxis
  // the segment the rail starts at
  firstSegment: number
  // the rows drawn beside the rail, more than the rounds where another world's
  // run is longer
  rowCount: number
  onSelect: (round: number) => void
}) {
  const { rounds, roundIndex, axis, firstSegment, rowCount, onSelect } = props
  const { h, yFor } = rowGeom(rowCount)

  const currentSegment = axis.segmentOf(roundIndex)
  const segmentLabels = Array.from({ length: axis.segmentCount }, (_, seg) => {
    const { first, last } = axis.range(seg)
    return { seg, y: (yFor(first) + yFor(last)) / 2 }
  })

  const segW = 20
  const labelW = 16
  const xLabel = segW + labelW - 2
  const x = segW + labelW + 11
  const w = x + 6

  return (
    <div>
      {/* transparent border matches the charts' box so captions line up */}
      <svg width={w} height={h} style={{ border: '1px solid transparent' }}>
        <line x1={x} y1={yFor(0)} x2={x} y2={yFor(rounds.length - 1)} stroke={ink} />
        {axis.starts.map((s) => {
          const y = segmentBoundaryY(yFor, s)
          return (
            <line
              key={s}
              x1={2}
              y1={y}
              x2={w - 2}
              y2={y}
              {...segmentRule}
            />
          )
        })}
        {segmentLabels.map(({ seg, y }) => (
          <text
            key={`seg-${seg}`}
            x={segW / 2}
            y={y}
            textAnchor="middle"
            dominantBaseline="central"
            fontSize={FONT.tiny}
            fontWeight={seg === currentSegment ? 'bold' : 'normal'}
            fill={ink}
          >
            {firstSegment + seg}
          </text>
        ))}
        {rounds.map((r, i) => {
          const y = yFor(i)
          const current = i === roundIndex
          return (
            <g
              key={i}
              onClick={() => onSelect(i)}
              style={{ cursor: 'pointer' }}
            >
              {/* full-row click area so the whole round is clickable, not
                  just the small mark */}
              <rect x={0} y={y - 6} width={w} height={12} fill="transparent" />
              <text
                x={xLabel}
                y={y}
                textAnchor="end"
                dominantBaseline="central"
                fontSize={FONT.tiny}
                fontWeight={current ? 'bold' : 'normal'}
                fill={ink}
              >
                {r.round}
              </text>
              <line x1={x - 4} y1={y} x2={x + 4} y2={y} stroke={ink} />
              {/* the current round chevron */}
              {current && (
                <polygon
                  points={`${x - 10},${y - 5} ${x - 10},${y + 5} ${x - 2},${y}`}
                  fill={accent}
                />
              )}
            </g>
          )
        })}
      </svg>
      <div
        style={{
          display: 'flex',
          fontSize: `${FONT.small}px`,
          whiteSpace: 'nowrap',
        }}
      >
        <div style={{ width: segW, textAlign: 'center' }}>seg</div>
        <div>round</div>
      </div>
    </div>
  )
}

