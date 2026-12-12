import { chartGeom } from '../../chart'
import { accent, ink } from '../../colors'
import type { Round } from '../../trace'
import { KEY, useArrowKeys } from '../../useKeys'
import { FONT } from '../../styles'
import { PairHint } from '../KeyHint'

// the round axis as an interactive rail beside the posterior charts, sharing
// their vertical geometry so a notch lines up with each chart row:
// - one notch per round, round 0 at the bottom and a later round higher
// - a bead on the current round
// - click a notch or press up / down to move
// rounds are the ticks of the announce-and-revise dynamics
export function RoundControls(props: {
  rounds: Round[]
  roundIndex: number
  onSelect: (round: number) => void
}) {
  const { rounds, roundIndex, onSelect } = props
  const { h, maxRound, yFor } = chartGeom(rounds)

  const clamp = (r: number) => Math.max(0, Math.min(maxRound, r))
  useArrowKeys({
    onUp: () => onSelect(clamp(roundIndex + 1)),
    onDown: () => onSelect(clamp(roundIndex - 1)),
  })

  const labelW = 16
  const x = labelW + 11
  const w = x + 6

  return (
    <div style={{ position: 'relative' }}>
      {/* up / down moves along the rail, level with its high end and left of
          the round labels */}
      <PairHint
        dir="v"
        a={KEY.up}
        b={KEY.down}
        style={{ position: 'absolute', top: yFor(maxRound) - 6, left: -4 }}
      />
      {/* transparent border matches the charts' bordered box so the caption
          below lines up with theirs */}
      <svg width={w} height={h} style={{ border: '1px solid transparent' }}>
        <line x1={x} y1={yFor(0)} x2={x} y2={yFor(maxRound)} stroke={ink} />
        {rounds.map((r) => {
          const y = yFor(r.round)
          const current = r.round === roundIndex
          return (
            <g
              key={r.round}
              onClick={() => onSelect(r.round)}
              style={{ cursor: 'pointer' }}
            >
              {/* full-row click area so the whole round is clickable, not
                  just the small mark */}
              <rect x={0} y={y - 6} width={w} height={12} fill="transparent" />
              <text
                x={labelW - 2}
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
      <div style={{ fontSize: `${FONT.small}px`, whiteSpace: 'nowrap' }}>round</div>
    </div>
  )
}
