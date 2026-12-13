import { chartGeom } from '../../chart'
import { agentColor, ink, line } from '../../colors'
import { parseQ, type Q, type Round } from '../../trace'
import { FONT } from '../../styles'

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

// the same posteriors by round, read for agreement: a grey band between the
// lowest and highest posterior is the disagreement, collapsing to a line once
// they agree. a bracket on the current-round marker gives the spread Δ
export function ConvergenceFunnel(props: {
  rounds: Round[]
  roundIndex: number
  segmentStarts: number[]
}) {
  const { rounds, roundIndex, segmentStarts } = props
  const { w, h, pad, maxRound, numAgents, xFor, yFor } = chartGeom(rounds)

  // the band edges each round
  const lowest = (qs: Q[]) => qs.reduce((a, b) => (parseQ(b) < parseQ(a) ? b : a))
  const highest = (qs: Q[]) => qs.reduce((a, b) => (parseQ(b) > parseQ(a) ? b : a))
  const edges = rounds.map((r) => ({ lo: lowest(r.posteriors), hi: highest(r.posteriors) }))

  // band polygon: the high edge bottom to top, then the low edge back down
  const band = [
    ...edges.map((e, i) => `${xFor(parseQ(e.hi))},${yFor(i)}`),
    ...edges.map((e, i) => `${xFor(parseQ(e.lo))},${yFor(i)}`).reverse(),
  ].join(' ')

  // the current round's edges drive the bracket, and their difference the
  // spread Δ = max − min, exact like the posteriors: "0" when they agree
  const { lo, hi } = edges[roundIndex]
  const spread = spreadQ(lo, hi)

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

        {/* disagreement band: min..max each round, behind the lines */}
        <polygon points={band} fill={ink} fillOpacity={0.12} stroke="none" />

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
        {/* bracket from min to max at the current round; Δ beside it, on
            whichever side has room */}
        {(() => {
          const by = yFor(roundIndex)
          const xLo = xFor(parseQ(lo))
          const xHi = xFor(parseQ(hi))
          const below = by < h / 2
          return (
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
          )
        })()}
      </svg>
        <div style={{ fontSize: `${FONT.small}px`, width: w }}>disagreement band</div>
    </div>
  )
}
