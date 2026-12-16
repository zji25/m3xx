import { ink } from '../../colors'
import type { FRange } from '../../model'
import { parseQ, type Q, type Round } from '../../trace'
import { FONT } from '../../styles'
import { PosteriorChart } from './PosteriorChart'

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
  range: FRange
  tint?: (v: number) => string
}) {
  const { rounds, roundIndex, segmentStarts, range, tint } = props

  // the band edges each round
  const lowest = (qs: Q[]) => qs.reduce((a, b) => (parseQ(b) < parseQ(a) ? b : a))
  const highest = (qs: Q[]) => qs.reduce((a, b) => (parseQ(b) > parseQ(a) ? b : a))
  const edges = rounds.map((r) => ({ lo: lowest(r.posteriors), hi: highest(r.posteriors) }))

  // the current round's edges drive the bracket, and their difference the
  // spread Δ = max − min, exact like the posteriors: "0" when they agree
  const { lo, hi } = edges[roundIndex]
  const spread = spreadQ(lo, hi)

  return (
    <PosteriorChart
      rounds={rounds}
      roundIndex={roundIndex}
      segmentStarts={segmentStarts}
      range={range}
      tint={tint}
      caption="disagreement band"
      band={({ xFor, yFor }) => {
        // band polygon: the high edge bottom to top, then the low edge back down
        const points = [
          ...edges.map((e, i) => `${xFor(parseQ(e.hi))},${yFor(i)}`),
          ...edges.map((e, i) => `${xFor(parseQ(e.lo))},${yFor(i)}`).reverse(),
        ].join(' ')
        return <polygon points={points} fill={ink} fillOpacity={0.12} stroke="none" />
      }}
      overlay={({ xFor, yFor, h }) => {
        // bracket from min to max at the current round; Δ beside it, on
        // whichever side has room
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
      }}
    />
  )
}
