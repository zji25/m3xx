import { parseQ, type Round } from '../trace'

// round chips plus the posterior chart. clicking a chip rewinds to that
// round. the chart plots each agent's posterior at the true world by round;
// agents are told apart by stroke dash, not colour (schematic v1). a vertical
// marker shows the current round
export function Timeline(props: {
  rounds: Round[]
  roundIndex: number
  onPick: (i: number) => void
}) {
  const { rounds, roundIndex, onPick } = props
  const numAgents = rounds[0].posteriors.length
  const maxRound = rounds.length - 1

  const w = 320
  const h = 120
  const pad = 24
  const xFor = (i: number) =>
    maxRound === 0 ? pad : pad + (i * (w - 2 * pad)) / maxRound
  const yFor = (v: number) => h - pad - v * (h - 2 * pad)

  // agents are told apart by stroke dash, not colour. cycles if there are
  // more agents than patterns
  const dashes = [undefined, '4 3', '1 2', '6 2 1 2', '2 4']
  const dashFor = (agent: number) => dashes[agent % dashes.length]
  const dashName = (agent: number) =>
    agent === 0 ? 'solid' : `dash ${dashFor(agent)}`

  return (
    <div>
      <div>
        {rounds.map((r) => (
          <button
            key={r.round}
            onClick={() => onPick(r.round)}
            style={{ fontWeight: r.round === roundIndex ? 'bold' : 'normal' }}
          >
            {r.round}
          </button>
        ))}
      </div>

      <svg width={w} height={h} style={{ border: '1px solid' }}>
        {/* axes: posterior 0 at the bottom, 1 at the top */}
        <line x1={pad} y1={yFor(0)} x2={w - pad} y2={yFor(0)} stroke="black" />
        <line x1={pad} y1={yFor(0)} x2={pad} y2={yFor(1)} stroke="black" />
        <text x={2} y={yFor(1) + 4} fontSize={10}>
          1
        </text>
        <text x={2} y={yFor(0) + 4} fontSize={10}>
          0
        </text>

        {Array.from({ length: numAgents }, (_, agent) => (
          <polyline
            key={agent}
            fill="none"
            stroke="black"
            strokeDasharray={dashFor(agent)}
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
      <div style={{ fontSize: '11px' }}>
        posterior by round (
        {Array.from(
          { length: numAgents },
          (_, a) => `${dashName(a)}: agent ${a + 1}`,
        ).join(', ')}
        )
      </div>
    </div>
  )
}
