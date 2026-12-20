import {
  accent,
  agentColor,
  ink,
  inkMuted,
  line,
  surfaceRaised,
} from '../../lib/colors'
import { type ModelInput } from '../../model/model'
import { layersFromTrue, partitionToFrame } from '../../model/frame'
import { type TargetProfile } from '../../model/target'
import { parseQ, sub, type Round } from '../../model/trace'
import { gutterTint } from '../../tint'
import { FONT } from '../../styles'

// the world-relation view: the omniscient Kripke picture of a round. worlds are
// nodes, each agent's information relation Rᵢ its coloured links. the partitions
// read as an S5 frame, so the links are symmetric (plain lines) and every world
// is reflexive; a world's node is tinted by the selected coordinate's f value.
// the common-knowledge meet Mₜ at ω* is ringed, ω* is marked, and worlds out
// of Sₜ fade and strike through — the same round facts the grid stage shows,
// laid out as a graph instead of columns. `width` is the slot it fills: it
// scales down to fit and centres, never larger than its natural size. this is
// the omniscient view only; the focused-agent lens is not wired yet
export function GraphView(props: {
  model: ModelInput
  round: Round
  targetProfile: TargetProfile
  coord: number
  width: number
}) {
  const { model, round, targetProfile, coord, width } = props
  const numAgents = model.partitions.length
  const inS = new Set(round.public_set)
  const inM = new Set(round.common_knowledge)

  // layered left-to-right by distance from ω*; worlds stack within a layer in
  // model order
  const layer = layersFromTrue(model)
  const byLayer = new Map<number, string[]>()
  model.worlds.forEach((w) => {
    const l = layer.get(w)!
    byLayer.set(l, [...(byLayer.get(l) ?? []), w])
  })
  const layers = [...byLayer.keys()].sort((a, b) => a - b)
  const maxRows = Math.max(...[...byLayer.values()].map((ws) => ws.length))

  // natural geometry, then a single scale to fit the slot width
  const nodeR0 = 12
  const layerGap0 = 104
  const rowGap0 = 46
  const padX0 = 28
  const padY0 = 30
  const naturalW = padX0 * 2 + (layers.length - 1) * layerGap0 + nodeR0 * 2
  const s = Math.min(1, width / naturalW)
  const nodeR = nodeR0 * s
  const layerGap = layerGap0 * s
  const rowGap = rowGap0 * s
  const padX = padX0 * s
  const padY = padY0 * s
  const labelSize = Math.max(8, FONT.small * s)

  const svgW = width
  const svgH = padY * 2 + (maxRows - 1) * rowGap + nodeR * 2
  // left inset that centres the scaled layers in the slot
  const offsetX = (width - naturalW * s) / 2

  // each world's centre: its layer fixes x, its slot within the layer fixes y,
  // every layer centred on the tallest
  const pos = new Map<string, { x: number; y: number }>()
  layers.forEach((l, li) => {
    const ws = byLayer.get(l)!
    const x = offsetX + padX + nodeR + li * layerGap
    const y0 = padY + nodeR + ((maxRows - ws.length) * rowGap) / 2
    ws.forEach((w, wi) => pos.set(w, { x, y: y0 + wi * rowGap }))
  })

  const { range, hue } = targetProfile.coords[coord]
  const tint = gutterTint(hue, range, surfaceRaised)
  const fillOf = (w: string) => tint(parseQ(model.target[model.worlds.indexOf(w)][coord]))

  // one line per symmetric pair link, agent-coloured. several agents linking
  // the same pair fan out on parallel offsets so none hides another. each line
  // stops at the node rims, and a link touching a world out of Sₜ fades
  const pairEdges = partitionToFrame(model).filter((e) => e.from !== e.to)
  const byPair = new Map<string, typeof pairEdges>()
  pairEdges.forEach((e) => {
    const key = `${e.from}\u0000${e.to}`
    byPair.set(key, [...(byPair.get(key) ?? []), e])
  })

  const links = [...byPair.values()].flatMap((group) =>
    group.map((e, gi) => {
      const a = pos.get(e.from)!
      const b = pos.get(e.to)!
      const dx = b.x - a.x
      const dy = b.y - a.y
      const len = Math.hypot(dx, dy) || 1
      // unit along the link and its perpendicular, for the rim trim and the fan
      const ux = dx / len
      const uy = dy / len
      const off = (gi - (group.length - 1) / 2) * 5 * s
      const ox = -uy * off
      const oy = ux * off
      const active = inS.has(e.from) && inS.has(e.to)
      return (
        <line
          key={`link-${e.agent}-${e.from}-${e.to}`}
          x1={a.x + ux * nodeR + ox}
          y1={a.y + uy * nodeR + oy}
          x2={b.x - ux * nodeR + ox}
          y2={b.y - uy * nodeR + oy}
          stroke={agentColor(e.agent, numAgents)}
          strokeWidth={1.5}
          strokeOpacity={active ? 0.75 : 0.18}
        />
      )
    }),
  )

  return (
    <svg width={svgW} height={svgH}>
      {/* links first, so the nodes sit on top */}
      {links}
      {model.worlds.map((w) => {
        const { x, y } = pos.get(w)!
        const present = inS.has(w)
        const op = present ? 1 : 0.4
        const isTrue = w === model.true_world
        return (
          <g key={`node-${w}`} opacity={op}>
            {/* the common-knowledge meet Mₜ at ω*: a ring on each world of it */}
            {inM.has(w) && (
              <circle cx={x} cy={y} r={nodeR + 4 * s} fill="none" stroke={ink} strokeOpacity={0.5} />
            )}
            {/* a reflexive cue: every S5 world links to itself. drawn once per
                node, not per agent, until per-agent relations arrive */}
            <path
              d={`M ${x - 3 * s} ${y - nodeR} A ${6 * s} ${6 * s} 0 1 1 ${x + 3 * s} ${y - nodeR}`}
              fill="none"
              stroke={inkMuted}
              strokeWidth={1}
              strokeOpacity={0.6}
            />
            <circle
              cx={x}
              cy={y}
              r={nodeR}
              fill={fillOf(w)}
              stroke={isTrue ? accent : line}
              strokeWidth={isTrue ? 2 : 1}
            />
            <text
              x={x}
              y={y + labelSize / 3}
              textAnchor="middle"
              fontSize={labelSize}
              fill={ink}
              style={present ? undefined : { textDecoration: 'line-through' }}
            >
              {w + (isTrue ? '*' : '')}
            </text>
          </g>
        )
      })}
      <text x={padX} y={svgH - 8} fontSize={FONT.small} fill={inkMuted}>
        ring = M{sub(round.round)}
      </text>
    </svg>
  )
}
