import { useId } from 'react'
import { Area, LinePath } from '@visx/shape'

import { chartGeom, segmentBoundaryY, segmentRule } from '../../../chart'
import { agentColor, ink, inkFaint, line } from '../../../lib/colors'
import type { FRange } from '../../../model/model'
import { parseQ, type Q, type Round } from '../../../model/trace'
import { FONT } from '../../../styles'

const qToFrac = (q: Q): [number, number] => {
  const [n, d] = q.split('/')
  return d === undefined ? [Number(n), 1] : [Number(n), Number(d)]
}

const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b))

const spreadQ = (lo: Q, hi: Q): Q => {
  const [ln, ld] = qToFrac(lo)
  const [hn, hd] = qToFrac(hi)
  const num = hn * ld - ln * hd
  const den = hd * ld
  if (num === 0) return '0'
  const g = gcd(Math.abs(num), den)
  const d = den / g
  const n = num / g
  return d === 1 ? String(n) : `${n}/${d}`
}

// the posteriors qᵢ,ₜ(ω*) by round over one coordinate fⱼ, read for agreement:
// a line per agent, a grey band between the lowest and highest posterior
// that collapses to a line once they agree, and a bracket giving the spread Δ.
// `agents` picks which to draw; the focused agent alone drops the band and
// bracket, keeping only its line, while axes and size hold
export function ConvergenceFunnel(props: {
  rounds: Round[]
  roundIndex: number
  segmentStarts: number[]
  coord: number
  range: FRange
  tint?: (v: number) => string
  agents?: number[]
}) {
  const { rounds, roundIndex, segmentStarts, coord, range, tint } = props
  const tintId = useId()
  const geom = chartGeom(rounds, range)
  const { w, h, pad, maxRound, lo: axisLo, hi: axisHi, numAgents, xFor, yFor } = geom
  const drawn = props.agents ?? Array.from({ length: numAgents }, (_, a) => a)
  // a signed f crosses zero; mark it so negative and positive read apart
  const showZero = axisLo < 0 && axisHi > 0
  const hasSpread = drawn.length > 1

  // the band edges each round, over fⱼ of the drawn agents
  const lowest = (qs: Q[]) => qs.reduce((a, b) => (parseQ(b) < parseQ(a) ? b : a))
  const highest = (qs: Q[]) => qs.reduce((a, b) => (parseQ(b) > parseQ(a) ? b : a))
  const column = (r: Round) => drawn.map((a) => r.posteriors[a][coord])
  const edges = rounds.map((r) => ({ lo: lowest(column(r)), hi: highest(column(r)) }))

  // the current round's edges drive the bracket, their difference the spread Δ
  const { lo, hi } = edges[roundIndex]
  const spread = spreadQ(lo, hi)
  const by = yFor(roundIndex)
  const xLo = xFor(parseQ(lo))
  const xHi = xFor(parseQ(hi))
  const below = by < h / 2

  return (
    <div>
      <svg width={w} height={h} style={{ border: `1px solid ${line}` }}>
        {/* the tint: a wash graded by |f|, its hue by sign */}
        {tint && (
          <>
            <defs>
              <linearGradient id={tintId} x1="0" y1="0" x2="1" y2="0">
                <stop offset="0" stopColor={tint(axisLo)} />
                {showZero && (
                  <stop offset={-axisLo / (axisHi - axisLo)} stopColor={tint(0)} />
                )}
                <stop offset="1" stopColor={tint(axisHi)} />
              </linearGradient>
            </defs>
            <rect
              x={xFor(axisLo)}
              y={yFor(maxRound)}
              width={xFor(axisHi) - xFor(axisLo)}
              height={yFor(0) - yFor(maxRound)}
              fill={`url(#${tintId})`}
            />
          </>
        )}
        {/* axes: round up the left edge, posterior along the bottom */}
        <line x1={pad} y1={yFor(0)} x2={w - pad} y2={yFor(0)} stroke={ink} />
        <line x1={pad} y1={yFor(0)} x2={pad} y2={yFor(maxRound)} stroke={ink} />
        <text x={xFor(axisLo)} y={yFor(0) + 14} fontSize={FONT.tiny} textAnchor="middle" fill={ink}>
          {range.loLabel}
        </text>
        <text x={xFor(axisHi)} y={yFor(0) + 14} fontSize={FONT.tiny} textAnchor="middle" fill={ink}>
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

        {/* the disagreement band, behind the agent lines */}
        {hasSpread && (
          <Area
            data={edges}
            y={(_, i) => yFor(i)}
            x0={(e) => xFor(parseQ(e.lo))}
            x1={(e) => xFor(parseQ(e.hi))}
            fill={ink}
            fillOpacity={0.12}
            stroke="none"
          />
        )}

        {drawn.map((agent) => (
          <LinePath
            key={agent}
            data={rounds}
            x={(r) => xFor(parseQ(r.posteriors[agent][coord]))}
            y={(_, i) => yFor(i)}
            fill="none"
            stroke={agentColor(agent, numAgents)}
            strokeWidth={2.5}
            strokeLinecap="butt"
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

        {/* the spread bracket at the current round, Δ beside it */}
        {hasSpread && (
          <g stroke={ink}>
            <line x1={xLo} y1={by} x2={xHi} y2={by} />
            <line x1={xLo} y1={by - 3} x2={xLo} y2={by + 3} />
            <line x1={xHi} y1={by - 3} x2={xHi} y2={by + 3} />
            <text
              x={(xLo + xHi) / 2}
              y={below ? by + 14 : by - 6}
              textAnchor="middle"
              fontSize={FONT.small}
              stroke="none"
              fill={ink}
            >
              &Delta; = {spread}
            </text>
          </g>
        )}
      </svg>
      <div style={{ fontSize: `${FONT.small}px`, width: w }}>
        {hasSpread ? 'posteriors' : 'posterior'}
        <br />
        {hasSpread ? 'qᵢ,ₜ(ω*)' : 'qₜ(ω*)'}
      </div>
    </div>
  )
}
