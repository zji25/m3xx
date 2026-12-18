import { chartGeom, segmentBoundaryY, segmentRule } from '../../chart'
import { accent, ink } from '../../lib/colors'
import type { Round } from '../../model/trace'
import type { RoundAxis } from '../../runState'
import { KEY, useArrowKeys } from '../../lib/useKeys'
import { FONT } from '../../styles'
import { PairHint } from '../KeyHint'

// the round axis as an interactive rail beside the posterior charts, sharing
// their vertical geometry so a notch lines up with each chart row:
// - one notch per round, round 0 at the bottom and a later round higher
// - a bead on the current round
// - click a notch or press up / down to move
// - a segment column on the left
// rounds are the ticks of the announce-and-revise dynamics
export function RoundControls(props: {
  rounds: Round[]
  roundIndex: number
  axis: RoundAxis
  onSelect: (round: number) => void
}) {
  const { rounds, roundIndex, axis, onSelect } = props
  const { h, maxRound, yFor } = chartGeom(rounds)

  const clamp = (r: number) => Math.max(0, Math.min(maxRound, r))
  useArrowKeys({
    onUp: () => onSelect(clamp(roundIndex + 1)),
    onDown: () => onSelect(clamp(roundIndex - 1)),
  })

  const currentSegment = axis.segmentOf(roundIndex)
  const segmentLabels = Array.from({ length: axis.segmentCount }, (_, seg) => {
    const { first, last } = axis.range(seg)
    return { seg, y: (yFor(first) + yFor(last)) / 2 }
  })

  // the arrow hint sits outside the svg, in the gutter to its left
  const gutter = 12
  const segW = 20
  const labelW = 16
  const xLabel = segW + labelW - 2
  const x = segW + labelW + 11
  const w = x + 6

  return (
    <div style={{ position: 'relative' }}>
      {/* up / down moves along the rail, level with its high end and left of
          the segment and round labels */}
      <PairHint
        dir="v"
        a={KEY.up}
        b={KEY.down}
        style={{ position: 'absolute', top: yFor(maxRound) - 6, left: -4 }}
      />
      {/* transparent border matches the charts' bordered box so the captions
          below line up with theirs */}
      <svg width={w} height={h} style={{ border: '1px solid transparent', marginLeft: gutter }}>
        <line x1={x} y1={yFor(0)} x2={x} y2={yFor(maxRound)} stroke={ink} />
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
            {seg}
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
          marginLeft: gutter,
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

