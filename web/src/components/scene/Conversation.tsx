import { asSet, cellOf, type ModelInput } from '../../model'
import { event, line } from '../../colors'
import type { Q, Round } from '../../trace'
import { FONT } from '../../styles'

// the conversation log: the announce-and-revise dynamics read as a transcript
// that grows upward — the newest block sits on top, round 0 at the bottom
//   - a closing line once stable: the shared value as p(A ∩ Sₜ)/p(Sₜ), and that
//     it is common knowledge. a lone agent has no one to agree with
//   - one block per announcement: the speaker's qsₜ, why it rules worlds out,
//     how Sₜ narrows, and each listener revising its estimate in response
//   - round 0: the event A, the shared prior, S₀ = Ω, and each agent's private
//     cell with its starting estimate qᵢ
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

  const cellIndexOf = (agent: number, label: string) =>
    model.partitions[agent].findIndex((cell) => cell.includes(label))

  // why an announcement rules its worlds out: in each removed world the
  // speaker's estimate differs from what it announced, grouped by that estimate
  const ruleOutReason = (r: Round, prev: Round | undefined): string => {
    const a = r.announcement!
    if (a.removed.length === 0) return 'nothing new — same estimate across Sₜ'
    if (!prev) return `rules out ${asSet(a.removed)}`
    const byValue = new Map<Q, string[]>()
    a.removed.forEach((w) => {
      const q = prev.cell_posteriors[a.agent][cellIndexOf(a.agent, w)] ?? '?'
      byValue.set(q, [...(byValue.get(q) ?? []), w])
    })
    const parts = [...byValue].map(([q, ws]) => `${asSet(ws)} (estimate ${q} there)`)
    return `rules out ${parts.join('; ')}`
  }

  // the listeners who revise after an announcement: each non-speaker whose
  // estimate at ω* moves once Sₜ narrows
  const revisions = (r: Round, prev: Round | undefined) => {
    const speaker = r.announcement!.agent
    if (!prev) return []
    return model.partitions
      .map((_, j) => j)
      .filter((j) => j !== speaker && prev.posteriors[j] !== r.posteriors[j])
      .map((j) => ({ agent: j, from: prev.posteriors[j], to: r.posteriors[j] }))
  }

  // give each speaker its own column, left to right by index
  const columnStyle = (agent: number) =>
    numAgents <= 1
      ? ({ textAlign: 'left' } as const)
      : ({
          width: `${100 / numAgents}%`,
          marginLeft: `${(100 * agent) / numAgents}%`,
          textAlign: 'center',
        } as const)

  const tiny = { fontSize: `${FONT.tiny}px` } as const

  return (
    <div style={{ border: `1px solid ${line}`, padding: '4px', fontSize: `${FONT.small}px` }}>
      {atEnd && last?.stable && (
        <div style={{ fontStyle: 'italic' }}>
          <div>
            {numAgents === 1
              ? `stable at ${last.posteriors[0]}`
              : agreed
              ? `agents agree on ${last.posteriors[0]}`
              : 'stable, but the agents disagree'}
          </div>
          {(numAgents === 1 || agreed) && (
            <div style={tiny}>
              {last.posteriors[0]} = p(<span style={{ color: event }}>A</span> ∩ Sₜ) / p(Sₜ) on Sₜ ={' '}
              {asSet(last.public_set)}
            </div>
          )}
          {numAgents > 1 && agreed && (
            <div style={tiny}>
              everyone knows {last.posteriors[0]}, and knows the others know it — common knowledge
            </div>
          )}
        </div>
      )}

      {[...shown].reverse().map((r) => {
        if (!r.announcement) return null
        const a = r.announcement
        const prev = rounds[r.round - 1]
        return (
          <div key={r.round} style={{ ...columnStyle(a.agent), marginTop: '6px' }}>
            <div>
              agent {a.agent + 1} announces {a.value}
            </div>
            <div style={tiny}>{ruleOutReason(r, prev)}</div>
            {a.removed.length > 0 && <div style={tiny}>Sₜ narrows to {asSet(r.public_set)}</div>}
            {revisions(r, prev).map((rv) => (
              <div key={rv.agent} style={tiny}>
                agent {rv.agent + 1} revises {rv.from} → {rv.to}
              </div>
            ))}
          </div>
        )
      })}

      <div style={{ fontStyle: 'italic', marginTop: '6px' }}>
        <div>round 0</div>
        <div style={tiny}>
          event <span style={{ color: event }}>A</span> = {asSet(model.event)}, shared prior p over{' '}
          {round0.public_set.length === model.worlds.length ? 'S₀ = Ω =' : 'S₀ ='}{' '}
          {asSet(round0.public_set)}
        </div>
        {model.partitions.map((_, a) => (
          <div key={a} style={tiny}>
            agent {a + 1} sees {asSet(cellOf(model, a, model.true_world))} → estimate{' '}
            {round0.posteriors[a]}
          </div>
        ))}
      </div>
    </div>
  )
}
