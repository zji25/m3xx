import { useId, type ReactNode } from 'react'

import { chartGeom, segmentBoundaryY, segmentRule, type ChartGeom } from '../../chart'
import { agentColor, ink, inkFaint, line } from '../../colors'
import type { FRange } from '../../model'
import { parseQ, type Round } from '../../trace'
import { FONT } from '../../styles'

// the shared frame of the posterior-by-round charts: axes, the scale over f's
// range, segment rules, one polyline per agent (its posterior at ω* by round),
// and the current-round marker. band and overlay carry each chart's extras
export function PosteriorChart(props: {
  rounds: Round[]
  roundIndex: number
  segmentStarts: number[]
  caption: string
  // f's span and its endpoint labels, labelling the posterior axis
  range: FRange
  // a safety eval's value → colour tint; washes the plot so a line's position
  // reads as a safety level
  tint?: (v: number) => string
  // drawn behind the agent lines (the funnel's disagreement band)
  band?: (geom: ChartGeom) => ReactNode
  // drawn over the current-round marker (the funnel's spread bracket)
  overlay?: (geom: ChartGeom) => ReactNode
}) {
  const { rounds, roundIndex, segmentStarts, caption, range, tint, band, overlay } = props
  const geom = chartGeom(rounds, range)
  const { w, h, pad, maxRound, lo, hi, numAgents, xFor, yFor } = geom
  // a signed f crosses zero; mark it so negative and positive read apart
  const showZero = lo < 0 && hi > 0
  const tintId = useId()

  return (
    <div>
      <svg width={w} height={h} style={{ border: `1px solid ${line}` }}>
        {/* the safety tint: a blue wash graded along f's range, the same map as
            the f(ω) column */}
        {tint && (
          <>
            <defs>
              <linearGradient id={tintId} x1="0" y1="0" x2="1" y2="0">
                <stop offset="0" stopColor={tint(lo)} />
                <stop offset="1" stopColor={tint(hi)} />
              </linearGradient>
            </defs>
            <rect
              x={xFor(lo)}
              y={yFor(maxRound)}
              width={xFor(hi) - xFor(lo)}
              height={yFor(0) - yFor(maxRound)}
              fill={`url(#${tintId})`}
            />
          </>
        )}
        {/* axes: round up the left edge, posterior over f's range along the
            bottom, ticked at the range ends */}
        <line x1={pad} y1={yFor(0)} x2={w - pad} y2={yFor(0)} stroke={ink} />
        <line x1={pad} y1={yFor(0)} x2={pad} y2={yFor(maxRound)} stroke={ink} />
        <text x={xFor(lo)} y={yFor(0) + 14} fontSize={FONT.tiny} textAnchor="middle" fill={ink}>
          {range.loLabel}
        </text>
        <text x={xFor(hi)} y={yFor(0) + 14} fontSize={FONT.tiny} textAnchor="middle" fill={ink}>
          {range.hiLabel}
        </text>
        {showZero && (
          <>
            <line
              x1={xFor(0)}
              y1={yFor(0)}
              x2={xFor(0)}
              y2={yFor(maxRound)}
              stroke={inkFaint}
              strokeDasharray="1 3"
            />
            <text x={xFor(0)} y={yFor(0) + 14} fontSize={FONT.tiny} textAnchor="middle" fill={inkFaint}>
              0
            </text>
          </>
        )}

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
