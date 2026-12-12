import { chartGeom } from '../../chart'
import { agentColor } from '../../colors'
import { parseQ, type Round } from '../../trace'
import { FONT } from '../../styles'

// each agent's posterior at the true world by round, one colour per agent
// (shared with the stage), with the round up the vertical axis so a later
// round sits higher.
// a horizontal marker shows the current round
export function Timeline(props: { rounds: Round[]; roundIndex: number }) {
  const { rounds, roundIndex } = props
  const { w, h, pad, maxRound, numAgents, xFor, yFor } = chartGeom(rounds)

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
      </svg>
      <div style={{ fontSize: `${FONT.small}px`, width: w }}>posterior</div>
    </div>
  )
}
