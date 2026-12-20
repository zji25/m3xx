import { agentColor, ink, inkFaint, inkMuted, surfaceRaised } from '../../lib/colors'
import { type FrameEdge, layersFromTrue } from '../../model/frame'
import { type ModelInput } from '../../model/model'
import { type TargetProfile } from '../../model/target'
import { parseQ, sub, type Round } from '../../model/trace'
import { gutterTint } from '../../tint'
import { FONT } from '../../styles'
import { WorldGraph, layeredLayout, type GraphLink, type GraphNode } from '../WorldGraph'
import { focusRegress } from './world-view/regress'

// the world-relation view: the Kripke picture of a round. worlds are nodes,
// each agent's information relation Rᵢ its coloured links. the partitions read
// as an S5 frame, so the links are symmetric (plain lines) and every world is
// reflexive; a world's node is tinted by the selected coordinate's f value. the
// common-knowledge meet Mₜ at ω* is ringed and worlds out of Sₜ fade and strike
// through — the same round facts the grid stage shows, laid out as a graph
// instead of columns. `width` is the slot it fills. the edges are the relation
// to draw, supplied by the caller.
//
// with no agent focused this is the omniscient view. focusing an agent turns on
// the same perspective lens the grid rides, reading the graph through that
// agent's knowledge regress out from Pᵢ(ω*) ∩ Sₜ
export function FrameView(props: {
  model: ModelInput
  edges: FrameEdge[]
  round: Round
  targetProfile: TargetProfile
  coord: number
  // the focused agent and lens depth, shared with the grid so both light the
  // same worlds at the same depth; null focus is the omniscient view
  focus: number | null
  depth: number
  width: number
}) {
  const { model, edges, round, targetProfile, coord, focus, depth, width } = props
  const numAgents = model.partitions.length
  const inS = new Set(round.public_set)
  const inM = new Set(round.common_knowledge)

  const regress = focus === null ? null : focusRegress(model, round, focus, depth)

  // layered left-to-right by distance from ω*
  const layer = layersFromTrue(model)

  // natural geometry, then a single scale to fit the slot width
  const nodeR0 = 12
  const geom0 = { nodeR: nodeR0, layerGap: 104, rowGap: 46, padX: 28, padY: 30 }
  const naturalW = layeredLayout(model.worlds, layer, geom0).width
  const s = Math.min(1, width / naturalW)
  const nodeR = nodeR0 * s
  const padX = geom0.padX * s
  const labelSize = Math.max(8, FONT.small * s)

  const scaled = layeredLayout(model.worlds, layer, {
    nodeR,
    layerGap: geom0.layerGap * s,
    rowGap: geom0.rowGap * s,
    padX,
    padY: geom0.padY * s,
  })
  const svgW = width
  const svgH = scaled.height
  // left inset that centres the scaled layers in the slot
  const offsetX = (width - scaled.width) / 2
  const pos = new Map(
    [...scaled.pos].map(([w, p]) => [w, { x: p.x + offsetX, y: p.y }]),
  )

  const { range, hue } = targetProfile.coords[coord]
  const tint = gutterTint(hue, range, surfaceRaised)
  const fillOf = (w: string) => tint(parseQ(model.target[model.worlds.indexOf(w)][coord]))

  // a node's opacity: without focus only Sₜ membership fades it. under the lens
  // it rides the regress — full at or within the lens depth, dimmed deeper in
  // Mₜ, faint outside Mₜ, and faintest when also out of Sₜ
  const nodeAlpha = (w: string): number => {
    if (regress === null) return inS.has(w) ? 1 : 0.4
    if (regress.depthOf(w) === null) return inS.has(w) ? 0.3 : 0.2
    return regress.reached.has(w) ? 1 : 0.4
  }

  const nodes: GraphNode[] = model.worlds.map((w) => {
    const p = pos.get(w)!
    return {
      label: w,
      x: p.x,
      y: p.y,
      r: nodeR,
      fill: fillOf(w),
      // ω* marked only in the omniscient view; a focused agent cannot tell it
      // from the rest of its info cell
      isTrue: focus === null && w === model.true_world,
      stroke: focus === null && w === model.true_world ? ink : undefined,
      struck: !inS.has(w),
      alpha: nodeAlpha(w),
    }
  })

  // whether a link lights: in the omniscient view when both worlds are in Sₜ,
  // under the lens when both are in Mₜ and the regress has opened the edge's
  // cell by depth k — so at depth 1 only the focused agent's info cell, not
  // another agent's links across it
  const linkLit = (e: FrameEdge): boolean =>
    regress === null
      ? inS.has(e.from) && inS.has(e.to)
      : regress.depthOf(e.from) !== null &&
        regress.depthOf(e.to) !== null &&
        regress.cellDepthOf(e.agent, e.from) <= regress.k

  // one line per symmetric pair link, agent-coloured; several agents over one
  // pair fan out, and an unlit link fades
  const pairEdges = edges.filter((e) => e.from !== e.to)
  const byPair = new Map<string, FrameEdge[]>()
  pairEdges.forEach((e) => {
    const key = `${e.from}\u0000${e.to}`
    byPair.set(key, [...(byPair.get(key) ?? []), e])
  })
  const links: GraphLink[] = [...byPair.values()].flatMap((group) =>
    group.map((e, gi) => ({
      key: `link-${e.agent}-${e.from}-${e.to}`,
      from: e.from,
      to: e.to,
      stroke: agentColor(e.agent, numAgents),
      opacity: linkLit(e) ? 0.75 : 0.18,
      width: 1.5,
      fan: { index: gi, count: group.length },
    })),
  )

  return (
    <WorldGraph
      width={svgW}
      height={svgH}
      nodes={nodes}
      links={links}
      fanSpacing={5 * s}
      labelSize={labelSize}
      nodeUnderlay={(n) => {
        const d = regress?.depthOf(n.label) ?? null
        return (
          <>
            {/* the common-knowledge meet Mₜ at ω*: a ring on each world of it */}
            {inM.has(n.label) && (
              <circle cx={n.x} cy={n.y} r={nodeR + 4 * s} fill="none" stroke={ink} strokeOpacity={0.5} />
            )}
            {/* a reflexive cue: ω Rᵢ ω, the world links to itself. neutral in the
                omniscient view (every S5 world self-links for everyone); under
                the lens it is the focused agent's own loop, in its hue, where a
                later per-agent relation can drop it */}
            <path
              d={`M ${n.x - 3 * s} ${n.y - nodeR} A ${6 * s} ${6 * s} 0 1 1 ${n.x + 3 * s} ${n.y - nodeR}`}
              fill="none"
              stroke={focus === null ? inkMuted : agentColor(focus, numAgents)}
              strokeWidth={1}
              strokeOpacity={0.6}
            />
            {/* the regress depth: at what nesting the focused agent's knowledge
                reaches this world, the same number the grid gutter carries */}
            {d !== null && (
              <text
                x={n.x + nodeR + 2 * s}
                y={n.y - nodeR - 1}
                textAnchor="start"
                fontSize={Math.max(7, FONT.tiny * s)}
                fill={regress!.reached.has(n.label) ? ink : inkFaint}
              >
                {d}
              </text>
            )}
          </>
        )
      }}
      overlay={
        <text x={padX} y={svgH - 8} fontSize={FONT.small} fill={inkMuted}>
          ring = M{sub(round.round)}
        </text>
      }
    />
  )
}
