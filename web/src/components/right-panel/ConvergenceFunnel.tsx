import { chartGeom } from '../../chart'
import { agentColor } from '../../colors'
import { parseQ, type Round } from '../../trace'
import { FONT } from '../../styles'
import { PosteriorGuides } from './PosteriorGuides'

// the same posteriors by round, read for agreement: a grey band between the
// lowest and highest posterior is the disagreement, collapsing to a line once
// they agree. a bracket on the current-round marker gives the spread Δ
export function ConvergenceFunnel(props: { rounds: Round[]; roundIndex: number }) {
  const { rounds, roundIndex } = props
  const { w, h, pad, numAgents, xFor, yFor } = chartGeom(rounds)

  // per round: all posteriors, and the min/max bounding the band
  const valuesByRound = rounds.map((r) => r.posteriors.map(parseQ))
  const minOf = (vs: number[]) => Math.min(...vs)
  const maxOf = (vs: number[]) => Math.max(...vs)

  // band polygon: the max edge left to right, then the min edge back
  const band = [
    ...rounds.map((r, i) => `${xFor(r.round)},${yFor(maxOf(valuesByRound[i]))}`),
    ...rounds
      .map((r, i) => `${xFor(r.round)},${yFor(minOf(valuesByRound[i]))}`)
      .reverse(),
  ].join(' ')

  // spread at the current round; 0 when they agree
  const cur = valuesByRound[roundIndex]
  const spread = maxOf(cur) - minOf(cur)
  const fmt = (v: number) => (Math.round(v * 1000) / 1000).toString()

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

        {/* disagreement band: min..max each round, behind the lines */}
        <polygon points={band} fill="black" fillOpacity={0.12} stroke="none" />

        {/* current-round posteriors, up the left axis */}
        <PosteriorGuides round={rounds[roundIndex]} w={w} h={h} pad={pad} />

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
        {/* bracket from min to max at the current round; Δ beside it, on
            whichever side has room */}
        {(() => {
          const bx = xFor(roundIndex)
          const yTop = yFor(maxOf(cur))
          const yBot = yFor(minOf(cur))
          const onLeft = bx > w / 2
          return (
            <g stroke="black">
              <line x1={bx} y1={yTop} x2={bx} y2={yBot} />
              <line x1={bx - 3} y1={yTop} x2={bx + 3} y2={yTop} />
              <line x1={bx - 3} y1={yBot} x2={bx + 3} y2={yBot} />
              <text
                x={onLeft ? bx - 6 : bx + 6}
                y={(yTop + yBot) / 2 + 3}
                textAnchor={onLeft ? 'end' : 'start'}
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
      <div style={{ fontSize: `${FONT.small}px`, width: w }}>disagreement band by round</div>
    </div>
  )
}
