import { chartGeom } from '../../chart'
import { agentColor, ink, line } from '../../colors'
import { parseQ, type Round } from '../../trace'
import { FONT } from '../../styles'

// each agent's posterior at the true world by round, one colour per agent
// (shared with the stage), with the round up the vertical axis so a later
// round sits higher.
// a horizontal marker shows the current round
export function Timeline(props: {
  rounds: Round[]
  roundIndex: number
  segmentStarts: number[]
}) {
  const { rounds, roundIndex, segmentStarts } = props
  const { w, h, pad, maxRound, numAgents, xFor, yFor } = chartGeom(rounds)

  return (
    <div>
      <svg width={w} height={h} style={{ border: `1px solid ${line}` }}>
        {/* axes: round up the left edge, posterior 0 → 1 along the bottom */}
        <line x1={pad} y1={yFor(0)} x2={w - pad} y2={yFor(0)} stroke={ink} />
        <line x1={pad} y1={yFor(0)} x2={pad} y2={yFor(maxRound)} stroke={ink} />
        <text x={xFor(0)} y={yFor(0) + 14} fontSize={FONT.small} textAnchor="middle" fill={ink}>
          0
        </text>
        <text x={xFor(1)} y={yFor(0) + 14} fontSize={FONT.small} textAnchor="middle" fill={ink}>
          1
        </text>

        {segmentStarts.map((s) => {
          const y = (yFor(s - 1) + yFor(s)) / 2
          return (
            <line
              key={s}
              x1={pad}
              y1={y}
              x2={w - pad}
              y2={y}
              stroke={line}
              strokeDasharray="3 2"
            />
          )
        })}

        {Array.from({ length: numAgents }, (_, agent) => (
          <polyline
            key={agent}
            fill="none"
            stroke={agentColor(agent, numAgents)}
            strokeWidth={2.5}
            points={rounds
              .map((r, i) => `${xFor(parseQ(r.posteriors[agent]))},${yFor(i)}`)
              .join(' ')}
          />
        ))}

        <line
          x1={pad}
          y1={yFor(roundIndex)}
          x2={w - pad}
          y2={yFor(roundIndex)}
          stroke={ink}
          strokeDasharray="1 2"
        />
      </svg>
      <div style={{ fontSize: `${FONT.small}px`, width: w }}>posterior</div>
    </div>
  )
}
