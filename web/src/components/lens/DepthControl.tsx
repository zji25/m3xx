import { useLayoutEffect, useRef } from 'react'

import { accent, agentColor, ink, inkDim, inkFaint, inkMuted, surface } from '../../lib/colors'
import { type Round } from '../../model/trace'
import { KEY, useKeyDown } from '../../lib/useKeys'
import { FONT } from '../../styles'
import { PairHint } from '../KeyHint'
import { SteadyLabel } from '../SteadyLabel'
import { depthClauses, type FocusRegress } from '../scene/world-view/regress'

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

// chain glyphs echoing the stage's gutter nodes: a seed square (focus hue) for
// the depth-1 Kᵢ, a dot per agent newly linking at a deeper level (its hue), an
// open ring where the regress closes into Mₜ. per-depth-new, unlike the
// cumulative stripe
const seedSquare = (hue: string) => (
  <span aria-hidden style={{ width: 5, height: 5, backgroundColor: hue }} />
)
const linkDot = (hue: string, key: number) => (
  <span
    key={key}
    aria-hidden
    style={{ width: 5, height: 5, borderRadius: '50%', backgroundColor: hue }}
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

// depth control: step through the focused agent's nested knowledge. one chip
// per depth 1..maxDepth, filled while within the lens depth k. depth 1 is the
// focused agent's Kᵢ, a single focus hue; the deeper ownerless levels and the
// ∞ chip wear a left-edge band accumulating the hues of the agents linking
// worlds in up to that depth. the chips, a glyph row (Kᵢ square, a dot per new
// linker, the Mₜ ring) and the nested-knowledge sentence share one column grid,
// so each sentence fragment sits directly under the chip it expands and its
// "that" connectors under the chip-level "that"s. a rail too long for its space
// scrolls sideways
export function DepthControl(props: {
  focus: number
  setDepth: (d: number) => void
  numAgents: number
  round: Round
  regress: FocusRegress
}) {
  const { focus, setDepth, numAgents, round, regress } = props
  const { maxDepth, k, linkersByDepth } = regress

  // comma / period steps the lens depth k through the chips
  useKeyDown((e) => {
    if (e.key !== KEY.comma && e.key !== KEY.period) return false
    const next = Math.max(1, Math.min(maxDepth, k + (e.key === KEY.comma ? -1 : 1)))
    if (next !== k) setDepth(next)
    return true
  })

  // keep the chip at the lens depth in view. only the rail scrolls, never the
  // page around it
  const railRef = useRef<HTMLDivElement>(null)
  const activeRef = useRef<HTMLButtonElement>(null)
  useLayoutEffect(() => {
    const rail = railRef.current
    const chip = activeRef.current
    if (!rail || !chip) return
    const start = chip.offsetLeft
    const end = start + chip.offsetWidth
    if (start < rail.scrollLeft) rail.scrollLeft = start
    else if (end > rail.scrollLeft + rail.clientWidth) rail.scrollLeft = end - rail.clientWidth
  }, [focus, k, maxDepth])

  // the agents whose cells link worlds in by depth n: the focus hue (depth 1
  // roots), then the distinct linkers of every depth ≤ n. the set only grows
  // with depth, mirroring how Rₖ gathers worlds toward Mₜ, so each chip's hues
  // are those of the gutter chain up to its depth
  const stripeHues = (n: number): string[] => {
    const order = new Set<number>([focus])
    for (let d = 1; d <= n; d++) {
      const linkers = [...(linkersByDepth.get(d) ?? [])].sort((x, y) => x - y)
      linkers.forEach((a) => order.add(a))
    }
    return [...order].map((a) => agentColor(a, numAgents))
  }

  // the nested-knowledge sentence, one fragment per depth so each lands under
  // its chip. k-independent: stepping only re-lights, never reflows
  const fragments = depthClauses(regress, focus, numAgents, round)

  // the grid cells in column-major order: one chip column per depth, with a
  // thin connector column between neighbours. each column stacks three rows:
  // the chip (or chip-level "that"), the glyph row, the sentence fragment (or
  // its "that" connector)
  const cells = Array.from({ length: maxDepth }, (_, i) => {
    const n = i + 1
    const frag = fragments[n - 1]
    const isInf = n === maxDepth
    const active = k === n
    const filled = n <= k
    // the single owner's hue, or null on an ownerless level. with Rₖ the
    // regress, R₁ = Kᵢ(ω) is the focused agent's own, while the deeper
    // Rₖ₊₁ = Rₖ ∪ { Kⱼ(ω') : j, ω' ∈ Rₖ } and Mₜ belong to everyone
    const hue = n === 1 && !isInf ? agentColor(focus, numAgents) : null
    // the agents that link worlds in at this depth
    const linkers = [...(linkersByDepth.get(n) ?? [])].sort((a, b) => a - b)

    const chipColumn = [
      <button
        key={`chip-${n}`}
        ref={active ? activeRef : undefined}
        type="button"
        aria-pressed={active}
        onClick={() => setDepth(n)}
        style={{
          fontWeight: active ? 'bold' : 'normal',
          color: ink,
          opacity: filled ? 1 : 0.4,
          // the left-edge band: cumulative hues for everyone, the single hue
          // otherwise. same 3px footprint either way
          backgroundImage:
            hue === null ? stripeOf(stripeHues(n)) : `linear-gradient(${hue}, ${hue})`,
          backgroundSize: '3px 100%',
          backgroundPosition: 'left center',
          backgroundRepeat: 'no-repeat',
          // body tint: a neutral wash for everyone, the hue's for a single
          // owner; the surface colour while beyond the lens depth
          backgroundColor: !filled
            ? surface
            : hue === null
              ? `#ffffff${active ? '14' : '0a'}`
              : `${hue}${active ? '40' : '1f'}`,
          border: `1px solid ${active ? accent : '#222'}`,
          borderRadius: '3px',
          padding: '0 6px 0 9px',
          cursor: 'pointer',
          whiteSpace: 'nowrap',
        }}
      >
        <SteadyLabel>
          {isInf
            ? '\u221e common knowledge'
            : n === 1
              ? `agent ${focus + 1} knows`
              : 'everyone knows'}
        </SteadyLabel>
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
        {/* the Mₜ ring is ownerless, so it takes the secondary-text grey */}
        {isInf
          ? closeRing(inkMuted)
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
    // connector column: the chip-level "that" over the sentence's own "that",
    // with the glyph row left empty between them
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
    <div role="group" aria-label="depth of knowledge" style={{ position: 'relative' }}>
      {/* hangs left of the rail, so the first chip starts at the same x with
          or without it */}
      {maxDepth > 1 && (
        <PairHint
          dir="h"
          a={KEY.comma}
          b={KEY.period}
          style={{
            position: 'absolute',
            right: '100%',
            // both glyphs sit on the baseline, so this centres them on the chips
            top: 1,
            marginRight: 6,
            fontSize: 14,
            gap: 2,
          }}
        />
      )}
      <div
        ref={railRef}
        style={{ position: 'relative', overflowX: 'auto', fontSize: `${FONT.small}px` }}
      >
        <div
          style={{
            display: 'grid',
            gridAutoFlow: 'column',
            gridTemplateRows: 'auto auto auto',
            alignItems: 'center',
            justifyItems: 'center',
            justifyContent: 'start',
            width: 'max-content',
            columnGap: '4px',
            rowGap: '2px',
          }}
        >
          {cells}
        </div>
      </div>
    </div>
  )
}
