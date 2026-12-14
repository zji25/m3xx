import type { ReactNode } from 'react'

import { chartGeom, segmentBoundaryY, segmentRule, type ChartGeom } from '../../chart'
import { agentColor, ink, line } from '../../colors'
import { parseQ, type Round } from '../../trace'
import { FONT } from '../../styles'

// the shared frame of the posterior-by-round charts: axes, the 0 → 1 scale,
// segment rules, one polyline per agent (its posterior at ω* by round), and
// the current-round marker. band and overlay carry each chart's extras
export function PosteriorChart(props: {
  rounds: Round[]
  roundIndex: number
  segmentStarts: number[]
  caption: string
  // drawn behind the agent lines (the funnel's disagreement band)
  band?: (geom: ChartGeom) => ReactNode
  // drawn over the current-round marker (the funnel's spread bracket)
  overlay?: (geom: ChartGeom) => ReactNode
}) {
  const { rounds, roundIndex, segmentStarts, caption, band, overlay } = props
  const geom = chartGeom(rounds)
  const { w, h, pad, maxRound, numAgents, xFor, yFor } = geom

  return (
    <div>
      <svg width={w} height={h} style={{ border: `1px solid ${line}` }}>
        {/* axes: round up the left edge, posterior 0 → 1 along the bottom */}
        <line x1={pad} y1={yFor(0)} x2={w - pad} y2={yFor(0)} stroke={ink} />
        <line x1={pad} y1={yFor(0)} x2={pad} y2={yFor(maxRound)} stroke={ink} />
        <text x={xFor(0)} y={yFor(0) + 14} fontSize={FONT.tiny} textAnchor="middle" fill={ink}>
          0
        </text>
        <text x={xFor(1)} y={yFor(0) + 14} fontSize={FONT.tiny} textAnchor="middle" fill={ink}>
          1
        </text>

        {segmentStarts.map((s) => {
          const y = segmentBoundaryY(yFor, s)
          return <line key={s} x1={pad} y1={y} x2={w - pad} y2={y} {...segmentRule} />
        })}

        {band?.(geom)}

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

        {overlay?.(geom)}
      </svg>
      <div style={{ fontSize: `${FONT.small}px`, width: w }}>{caption}</div>
    </div>
  )
}
