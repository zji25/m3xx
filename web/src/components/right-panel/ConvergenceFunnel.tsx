import { chartGeom } from '../../chart'
import { agentColor } from '../../colors'
import { parseQ, type Round } from '../../trace'
import { FONT } from '../../styles'

// the same posteriors by round, read for agreement: a grey band between the
// lowest and highest posterior is the disagreement, collapsing to a line once
// they agree. a bracket on the current-round marker gives the spread Δ
export function ConvergenceFunnel(props: { rounds: Round[]; roundIndex: number }) {
  const { rounds, roundIndex } = props
  const { w, h, pad, maxRound, numAgents, xFor, yFor } = chartGeom(rounds)

  // per round: all posteriors, and the min/max bounding the band
  const valuesByRound = rounds.map((r) => r.posteriors.map(parseQ))
  const minOf = (vs: number[]) => Math.min(...vs)
  const maxOf = (vs: number[]) => Math.max(...vs)

  // band polygon: the max edge bottom to top, then the min edge back down
  const band = [
    ...rounds.map((r, i) => `${xFor(maxOf(valuesByRound[i]))},${yFor(r.round)}`),
    ...rounds
      .map((r, i) => `${xFor(minOf(valuesByRound[i]))},${yFor(r.round)}`)
      .reverse(),
  ].join(' ')

  // spread at the current round; 0 when they agree
  const cur = valuesByRound[roundIndex]
  const spread = maxOf(cur) - minOf(cur)
  const fmt = (v: number) => (Math.round(v * 1000) / 1000).toString()

  return (
    <div>
      <svg width={w} height={h} style={{ border: '1px solid' }}>
        {/* axes: round up the left edge, posterior 0 → 1 along the bottom */}
        <line x1={pad} y1={yFor(0)} x2={w - pad} y2={yFor(0)} stroke="black" />
        <line x1={pad} y1={yFor(0)} x2={pad} y2={yFor(maxRound)} stroke="black" />
        <text x={xFor(0)} y={yFor(0) + 14} fontSize={FONT.small} textAnchor="middle">
          0
        </text>
        <text x={xFor(1)} y={yFor(0) + 14} fontSize={FONT.small} textAnchor="middle">
          1
        </text>

        {/* disagreement band: min..max each round, behind the lines */}
        <polygon points={band} fill="black" fillOpacity={0.12} stroke="none" />

        {Array.from({ length: numAgents }, (_, agent) => (
          <polyline
            key={agent}
            fill="none"
            stroke={agentColor(agent, numAgents)}
            strokeWidth={2.5}
            points={rounds
              .map((r) => `${xFor(parseQ(r.posteriors[agent]))},${yFor(r.round)}`)
              .join(' ')}
          />
        ))}

        <line
          x1={pad}
          y1={yFor(roundIndex)}
          x2={w - pad}
          y2={yFor(roundIndex)}
          stroke="black"
          strokeDasharray="1 2"
        />
        {/* bracket from min to max at the current round; Δ beside it, on
            whichever side has room */}
        {(() => {
          const by = yFor(roundIndex)
          const xLo = xFor(minOf(cur))
          const xHi = xFor(maxOf(cur))
          const below = by < h / 2
          return (
            <g stroke="black">
              <line x1={xLo} y1={by} x2={xHi} y2={by} />
              <line x1={xLo} y1={by - 3} x2={xLo} y2={by + 3} />
              <line x1={xHi} y1={by - 3} x2={xHi} y2={by + 3} />
              <text
                x={(xLo + xHi) / 2}
                y={below ? by + 14 : by - 6}
                textAnchor="middle"
                fontSize={FONT.small}
                stroke="none"
                fill="black"
              >
                &Delta; {fmt(spread)}
              </text>
            </g>
          )
        })()}
      </svg>
        <div style={{ fontSize: `${FONT.small}px`, width: w }}>disagreement band</div>
    </div>
  )
}
