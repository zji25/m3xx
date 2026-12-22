import {
  agentColor,
  fWellBg,
  ink,
  inkDim,
  inkFaint,
  inkMuted,
  outS,
  surfaceRaised,
} from '../theme/colors'
import {
  cellsOfFrame,
  framesToEdges,
  heldAt,
  infoParts,
  posteriorOn,
  successorsOf,
  type FrameEdge,
} from '../model/frame'
import { type ModelInput } from '../model/model'
import { readRound } from '../model/reading'
import type { FocusRegress } from '../model/regress'
import { type TargetProfile } from '../model/target'
import { parseQ, sub, type FrameInfo, type Round } from '../model/trace'
import { fTint, valueInk } from '../theme/tint'
import { FONT } from '../theme/styles'
import { WorldGraph, type GraphLink, type GraphNode } from './WorldGraph'
import { groupedLayout } from '../lib/graph-layout'
import { roundedHull } from '../lib/hull'
import { useSize, type Size } from '../lib/useSize'

// how far the graph grows to fill its pane, and how far it shrinks before the
// pane scrolls instead
const maxScale = 1.5
const minScale = 0.6

// the pane's share of the window. it ignores the stage, the round and the
// example, so none of them resizes the graph's pane
const paneHeight = 'max(160px, 40vh)'

// the graph at scale 1. a cell's region reaches a little past its worlds
const natural = {
  nodeR: 12,
  outlineR: 19,
  colGap: 72,
  rowGap: 48,
  padX: 28,
  padY: 30,
}

const layouts = new Map<string, ReturnType<typeof groupedLayout>>()

// the worlds placed so that each agent's cells lie apart, for every agent at
// once. it reads the relations over Ω alone, never ω* or Sₜ, so the worlds stay
// put through a run and their places give nothing away under the lens
function layoutOf(frames: FrameInfo[], worlds: string[]) {
  const key = JSON.stringify([worlds, frames.map((f) => [f.class === 'S5', f.successors])])
  const known = layouts.get(key)
  if (known) return known
  const layout = groupedLayout(
    worlds,
    frames.filter((f) => f.class === 'S5').map(cellsOfFrame),
    framesToEdges(frames, worlds),
    natural,
  )
  layouts.set(key, layout)
  return layout
}

interface FrameViewProps {
  model: ModelInput
  frames: FrameInfo[]
  round: Round
  targetProfile: TargetProfile
  coord: number
  focus: number | null
  regress: FocusRegress | null
}

// the world-relation view: the Kripke picture of a round. worlds are nodes,
// each agent's information relation Rᵢ its coloured links — a symmetric pair a
// plain line, a one-way link an arrowhead toward the world it reaches, and a
// loop only where ω Rᵢ ω holds. the partitions read as an S5 frame, so every
// link is symmetric and every world loops; a world's node is tinted by the
// selected coordinate's f value. the common-knowledge meet Mₜ at ω* is ringed
// and worlds out of Sₜ fade and strike through
//
// with no agent focused this is the omniscient view. focusing an agent reads the
// graph through its knowledge regress out from Pᵢ(ω*) ∩ Sₜ, and draws its
// partition Pᵢ as areas in place of its links between worlds: a region per cell
// with the agent's posterior on it. off S5 its links stay, with its posterior
// under each world
export function FrameView(props: FrameViewProps) {
  const [paneRef, size] = useSize<HTMLDivElement>()
  return (
    <div ref={paneRef} style={{ height: paneHeight, overflow: 'auto' }}>
      {size && <FrameGraph {...props} {...size} />}
    </div>
  )
}

