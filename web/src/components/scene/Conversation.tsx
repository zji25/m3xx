import { asSet, cellOf, type ModelInput } from '../../model'
import type { Round } from '../../trace'
import { FONT } from '../../styles'

// the conversation log. rounds after the current one are hidden, so rewinding
// hides them again.
//   - a system line for round 0: what each agent privately sees (its cell of
//     the true world) and its starting posterior
//   - one message per announcement: the speaker's column places it left to
//     right by agent index, "my estimate is v", plus a reasoning line naming
//     the worlds it rules out
//   - a closing system line once the run is stable and the shown rounds
//     reach the end. a single agent has no one to agree with, so it just
//     reads "stable at v"
//
// the richer reasoning line ("in {7,8,9} i would have said 0")
// needs a per-world recomputation; for v1 the removed set stands in for it
export function Conversation(props: {
  model: ModelInput
  rounds: Round[]
  currentIndex: number
  agreed: boolean
}) {
  const { model, rounds, currentIndex, agreed } = props
  const shown = rounds.slice(0, currentIndex + 1)
  const round0 = rounds[0]
  const numAgents = model.partitions.length
  const atEnd = currentIndex === rounds.length - 1
  const last = shown[shown.length - 1]

  const sees = (agent: number) =>
    `agent ${agent + 1} sees ${asSet(cellOf(model, agent, model.true_world))}, posterior ${round0.posteriors[agent]}`

  // spread speakers left to right by index: agent 0 left, last agent right,
  // the rest in between
  const sideOf = (agent: number): 'left' | 'center' | 'right' => {
    if (numAgents <= 1) return 'left'
    const t = agent / (numAgents - 1)
    return t < 0.5 ? 'left' : t > 0.5 ? 'right' : 'center'
  }

  return (
    <div style={{ border: '1px solid', padding: '4px', fontSize: `${FONT.body}px` }}>
      <div style={{ fontStyle: 'italic' }}>
        round 0:{' '}
        {model.partitions.map((_, a) => (a === 0 ? '' : '; ') + sees(a)).join('')}
      </div>

      {shown.map((r) => {
        if (!r.announcement) return null
        const a = r.announcement
        const side = sideOf(a.agent)
        return (
          <div key={r.round} style={{ textAlign: side, marginTop: '4px' }}>
            <div>
              agent {a.agent + 1}: my estimate is {a.value}
            </div>
            <div style={{ fontSize: `${FONT.small}px` }}>
              {a.removed.length > 0
                ? `rules out ${asSet(a.removed)}`
                : 'rules out nothing'}
            </div>
          </div>
        )
      })}

      {atEnd && last?.stable && (
        <div style={{ fontStyle: 'italic', marginTop: '4px' }}>
          {numAgents === 1
            ? `stable at ${last.posteriors[0]}`
            : agreed
            ? `agents agree on ${last.posteriors[0]}`
            : 'stable, but the agents disagree'}
        </div>
      )}
    </div>
  )
}
