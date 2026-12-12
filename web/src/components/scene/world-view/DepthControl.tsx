import { accent, agentColor, ink, inkDim, inkFaint, inkMuted, surface } from '../../../colors'
import { type Round } from '../../../trace'
import { KEY, useArrowKeys } from '../../../useKeys'
import { FONT } from '../../../styles'
import { PairHint } from '../../KeyHint'
import { leftW } from './layout'
import { depthClauses, type FocusRegress } from './regress'

// depth control: step through the focused agent's nested knowledge. one chip
// per depth 1..maxDepth, filled while within the lens depth k. depth 1 is the
// focused agent's Kᵢ, a single focus hue; the deeper ownerless levels and the
// ∞ chip wear a left-edge band accumulating the hues of the agents linking
// worlds in up to that depth. the chips, a glyph row (Kᵢ square, a dot per new
// linker, the Mₜ ring) and the nested-knowledge sentence share one column grid,
// so each sentence fragment sits directly under the chip it expands and its
// "that" connectors under the chip-level "that"s. with no agent focused it
// prompts to focus one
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

  // the grey italic connectors between chips, shared by the chip-level "that"s
  // and the sentence's own "that"s below them
  const connectorStyle = {
    fontStyle: 'italic',
    fontSize: `${FONT.tiny}px`,
    color: inkFaint,
    whiteSpace: 'nowrap',
  } as const

  // reserve the three stacked rows (chip, glyph, caption) so stepping the lens
  // depth or toggling focus never reshapes this strip and shifts the footer
  const railH = 50

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'flex-start',
        height: railH,
        fontSize: `${FONT.small}px`,
      }}
    >
      <div style={{ width: leftW }} />
      {focus === null || regress === null ? (
        <span style={{ color: inkMuted, fontSize: `${FONT.tiny}px` }}>
          focus an agent to step through its reasoning
        </span>
      ) : (
        (() => {
          const { maxDepth, k, linkersByDepth } = regress
          // each depth's owner, via the regress Rₖ:
          // - depth 1 is R₁ = Kᵢ(ω);
          // - the deeper Rₖ₊₁ = Rₖ ∪ { Kⱼ(ω′) : j, ω′ ∈ Rₖ }, so everyone owns it
          // null is everyone, no single hue; hue and label both read off it
          const stepAgent = (i: number): number | null => (i === 0 ? focus : null)
          // the agents whose cells link worlds in by depth n: the focus hue
          // (depth 1 roots), then the distinct linkers of every depth ≤ n. the
          // set only grows with depth, mirroring how Rₖ gathers worlds toward
          // Mₜ, so each chip's hues are those of the gutter chain up to its depth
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
          // chain glyphs echoing AgentView's gutter nodes: a seed square (focus
          // hue) for the depth-1 Kᵢ, a dot per agent newly linking at a deeper
          // level (its hue), an open ring where the regress closes into Mₜ.
          // per-depth-new, unlike the cumulative stripe above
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
          // the Mₜ ring is ownerless, so it takes the secondary-text grey rather
          // than any agent hue
          const meetGrey = inkMuted
          // the nested-knowledge sentence, one fragment per depth so each lands
          // under its chip. k-independent: stepping only re-lights, never reflows
          const fragments = depthClauses(regress, focus, numAgents, round)

          // the grid cells in column-major order: one chip column per depth,
          // with a thin connector column between neighbours. each column stacks
          // three rows: the chip (or chip-level "that"), the glyph row, the
          // sentence fragment (or its "that" connector)
          const cells = Array.from({ length: maxDepth }, (_, i) => {
            const n = i + 1
            const frag = fragments[n - 1]
            const isInf = n === maxDepth
            // ∞ (deepest level) is active once k reaches maxDepth
            const active = isInf ? k === maxDepth : k === n
            const filled = n <= k
            const agent = isInf ? null : stepAgent(n - 1)
            // a null agent is an ownerless level: a multi-hue left-edge band
            // over a neutral body, else a single-hue edge + faded hue body
            const everyone = agent === null
            // the single owner's hue, or null on an ownerless level (where the
            // edge uses the cumulative stripe and the body a neutral wash)
            const hue = everyone ? null : agentColor(agent, numAgents)
            // the agents that link worlds in at this depth (everyone chips)
            const linkers = [...(linkersByDepth.get(n) ?? [])].sort((a, b) => a - b)

            const chipColumn = [
              <button
                key={`chip-${n}`}
                onClick={() => setDepth(isInf ? Infinity : n)}
                style={{
                  position: 'relative',
                  overflow: 'hidden',
                  fontWeight: active ? 'bold' : 'normal',
                  color: ink,
                  opacity: filled ? 1 : 0.4,
                  // the left-edge band: cumulative hues for everyone, the single
                  // hue otherwise. same 3px footprint either way
                  backgroundImage: everyone
                    ? stripeOf(stripeHues(n))
                    : `linear-gradient(${hue}, ${hue})`,
                  backgroundSize: '3px 100%',
                  backgroundPosition: 'left center',
                  backgroundRepeat: 'no-repeat',
                  // body tint: a neutral wash for everyone, the hue's for a
                  // single owner; the surface colour while beyond the lens depth
                  backgroundColor: !filled
                    ? surface
                    : everyone
                      ? `#ffffff${active ? '14' : '0a'}`
                      : `${hue}${active ? '40' : '1f'}`,
                  border: `1px solid ${active ? accent : '#222'}`,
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
              </button>,
              // glyph row, centered under the chip
              <div
                key={`glyph-${n}`}
                aria-hidden
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '3px',
                  minHeight: '9px',
                  opacity: filled ? 1 : 0.4,
                }}
              >
                {isInf
                  ? closeRing(meetGrey)
                  : n === 1
                    ? seedSquare(agentColor(focus, numAgents))
                    : linkers.map((a) => linkDot(agentColor(a, numAgents), a))}
              </div>,
              // the sentence fragment this chip expands, lit to the lens depth
              <span
                key={`cap-${n}`}
                style={{
                  whiteSpace: 'nowrap',
                  color: active ? ink : filled ? inkDim : inkFaint,
                }}
              >
                {frag.text}
              </span>,
            ]
            if (n === 1) return chipColumn
            // connector column: the chip-level "that" over the sentence's own
            // "that", with the glyph row left empty between them
            const connectorColumn = [
              <span key={`that-${n}`} aria-hidden style={connectorStyle}>
                that
              </span>,
              <span key={`cgap-${n}`} aria-hidden />,
              <span key={`sconn-${n}`} style={connectorStyle}>
                {frag.connector}
              </span>,
            ]
            return [...connectorColumn, ...chipColumn]
          }).flat()

          return (
            <>
              {/* left / right steps the lens depth through the chips; 
                  hidden if common knowledge is the only chip */}
              {maxDepth > 1 && (
                <PairHint
                  dir="h"
                  a={KEY.left}
                  b={KEY.right}
                  style={{
                    marginRight: 8,
                    alignSelf: 'center',
                    transform: 'translateY(-18px)',
                  }}
                />
              )}
              <div
                style={{
                  display: 'grid',
                  gridAutoFlow: 'column',
                  gridTemplateRows: 'auto auto auto',
                  alignItems: 'center',
                  justifyItems: 'center',
                  columnGap: '4px',
                  rowGap: '2px',
                  flexShrink: 0,
                }}
              >
                {cells}
              </div>
            </>
          )
        })()
      )}
    </div>
  )
}
