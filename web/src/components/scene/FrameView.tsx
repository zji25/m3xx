import { agentColor, ink, inkMuted, surfaceRaised } from '../../lib/colors'
import { type FrameEdge, layersFromTrue } from '../../model/frame'
import { type ModelInput } from '../../model/model'
import { type TargetProfile } from '../../model/target'
import { parseQ, sub, type Round } from '../../model/trace'
import { gutterTint } from '../../tint'
import { FONT } from '../../styles'
import { WorldGraph, layeredLayout, type GraphLink, type GraphNode } from '../WorldGraph'

// the world-relation view: the omniscient Kripke picture of a round. worlds are
// nodes, each agent's information relation Rᵢ its coloured links. the partitions
// read as an S5 frame, so the links are symmetric (plain lines) and every world
// is reflexive; a world's node is tinted by the selected coordinate's f value.
// the common-knowledge meet Mₜ at ω* is ringed, ω* is marked, and worlds out
// of Sₜ fade and strike through — the same round facts the grid stage shows,
// laid out as a graph instead of columns. `width` is the slot it fills: it
// scales down to fit and centres, never larger than its natural size. the edges
// are the relation to draw, supplied by the caller; this is the omniscient view
// only, the focused-agent lens is not wired yet
export function FrameView(props: {
  model: ModelInput
  edges: FrameEdge[]
  round: Round
  targetProfile: TargetProfile
  coord: number
  width: number
}) {
  const { model, edges, round, targetProfile, coord, width } = props
  const numAgents = model.partitions.length
  const inS = new Set(round.public_set)
  const inM = new Set(round.common_knowledge)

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

  const nodes: GraphNode[] = model.worlds.map((w) => {
    const p = pos.get(w)!
    return {
      label: w,
      x: p.x,
      y: p.y,
      r: nodeR,
      fill: fillOf(w),
      isTrue: w === model.true_world,
      struck: !inS.has(w),
      alpha: inS.has(w) ? 1 : 0.4,
    }
  })

  // one line per symmetric pair link, agent-coloured; several agents over one
  // pair fan out, and a link touching a world out of Sₜ fades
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
      opacity: inS.has(e.from) && inS.has(e.to) ? 0.75 : 0.18,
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
      nodeUnderlay={(n) => (
        <>
          {/* the common-knowledge meet Mₜ at ω*: a ring on each world of it */}
          {inM.has(n.label) && (
            <circle cx={n.x} cy={n.y} r={nodeR + 4 * s} fill="none" stroke={ink} strokeOpacity={0.5} />
          )}
          {/* a reflexive cue: every S5 world links to itself. drawn once per
              node, not per agent, until per-agent relations arrive */}
          <path
            d={`M ${n.x - 3 * s} ${n.y - nodeR} A ${6 * s} ${6 * s} 0 1 1 ${n.x + 3 * s} ${n.y - nodeR}`}
            fill="none"
            stroke={inkMuted}
            strokeWidth={1}
            strokeOpacity={0.6}
          />
        </>
      )}
      overlay={
        <text x={padX} y={svgH - 8} fontSize={FONT.small} fill={inkMuted}>
          ring = M{sub(round.round)}
        </text>
      }
    />
  )
}