function FrameGraph(props: FrameViewProps & Size) {
  const { model, frames, round, targetProfile, coord, focus, regress } = props
  const numAgents = model.partitions.length
  const { inS, inM, reached, linkLit } = readRound(round, regress)

  const asRegions = focus !== null && frames[focus].class === 'S5'

  const edges = framesToEdges(frames, model.worlds)

  // one scale to fit the pane, centred in it
  const layout = layoutOf(frames, model.worlds)
  const fit = Math.min(props.width / layout.width, props.height / layout.height)
  const s = Math.max(minScale, Math.min(maxScale, fit))
  const nodeR = natural.nodeR * s
  const linkWidth = 1.5 * Math.max(1, s)
  const labelSize = Math.max(8, FONT.small * s)
  const width = Math.max(props.width, layout.width * s)
  const height = Math.max(props.height, layout.height * s)
  const offsetX = (width - layout.width * s) / 2
  const offsetY = (height - layout.height * s) / 2
  const pos = new Map(
    [...layout.pos].map(([w, p]) => [w, { x: p.x * s + offsetX, y: p.y * s + offsetY }]),
  )

  const { range, hue } = targetProfile.coords[coord]
  const tint = fTint(hue, range, surfaceRaised)
  const fillOf = (w: string) => tint(parseQ(model.target[model.worlds.indexOf(w)][coord]))

  // a node's opacity: without focus only Sₜ membership fades it. under the lens
  // it rides the regress — full at or within the lens depth, dimmed deeper in
  // Mₜ, faint outside Mₜ, and faintest when also out of Sₜ
  const nodeAlpha = (w: string): number => {
    if (reached(w)) return 1
    if (regress === null || inM(w)) return 0.4
    return inS(w) ? 0.3 : 0.2
  }

  // still in Sₜ, but no longer commonly thought possible
  const outsideM = (w: string) => inS(w) && !inM(w)

  const nodes: GraphNode[] = model.worlds.map((w) => {
    const p = pos.get(w)!
    const marked = focus === null && w === model.true_world
    return {
      label: w,
      x: p.x,
      y: p.y,
      r: nodeR,
      fill: fillOf(w),
      // ω* marked only in the omniscient view; a focused agent cannot tell it
      // from the rest of its info cell
      isTrue: marked,
      stroke: marked ? ink : outsideM(w) ? inkDim : undefined,
      strokeDash: outsideM(w) ? '3 3' : undefined,
      struck: !inS(w),
      alpha: nodeAlpha(w),
    }
  })

  // links over one pair fan out regardless of direction; an unlit link fades.
  // an agent drawn as regions leaves its place in the fan empty, so focusing it
  // moves no other link
  const pairEdges = edges.filter((e) => e.from !== e.to)
  const byPair = new Map<string, FrameEdge[]>()
  pairEdges.forEach((e) => {
    const key = [e.from, e.to].sort().join('\u0000')
    byPair.set(key, [...(byPair.get(key) ?? []), e])
  })
  const pairLinks: GraphLink[] = [...byPair.values()].flatMap((group) =>
    group.flatMap((e, gi) =>
      asRegions && e.agent === focus
        ? []
        : [
            {
              key: `link-${e.agent}-${e.from}-${e.to}`,
              from: e.from,
              to: e.to,
              stroke: agentColor(e.agent, numAgents),
              opacity: linkLit(e) ? 0.75 : 0.18,
              width: linkWidth,
              directed: e.directed,
              fan: { index: gi, count: group.length },
            },
          ],
    ),
  )

  // under focus a region lights once the regress reaches any of its worlds
  const cellLit = (cell: string[]) => cell.some(reached)

  // the loops of an agent drawn as regions light with the region around them
  const loopLit = (e: FrameEdge) =>
    asRegions && e.agent === focus
      ? inM(e.from) && cellLit(successorsOf(frames, model.worlds, e.agent, e.from))
      : linkLit(e)

  // several agents' loops at one world fan apart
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
      opacity: loopLit(e) ? 0.75 : 0.18,
      width: linkWidth,
      fan: { index: gi, count: group.length },
    })),
  )

  const links: GraphLink[] = [...pairLinks, ...loopLinks]

  // a region spans its whole cell, so it keeps its shape as Sₜ shrinks, and
  // greys once no world of it is left
  const regionR = natural.outlineR * s
  const regions = !asRegions
    ? []
    : infoParts(frames[focus], model.worlds).map((part) => {
        const points = part.cell.map((w) => pos.get(w)!)
        const bottom = Math.max(...points.map((p) => p.y))
        const lowest = points.filter((p) => bottom - p.y < 1)
        return {
          key: part.cell.join('\u0000'),
          path: roundedHull(points, regionR),
          alive: heldAt(part).some(inS),
          lit: cellLit(part.cell),
          // on the lower edge, clear of the depth numbers
          labelX: lowest.reduce((sum, p) => sum + p.x, 0) / lowest.length,
          labelY: bottom + regionR,
        }
      })

  const posteriors =
    focus === null
      ? []
      : infoParts(frames[focus], model.worlds).map((part, i) => {
          const at = part.at === null ? null : pos.get(part.at)!
          return {
            key: part.at ?? regions[i].key,
            x: at?.x ?? regions[i].labelX,
            y: at ? at.y + nodeR + labelSize * 0.8 : regions[i].labelY,
            alive: heldAt(part).some(inS),
            lit: regions[i]?.lit ?? true,
            value: posteriorOn(part, focus, round, model.worlds)?.[coord] ?? null,
          }
        })
  const inkOf = valueInk(targetProfile.coords[coord])

  const caption = [
    `ring = M${sub(round.round)}`,
    ...(focus !== null && !asRegions
      ? [`under ω = q${sub(focus + 1)},${sub(round.round)}(ω)`]
      : []),
    ...(model.worlds.some(outsideM)
      ? [`dashed = in S${sub(round.round)}, outside M${sub(round.round)}`]
      : []),
  ].join('   ')

  return (
    <WorldGraph
      width={width}
      height={height}
      svgProps={{ style: { display: 'block' } }}
      nodes={nodes}
      links={links}
      fanSpacing={5 * s}
      labelSize={labelSize}
      underlay={regions.map(({ key, path, alive, lit }) => {
        const hue = alive ? agentColor(focus!, numAgents) : outS
        return (
          <path
            key={key}
            d={path}
            fill={hue}
            fillOpacity={!alive ? 0.06 : lit ? 0.22 : 0.08}
            stroke={hue}
            strokeOpacity={!alive ? 0.45 : lit ? 0.9 : 0.4}
            strokeWidth={linkWidth}
          />
        )
      })}
      nodeUnderlay={(n) => {
        const d = regress?.depthOf(n.label) ?? null
        return (
          <>
            {inM(n.label) && (
              <circle cx={n.x} cy={n.y} r={nodeR + 4 * s} fill="none" stroke={ink} strokeOpacity={0.5} />
            )}
            {/* the regress depth: at what nesting the focused agent's knowledge
                reaches this world */}
            {d !== null && (
              <text
                x={n.x + nodeR + 2 * s}
                y={n.y - nodeR - 1}
                textAnchor="start"
                fontSize={Math.max(7, FONT.tiny * s)}
                fill={reached(n.label) ? ink : inkFaint}
              >
                {d}
              </text>
            )}
          </>
        )
      }}
      overlay={
        <>
          {posteriors.map(({ key, x, y, alive, lit, value }) => (
            <text
              key={key}
              x={x}
              y={y + labelSize / 3}
              textAnchor="middle"
              fontSize={labelSize}
              fill={value !== null ? inkOf(value) : alive ? ink : inkMuted}
              fillOpacity={lit ? 1 : 0.75}
              stroke={fWellBg}
              strokeWidth={4}
              paintOrder="stroke"
            >
              {value ?? '—'}
            </text>
          ))}
          <text x={0} y={height - 8} fontSize={FONT.small} fill={inkMuted} xmlSpace="preserve">
            {caption}
          </text>
        </>
      }
    />
  )
}
