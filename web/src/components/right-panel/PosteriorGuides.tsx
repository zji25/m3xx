import { agentColor } from '../../colors'
import { parseQ, type Round } from '../../trace'
import { FONT } from '../../styles'

// the current round's distinct posteriors, printed up one side (left by
// default) at their height. one agent's value takes its colour; a shared
// value (once they agree) is black
export function PosteriorGuides(props: {
  round: Round
  w: number
  h: number
  pad: number
  side?: 'left' | 'right'
}) {
  const { round, w, h, pad, side = 'left' } = props
  const yFor = (v: number) => h - pad - v * (h - 2 * pad)
  const x = side === 'right' ? w - 2 : 2
  const anchor = side === 'right' ? 'end' : 'start'

  // group by exact value; keep an agent for the colour, flag shared values
  const byValue = new Map<string, { v: number; agent: number; shared: boolean }>()
  round.posteriors.forEach((q, agent) => {
    const v = parseQ(q)
    const hit = byValue.get(q)
    if (hit) hit.shared = true
    else byValue.set(q, { v, agent, shared: false })
  })

  return (
    <>
      {[...byValue].map(([q, g]) => (
        <text
          key={q}
          x={x}
          y={yFor(g.v) + 4}
          fontSize={FONT.small}
          textAnchor={anchor}
          fill={g.shared ? 'black' : agentColor(g.agent, round.posteriors.length)}
        >
          {q}
        </text>
      ))}
    </>
  )
}
