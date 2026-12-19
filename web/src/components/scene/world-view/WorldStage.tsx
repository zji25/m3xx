import { agentColor, fGutterBg, ink, inkFaint, inkMuted, mix, outS, surfaceRaised } from '../../../lib/colors'
import { cellOf, type ModelInput, type TargetProfile } from '../../../model/model'
import { parseQ, sub, type Round } from '../../../model/trace'
import { tintHue, tintWeight } from '../../../tint'
import { FONT } from '../../../styles'
import { colW, colX, gap, rowGap, struck, vPad, type Layout, type PriorEdit } from './layout'
import { type FocusRegress } from './regress'

// the world stage: the prior gutter p(ω), the ω labels, and each partition as
// cells filled by the selected coordinate's posterior (stronger hue = higher
// E[fⱼ]), worlds out of Sₜ struck, the common-knowledge Mₜ cue on the cell
// outlines, and each world's value f(ω) — every coordinate, each in its own
// hue — in the gutter on the right. with no agent focused this is the
// omniscient view: ω* is marked and banded. focusing an agent drops the mark
// and rides its knowledge regress in the gutter beside its column
export function WorldStage(props: {
  model: ModelInput
  round: Round
  targetProfile: TargetProfile
  focus: number | null
  layout: Layout
  regress: FocusRegress | null
  shiftEdit?: PriorEdit
}) {
  const { model, round, targetProfile, focus, layout, regress } = props
  const { shiftEdit = null } = props
  const { numAgents, worldY, top, svgW, svgHeight, fX } = layout
  const arity = targetProfile.coords.length
  const inS = new Set(round.public_set)

  // Mₜ membership, the common-knowledge cue under focus. for the focused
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

  // each f(ω) graded by |fⱼ|: zero dissolves into the scene background, either
  // extreme rises to the full hue, the sign picks the hue
  const fColorOf = (c: number) => {
    const { range } = targetProfile.coords[c]
    return (i: number) => {
      const v = parseQ(model.target[i][c])
      return mix(surfaceRaised, tintHue(v), tintWeight(range, v))
    }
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
      {/* the common prior p(ω), or its reprice inputs mid-edit */}
      {layout.priorGutter(shiftEdit)}
      {layout.worldLabels(
        (w) => (inM(w) ? ink : inkMuted),
        (w) => w + (focus === null && w === model.true_world ? '*' : ''),
        (w) => struck(inS.has(w)),
      )}
      {/* cells: the fill is pure posterior — full agent hue, alpha = the
          cell's posterior for A (none when the cell is empty in Sₜ) */}
      {layout.cellBackgrounds((agent) => agentColor(agent, numAgents))}
      {/* a crisp outline per cell, its colour and dash carrying the cell's
          common-knowledge state (see ckState) */}
      {layout.cellCrisp(
        (agent, i0) =>
          ckState(agent, i0) === 'ruled' ? outS : agentColor(agent, numAgents),
        (agent, i0) => (ckState(agent, i0) === 'ruled' ? 0.45 : 0.8),
        (agent, i0) => ckState(agent, i0) !== 'in',
      )}
      {/* ω* highlight: a band behind the true row, bleeding past the box. only
          in the omniscient view — a focused agent does not know ω* */}
      {focus === null && (
        <rect
          x={layout.columnsSpan.x}
          y={worldY.get(model.true_world)! - rowGap / 4}
          width={layout.columnsSpan.width}
          height={rowGap / 2}
          fill={ink}
          fillOpacity={0.32}
          stroke="none"
        />
      )}
      {layout.cellLabels((cell) => (cell.some(inM) ? ink : inkMuted))}
      {layout.columnsBorder()}
      <rect
        x={layout.fGutterLeft}
        y={vPad + 0.5}
        width={layout.fGutterWidth}
        height={svgHeight - 2 * vPad - 1}
        fill={fGutterBg}
        stroke="none"
      />
      {Array.from({ length: arity }, (_, c) => (
        <g key={`fcol-${c}`}>
          {layout.worldLabels(
            (_w, i) => fColorOf(c)(i),
            (_w, i) => model.target[i][c],
            (w) => struck(inS.has(w)),
            arity === 1 ? fX : layout.fColCenter(c),
            FONT.tiny,
          )}
        </g>
      ))}
    </svg>
  )
}
