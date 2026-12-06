import { chartGeom } from '../../chart'
import { agentColor } from '../../colors'
import { parseQ, type Round } from '../../trace'
import { FONT } from '../../styles'
import { PosteriorGuides } from './PosteriorGuides'

// each agent's posterior at the true world by round, one colour per agent
// (shared with the stage). a vertical marker shows the current round
export function Timeline(props: { rounds: Round[]; roundIndex: number }) {
  const { rounds, roundIndex } = props
  const { w, h, pad, numAgents, xFor, yFor } = chartGeom(rounds)

  return (
    <div>
      <svg width={w} height={h} style={{ border: '1px solid' }}>
        {/* axes: posterior 0 at the bottom, 1 at the top */}
        <line x1={pad} y1={yFor(0)} x2={w - pad} y2={yFor(0)} stroke="black" />
        <line x1={pad} y1={yFor(0)} x2={pad} y2={yFor(1)} stroke="black" />
        <text x={2} y={yFor(1) + 4} fontSize={FONT.small}>
          1
        </text>
        <text x={2} y={yFor(0) + 4} fontSize={FONT.small}>
          0
        </text>

        {/* current-round posteriors, up the right axis */}
        <PosteriorGuides
          round={rounds[roundIndex]}
          w={w}
          h={h}
          pad={pad}
          side="right"
        />

        {Array.from({ length: numAgents }, (_, agent) => (
          <polyline
            key={agent}
            fill="none"
            stroke={agentColor(agent, numAgents)}
            strokeWidth={2.5}
            points={rounds
              .map((r) => `${xFor(r.round)},${yFor(parseQ(r.posteriors[agent]))}`)
              .join(' ')}
          />
        ))}

        <line
          x1={xFor(roundIndex)}
          y1={yFor(1)}
          x2={xFor(roundIndex)}
          y2={yFor(0)}
          stroke="black"
          strokeDasharray="1 2"
        />
      </svg>
      <div
        style={{
          fontSize: `${FONT.small}px`,
          width: w,
          display: 'flex',
          flexWrap: 'wrap',
          gap: '2px 10px',
        }}
      >
        <span>posterior by round</span>
      </div>
    </div>
  )
}
