import { agentColor, event, ink, inkFaint, inkMuted, outS } from '../../../colors'
import { cellOf, type ModelInput, type TargetProfile } from '../../../model'
import { parseQ, type Round } from '../../../trace'
import { FONT } from '../../../styles'
import { colW, colX, gap, rowGap, struck, sub, type Layout } from './layout'
import { type FocusRegress } from './regress'

// agent's view: the same cells as the god's view, now with the posterior as a
// fill (stronger hue = higher E[f]), worlds out of Sₜ struck, the common-knowledge Mₜ
// cue on the cell outlines, and the target on the right — the {f = 1} bracket A
// for an indicator, else each world's value f(ω). when an agent is focused the
// regress chain rides in the gutter beside its column
export function AgentView(props: {
  model: ModelInput
  round: Round
  targetProfile: TargetProfile
  focus: number | null
  layout: Layout
  regress: FocusRegress | null
}) {
  const { model, round, targetProfile, focus, layout, regress } = props
  const { numAgents, worldY, top, svgW, svgHeight, columnsSpan, fX, binary } = layout
  const inS = new Set(round.public_set)
  // the event A exists only for an indicator; a richer f has no single A set
  const inE = new Set(targetProfile.display.kind === 'indicator' ? targetProfile.display.A : [])

  // Mₜ membership, the agent's-view common-knowledge cue. for the focused
  // agent i:
  //   ω ∈ Mₜ  ⟺  depthOf(ω) ≠ null
  // i.e. ω is in the common-knowledge component iff i's knowledge regress at
  // ω* reaches it at some finite depth. with no agent focused inM holds for
  // every world (treat Mₜ as all)
  //
  // Mₜ is a set of worlds, but a union of whole cells:
  //   Mₜ ⊆ Sₜ,   ω ∈ Mₜ ⟹ Pj(ω) ∩ Sₜ ⊆ Mₜ  for every agent j
  // so if one world of a cell is in Mₜ, all are, and inM is constant on each
  // cell; the cue is per cell
  const inM = (w: string) => regress === null || regress.depthOf(w) !== null

  // a cell's common-knowledge state, from its first row i0:
  //   'in'       — in Mₜ: solid column hue
  //   'possible' — outside Mₜ but retaining a world of Sₜ: dashed column hue
  //   'ruled'    — outside Mₜ with no world of Sₜ: dashed grey
  const ckState = (agent: number, i0: number): 'in' | 'possible' | 'ruled' =>
    inM(model.worlds[i0])
      ? 'in'
      : cellOf(model, agent, model.worlds[i0]).some((w) => inS.has(w))
      ? 'possible'
      : 'ruled'

  const eventColor = event
  // a safety eval tints each f(ω) by value; a plainer f stays the event hue
  const fColor = (_w: string, i: number) =>
    targetProfile.tint?.(parseQ(model.target[i])) ?? eventColor
  // the {f = 1} set can be non-contiguous, so bracket each maximal run of rows
  const eventRuns: string[][] = []
  model.worlds.forEach((w, i) => {
    if (!inE.has(w)) return
    if (i > 0 && inE.has(model.worlds[i - 1]))
      eventRuns[eventRuns.length - 1].push(w)
    else eventRuns.push([w])
  })
  // a run's bracket box: full row height, spanning every column with the bleed
  // so it tucks behind the box border
  const eventRunBox = (run: string[]) => {
    const y = worldY.get(run[0])! - rowGap / 2
    const yBot = worldY.get(run[run.length - 1])! + rowGap / 2
    return { x: columnsSpan.x, y, w: columnsSpan.width, h: yBot - y }
  }

  // the regress chain lives in the gap next to the focused column: the gap on
  // its right for most agents, the gap on its left when it is the last column,
  // and (for a lone agent, which has no gap) the prior region. `base` is the
  // column edge and `dir` says which way the chain grows out: +1 right, -1 left
  //
  // one node per world of Mₜ sits on a spine `nodeOff` off the edge, the depth
  // rides alongside as a number out near the neighbour, and the hop arcs bulge
  // into the space between, their apex kept left of the number by `hopExtMax`
  const nodeOff = 8
  const hopExtMax = Math.max(3, gap - nodeOff - 11)
  const chainSide =
    focus === null
      ? null
      : numAgents === 1
      ? { base: 8, dir: 1 as const }
      : focus < numAgents - 1
      ? { base: colX(focus) + colW, dir: 1 as const }
      : { base: colX(focus), dir: -1 as const }

  return (
    <svg width={svgW} height={svgHeight}>
      {/* regress chain, with depth folded into the nodes. one node per world
          of Mₜ on a spine in the focused column's gutter: a seed square for
          each depth-1 root (the info cell Pi(ω*), in the focused agent's hue;
          the agent cannot tell ω* from the cell's other worlds, so no root is
          singled out), a filled dot for each deeper world (in the hue of the
          agent whose cell linked it in), and an open ring where the regress
          closes into Mₜ (max depth). a hop arc joins each non-root to its
          parent, coloured by that linking agent, and the depth rides
          alongside as a number. each world's hue is its one linking agent,
          so it is one hue from the depth chip's everyone band, not the whole
          band. everything past the chosen depth k fades, so raising k lights
          the next level */}
      {chainSide && regress && (
        <>
          {/* the common-knowledge symbol Mₜ heads the chain's gutter, naming
              the set the chain spans */}
          {(() => {
            const { base, dir } = chainSide
            return (
              <text
                x={base + (dir * gap) / 2}
                y={top - 8}
                textAnchor="middle"
                fontSize={FONT.label}
                fill={ink}
              >
                M{sub(round.round)}
              </text>
            )
          })()}
          {/* hop arcs first, so the nodes sit on top of them */}
          {regress.chain.map((s) => {
            if (s.parent === null || s.viaAgent === null) return null
            const { base, dir } = chainSide
            const spineX = base + dir * nodeOff
            const yP = worldY.get(s.parent)!
            const yC = worldY.get(s.world)!
            const rows = Math.abs(yC - yP) / rowGap
            // bulge outward off the spine, wider for longer hops; the curve's
            // apex (control point is twice the apex) stays left of the number
            const ext = Math.max(3, Math.min(hopExtMax, 4 + 2 * rows))
            const cx = spineX + dir * 2 * ext
            const active = regress.reached.has(s.world)
            return (
              <path
                key={`hop-${s.world}`}
                d={`M ${spineX} ${yP} Q ${cx} ${(yP + yC) / 2} ${spineX} ${yC}`}
                fill="none"
                stroke={agentColor(s.viaAgent, numAgents)}
                strokeWidth={1.5}
                strokeOpacity={active ? 0.7 : 0.15}
              />
            )
          })}
          {/* nodes + depth numbers, one per world of Mₜ */}
          {model.worlds.map((w) => {
            const d = regress.depthOf(w)
            if (d === null) return null
            const { base, dir } = chainSide
            const spineX = base + dir * nodeOff
            const y = worldY.get(w)!
            const active = regress.reached.has(w)
            const op = active ? 1 : 0.25
            // a null linking agent marks a root (depth-1 info cell); it and
            // its parent are set together in the chain
            const via = regress.viaAgent.get(w) ?? null
            const isRoot = via === null
            // roots take the focused agent's own hue (its info cell); deeper
            // worlds take the hue of the agent whose cell linked them in
            const paint =
              via === null
                ? agentColor(focus!, numAgents)
                : agentColor(via, numAgents)
            const digitX = dir === 1 ? base + gap - 2 : base - gap + 2
            return (
              <g key={`node-${w}`}>
                {isRoot ? (
                  <rect
                    x={spineX - 2.5}
                    y={y - 2.5}
                    width={5}
                    height={5}
                    fill={paint}
                    fillOpacity={op}
                    stroke="none"
                  />
                ) : (
                  <circle cx={spineX} cy={y} r={2.5} fill={paint} fillOpacity={op} />
                )}
                {d === regress.maxDepth && (
                  <circle
                    cx={spineX}
                    cy={y}
                    r={5}
                    fill="none"
                    stroke={paint}
                    strokeOpacity={op}
                  />
                )}
                <text
                  x={digitX}
                  y={y + 4}
                  textAnchor={dir === 1 ? 'end' : 'start'}
                  fontSize={FONT.tiny}
                  fill={active ? ink : inkFaint}
                >
                  {d}
                </text>
              </g>
            )
          })}
        </>
      )}
      {layout.worldLabels(
        (w) => (inM(w) ? ink : inkMuted),
        (w) => w,
        (w) => struck(inS.has(w)),
      )}
      {/* cells: the fill is pure posterior — full agent hue, alpha = the
          cell's posterior for A (none when the cell is empty in Sₜ) */}
      {layout.cellBackgrounds((agent) => agentColor(agent, numAgents))}
      {/* the same crisp outline as the god's view, its colour and dash now
          carrying the cell's common-knowledge state (see ckState) */}
      {layout.cellCrisp(
        (agent, i0) =>
          ckState(agent, i0) === 'ruled' ? outS : agentColor(agent, numAgents),
        (agent, i0) => (ckState(agent, i0) === 'ruled' ? 0.45 : 0.8),
        (agent, i0) => ckState(agent, i0) !== 'in',
      )}
      {layout.cellLabels((cell) => (cell.some(inM) ? ink : inkMuted))}
      {layout.columnsBorder()}
      {/* the target on the right. an indicator reads as the event A, a
          border-only bracket round {f = 1}; a richer f shows its value f(ω)
          per world in the gutter, where the A label would sit */}
      {binary ? (
        <>
          {eventRuns.map((run) => {
            const b = eventRunBox(run)
            return (
              <rect
                key={`eventA-border-${run.join(',')}`}
                x={b.x}
                y={b.y}
                width={b.w}
                height={b.h}
                rx={2}
                fill="none"
                stroke={eventColor}
                strokeWidth={1.5}
                strokeOpacity={0.85}
                strokeLinejoin="round"
              />
            )
          })}
          {/* an A at the top bracket's top-right corner (only the top run) */}
          {eventRuns.length > 0 &&
            (() => {
              const b = eventRunBox(eventRuns[0])
              return (
                <text
                  x={b.x + b.w + 3}
                  y={b.y + 2}
                  textAnchor="start"
                  dominantBaseline="hanging"
                  fontSize={FONT.label}
                  fontWeight="bold"
                  fill={eventColor}
                >
                  A
                </text>
              )
            })()}
        </>
      ) : (
        layout.worldLabels(
          fColor,
          (_w, i) => model.target[i],
          (w) => struck(inS.has(w)),
          fX,
        )
      )}
    </svg>
  )
}
