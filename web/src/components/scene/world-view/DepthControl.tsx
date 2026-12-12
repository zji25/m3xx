import { agentColor } from '../../../colors'
import { type Round } from '../../../trace'
import { useArrowKeys } from '../../../useKeys'
import { FONT } from '../../../styles'
import { leftW } from './layout'
import { depthGloss, type FocusRegress } from './regress'

// depth control: step through the focused agent's nested knowledge. one chip
// per depth 1..maxDepth, filled while within the lens depth k. depth 1 is the
// focused agent's Kᵢ, a single focus hue; the deeper ownerless levels and the
// ∞ chip wear a left-edge band accumulating the hues of the agents linking
// worlds in up to that depth. under each chip a glyph row (Kᵢ square, a dot
// per new linker, the Mₜ ring) and, after the chips, the nested-knowledge
// sentence spell the same regress out. with no agent focused it prompts to
// focus one
export function DepthControl(props: {
  focus: number | null
  depth: number
  setDepth: (d: number) => void
  numAgents: number
  round: Round
  regress: FocusRegress | null
}) {
  const { focus, setDepth, numAgents, round, regress } = props

  // left / right arrows step the lens depth k through the chips.
  // only acts while an agent is focused (regress present)
  const stepDepth = (delta: number) => {
    if (regress === null) return
    const { maxDepth, k } = regress
    const next = Math.max(1, Math.min(maxDepth, k + delta))
    if (next !== k) setDepth(next === maxDepth ? Infinity : next)
  }
  useArrowKeys({ onLeft: () => stepDepth(-1), onRight: () => stepDepth(1) })

  // width of one hue band in the ownerless chips' stripe
  const stripeW = 4.5
  // thin diagonal stripes, one band per hue, confined to the left edge so the
  // cumulative hues read as a thin band rather than flooding the chip
  const stripeOf = (hues: string[]) =>
    `repeating-linear-gradient(135deg, ${hues
      .map((h, i) => `${h} ${i * stripeW}px ${(i + 1) * stripeW}px`)
      .join(', ')})`

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'flex-start',
        gap: '4px',
        minHeight: '24px',
        fontSize: `${FONT.small}px`,
      }}
    >
      <div style={{ width: leftW }} />
      {focus === null || regress === null ? (
        <span style={{ color: '#999' }}>
          focus an agent to step through its knowledge depths
        </span>
      ) : (
        <>
          {(() => {
            const { maxDepth, k, linkersByDepth } = regress
            // each depth's owner, via the regress Rₖ:
            // - depth 1 is R₁ = Kᵢ(ω);
            // - the deeper Rₖ₊₁ = Rₖ ∪ { Kⱼ(ω′) : j, ω′ ∈ Rₖ }, so everyone
            //   owns it
            // null is everyone, no single hue; hue and label both read off it
            const stepAgent = (i: number): number | null => (i === 0 ? focus : null)
            // the agents whose cells link worlds in by depth n: the focus hue
            // (depth 1 roots), then the distinct linkers of every depth ≤ n.
            // the set only grows with depth, mirroring how Rₖ gathers worlds
            // toward Mₜ, so each chip's hues are those of the gutter chain up
            // to its depth
            const stripeHues = (n: number): string[] => {
              const seen = new Set<number>([focus])
              const order = [focus]
              for (let d = 1; d <= n; d++) {
                const linkers = [...(linkersByDepth.get(d) ?? [])].sort((x, y) => x - y)
                for (const a of linkers) {
                  if (seen.has(a)) continue
                  seen.add(a)
                  order.push(a)
                }
              }
              return order.map((a) => agentColor(a, numAgents))
            }
            // chain glyphs echoing AgentView's gutter nodes: a seed square
            // (focus hue) for the depth-1 Kᵢ, a dot per agent newly linking at
            // a deeper level (its hue), an open ring where the regress closes
            // into Mₜ. per-depth-new, unlike the cumulative stripe above
            const seedSquare = (hue: string) => (
              <span aria-hidden style={{ width: 5, height: 5, backgroundColor: hue }} />
            )
            const linkDot = (hue: string, key: number) => (
              <span
                key={key}
                aria-hidden
                style={{
                  width: 5,
                  height: 5,
                  borderRadius: '50%',
                  backgroundColor: hue,
                }}
              />
            )
            const closeRing = (hue: string) => (
              <span
                aria-hidden
                style={{
                  width: 9,
                  height: 9,
                  borderRadius: '50%',
                  border: `1.5px solid ${hue}`,
                  boxSizing: 'border-box',
                }}
              />
            )
            // the Mₜ ring is ownerless, so it takes the secondary-text grey
            // rather than any agent hue
            const meetGrey = '#999'
            return Array.from({ length: maxDepth }, (_, i) => {
              const n = i + 1
              const isInf = n === maxDepth
              // ∞ (deepest level) is active once k reaches maxDepth
              const active = isInf ? k === maxDepth : k === n
              const filled = n <= k
              const agent = isInf ? null : stepAgent(i)
              // a null agent is an ownerless level: a multi-hue left-edge band
              // over a neutral body, else a single-hue edge + faded hue body
              const everyone = agent === null
              // the single owner's hue, or null on an ownerless level (where
              // the edge uses the cumulative stripe and the body a neutral wash)
              const hue = everyone ? null : agentColor(agent, numAgents)
              // the agents that link worlds in at this depth (everyone chips)
              const linkers = [...(linkersByDepth.get(n) ?? [])].sort((a, b) => a - b)
              return (
                <div
                  key={n}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                  }}
                >
                  <button
                    onClick={() => setDepth(isInf ? Infinity : n)}
                    style={{
                      position: 'relative',
                      overflow: 'hidden',
                      fontWeight: active ? 'bold' : 'normal',
                      color: 'black',
                      opacity: filled ? 1 : 0.4,
                      // the left-edge band: cumulative hues for everyone, the
                      // single hue otherwise. same 3px footprint either way
                      backgroundImage: everyone
                        ? stripeOf(stripeHues(n))
                        : `linear-gradient(${hue}, ${hue})`,
                      backgroundSize: '3px 100%',
                      backgroundPosition: 'left center',
                      backgroundRepeat: 'no-repeat',
                      // body tint: a neutral wash for everyone, the hue's for a
                      // single owner; white while beyond the lens depth
                      backgroundColor: !filled
                        ? 'white'
                        : everyone
                          ? `#000000${active ? '14' : '0a'}`
                          : `${hue}${active ? '40' : '1f'}`,
                      border: '1px solid #ddd',
                      borderRadius: '3px',
                      padding: '0 6px 0 9px',
                      cursor: 'pointer',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    <span style={{ position: 'relative' }}>
                      {isInf
                        ? '\u221e common knowledge'
                        : everyone
                          ? 'everyone knows'
                          : `agent ${agent + 1} knows`}
                    </span>
                  </button>
                  {/* glyph row, centered under the chip */}
                  <div
                    aria-hidden
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '3px',
                      marginTop: '2px',
                      minHeight: '9px',
                      opacity: filled ? 1 : 0.4,
                    }}
                  >
                    {isInf
                      ? closeRing(meetGrey)
                      : n === 1
                        ? seedSquare(agentColor(focus, numAgents))
                        : linkers.map((a) => linkDot(agentColor(a, numAgents), a))}
                  </div>
                </div>
              )
            }).flatMap((chip, i) =>
              // "that" connectors
              i === 0
                ? [chip]
                : [
                    <span
                      key={`that-${i}`}
                      aria-hidden
                      style={{
                        fontStyle: 'italic',
                        fontSize: `${FONT.tiny}px`,
                        color: '#bbb',
                        // match button box
                        lineHeight: `${FONT.small * 1.2}px`,
                        border: '1px solid transparent',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      that
                    </span>,
                    chip,
                  ],
            )
          })()}
          {/* the nested knowledge sentence to the lens depth: the chips'
              agent-specific expansion, closing into Mₜ once stepped to ∞ */}
          <span style={{ color: '#999' }}>
            {depthGloss(regress, focus, numAgents, round)}
          </span>
        </>
      )}
    </div>
  )
}
