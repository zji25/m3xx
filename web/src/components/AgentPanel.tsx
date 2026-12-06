import { asSet, cellOf, type ModelInput } from '../model'
import type { Round } from '../trace'

// one agent's panel. shows, for the current round:
//   - its posterior at the true world (the big number)
//   - the worlds it still considers possible: its own cell containing the
//     true world, with worlds ruled out by announcements struck through
//   - a schematic line for what it thinks the other agent might know: the
//     other agent's cell of the true world, restricted to S. this is a v1
//     simplification; the true "i know that you know" reasoning is richer and
//     is left for later
export function AgentPanel(props: {
  model: ModelInput
  round: Round
  agent: number
}) {
  const { model, round, agent } = props
  const other = agent === 0 ? 1 : 0
  const inS = new Set(round.public_set)

  const ownCell = cellOf(model, agent, model.true_world)
  const otherCell = cellOf(model, other, model.true_world).filter((w) =>
    inS.has(w),
  )

  return (
    <div style={{ border: '1px solid', padding: '4px', minWidth: '140px' }}>
      <div>agent {agent + 1}</div>
      <div style={{ fontSize: '24px' }}>{round.posteriors[agent]}</div>
      <div>at &omega;* = {model.true_world}</div>
      <div style={{ marginTop: '4px' }}>considers possible:</div>
      <div>
        {ownCell.map((w, i) => (
          <span key={w}>
            {i > 0 && ', '}
            <span
              style={
                inS.has(w) ? undefined : { textDecoration: 'line-through' }
              }
            >
              {w}
            </span>
          </span>
        ))}
      </div>
      <div style={{ marginTop: '4px' }}>
        thinks agent {other + 1} is in {asSet(otherCell)}
      </div>
    </div>
  )
}
