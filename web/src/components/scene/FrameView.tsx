import { agentColor, ink, inkFaint, inkMuted, surfaceRaised } from '../../lib/colors'
import { type FrameEdge, layersFromTrue } from '../../model/frame'
import { type ModelInput } from '../../model/model'
import { type TargetProfile } from '../../model/target'
import { parseQ, sub, type FrameInfo, type Round } from '../../model/trace'
import { gutterTint } from '../../tint'
import { FONT } from '../../styles'
import { WorldGraph, type GraphLink, type GraphNode } from '../WorldGraph'
import { layeredLayout } from '../../lib/graph-layout'
import { useSize, type Size } from '../../lib/useSize'
import { focusRegress } from './world-view/regress'

// how far the graph grows to fill its pane, and how far it shrinks before the
// pane scrolls instead
const maxScale = 1.5
const minScale = 0.6

interface FrameViewProps {
  model: ModelInput
  frames: FrameInfo[]
  edges: FrameEdge[]
  round: Round
  targetProfile: TargetProfile
  coord: number
  // the focused agent and lens depth, shared with the grid so both light the
  // same worlds at the same depth; null focus is the omniscient view
  focus: number | null
  depth: number
}

// the world-relation view: the Kripke picture of a round. worlds are nodes,
// each agent's information relation Rᵢ its coloured links — a symmetric pair a
// plain line, a one-way link an arrowhead toward the world it reaches, and a
// loop only where ω Rᵢ ω holds. the partitions read as an S5 frame, so every
// link is symmetric and every world loops; a world's node is tinted by the
// selected coordinate's f value. the common-knowledge meet Mₜ at ω* is ringed
// and worlds out of Sₜ fade and strike through — the same round facts the grid
// stage shows, laid out as a graph instead of columns
//
// with no agent focused this is the omniscient view. focusing an agent turns on
// the same perspective lens the grid rides, reading the graph through that
// agent's knowledge regress out from Pᵢ(ω*) ∩ Sₜ
export function FrameView(props: FrameViewProps) {
  const [paneRef, size] = useSize<HTMLDivElement>()
  return (
    <div ref={paneRef} style={{ flex: '1 1 0', minHeight: '160px', overflow: 'auto' }}>
      {size && <FrameGraph {...props} {...size} />}
    </div>
  )
}

function FrameGraph(props: FrameViewProps & Size) {
  const { model, frames, edges, round, targetProfile, coord, focus, depth } = props
  const numAgents = model.partitions.length
  const inS = new Set(round.public_set)
  const inM = new Set(round.common_knowledge)

  const regress = focus === null ? null : focusRegress(model, frames, round, focus, depth)

  // layered left-to-right by distance from ω*
  const layer = layersFromTrue(model.worlds, model.true_world, edges)

  // natural geometry, then a single scale to fit the pane
  const nodeR0 = 12
  const geom0 = { nodeR: nodeR0, layerGap: 104, rowGap: 46, padX: 28, padY: 30 }
  const natural = layeredLayout(model.worlds, layer, geom0)
  const fit = Math.min(props.width / natural.width, props.height / natural.height)
  const s = Math.max(minScale, Math.min(maxScale, fit))
  const nodeR = nodeR0 * s
  const linkWidth = 1.5 * Math.max(1, s)
  const labelSize = Math.max(8, FONT.small * s)

  const scaled = layeredLayout(model.worlds, layer, {
    nodeR,
    layerGap: geom0.layerGap * s,
    rowGap: geom0.rowGap * s,
    padX: geom0.padX * s,
    padY: geom0.padY * s,
  })
  const width = Math.max(props.width, scaled.width)
  const height = Math.max(props.height, scaled.height)
  // insets that centre the scaled layers in the pane
  const offsetX = (width - scaled.width) / 2
  const offsetY = (height - scaled.height) / 2
  const pos = new Map(
    [...scaled.pos].map(([w, p]) => [w, { x: p.x + offsetX, y: p.y + offsetY }]),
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
  // under the lens when the link reaches a world in Mₜ and the regress has
  // opened the link's source by depth k — at depth 1 only the focused agent's
  // info cell. keying on the source lets a one-way link out of ω* into the info
  // cell light even when the directed cone leaves ω* out
  const linkLit = (e: FrameEdge): boolean =>
    regress === null
      ? inS.has(e.from) && inS.has(e.to)
      : regress.depthOf(e.to) !== null && regress.cellDepthOf(e.agent, e.from) <= regress.k

  // one link per agent per pair, agent-coloured; an undirected pair is a plain
  // line, a one-way link Rᵢ carries an arrowhead toward `to`. links over one
  // pair fan out regardless of direction, and an unlit link fades
  const pairEdges = edges.filter((e) => e.from !== e.to)
  const byPair = new Map<string, FrameEdge[]>()
  pairEdges.forEach((e) => {
    const key = [e.from, e.to].sort().join('\u0000')
    byPair.set(key, [...(byPair.get(key) ?? []), e])
  })
  const pairLinks: GraphLink[] = [...byPair.values()].flatMap((group) =>
    group.map((e, gi) => ({
      key: `link-${e.agent}-${e.from}-${e.to}`,
      from: e.from,
      to: e.to,
      stroke: agentColor(e.agent, numAgents),
      opacity: linkLit(e) ? 0.75 : 0.18,
      width: linkWidth,
      directed: e.directed,
      fan: { index: gi, count: group.length },
    })),
  )

  // the reflexive loops ω Rᵢ ω, drawn only where the relation holds them and in
  // the agent's hue; several agents' loops at one world fan apart. an S5 world
  // self-links for everyone, a general relation may drop its own link
  const selfEdges = edges.filter((e) => e.from === e.to)
  const byWorld = new Map<string, FrameEdge[]>()
  selfEdges.forEach((e) => {
    byWorld.set(e.from, [...(byWorld.get(e.from) ?? []), e])
  })
  const loopLinks: GraphLink[] = [...byWorld.values()].flatMap((group) =>
    group.map((e, gi) => ({
      key: `loop-${e.agent}-${e.from}`,
      from: e.from,
      to: e.to,
      stroke: agentColor(e.agent, numAgents),
      opacity: linkLit(e) ? 0.75 : 0.18,
      width: linkWidth,
      fan: { index: gi, count: group.length },
    })),
  )

  const links: GraphLink[] = [...pairLinks, ...loopLinks]

  return (
    <WorldGraph
      width={width}
      height={height}
      svgProps={{ style: { display: 'block' } }}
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
        <text x={0} y={height - 8} fontSize={FONT.small} fill={inkMuted}>
          ring = M{sub(round.round)}
        </text>
      }
    />
  )
}
