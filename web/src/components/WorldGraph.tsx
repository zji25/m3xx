import type { ReactNode, Ref, SVGProps } from 'react'

import { accent, ink, line } from '../lib/colors'
import { FONT } from '../styles'

// the shared world-graph grammar: worlds drawn as nodes, the links between them
// drawn as lines. the Kripke frame view (links = the accessibility relation Rᵢ,
// constant radius, read-only) and the ground-shift chart (links = each world's
// nearest counterpart under d over f, radius ∝ √p(ω), drag to absorb) are both
// this grammar over a different relation. both place worlds in layers out from
// ω* with `layeredLayout`; the relation-specific drawing and interaction stay
// with each view. nodes arrive already laid out; links name their endpoints by
// label and are resolved against the nodes

// one laid-out world
export interface GraphNode {
  label: string
  x: number
  y: number
  r: number
  fill: string
  // ω*
  isTrue: boolean
  // strike the label through: a world ruled out of Sₜ
  struck?: boolean
  // overall opacity, for an eased fade in / out; 1 when the caller does not
  // animate
  alpha?: number
  // stroke overrides the ω* / plain default, e.g. a hovered absorb target
  stroke?: string
  strokeWidth?: number
  strokeOpacity?: number
}

// one link, by endpoint label; `fan` offsets parallel links over one pair so
// none hides another. a one-way link sets `directed` and draws an arrowhead at
// `to`; a reflexive link (`from` === `to`) draws as a loop hugging the node rim
export interface GraphLink {
  key: string
  from: string
  to: string
  stroke: string
  opacity: number
  width: number
  directed?: boolean
  fan?: { index: number; count: number }
}

// spacing for a layered layout: node radius, the gap between layers and between
// rows, and the box padding, all in the caller's units
export interface LayeredGeometry {
  nodeR: number
  layerGap: number
  rowGap: number
  padX: number
  padY: number
}

// worlds placed left-to-right in layers (e.g. distance from ω*), stacking
// within a layer in the given order and centring each layer on the tallest.
// returns each world's centre and the natural box the layout fills, which a
// caller scales and centres into its own slot
export function layeredLayout(
  worlds: string[],
  layer: Map<string, number>,
  geom: LayeredGeometry,
): { pos: Map<string, { x: number; y: number }>; width: number; height: number } {
  const { nodeR, layerGap, rowGap, padX, padY } = geom
  const byLayer = new Map<number, string[]>()
  worlds.forEach((w) => {
    const l = layer.get(w)!
    byLayer.set(l, [...(byLayer.get(l) ?? []), w])
  })
  const layers = [...byLayer.keys()].sort((a, b) => a - b)
  const maxRows = Math.max(...[...byLayer.values()].map((ws) => ws.length))
  const width = padX * 2 + (layers.length - 1) * layerGap + nodeR * 2
  const height = padY * 2 + (maxRows - 1) * rowGap + nodeR * 2
  const pos = new Map<string, { x: number; y: number }>()
  layers.forEach((l, li) => {
    const ws = byLayer.get(l)!
    const x = padX + nodeR + li * layerGap
    const y0 = padY + nodeR + ((maxRows - ws.length) * rowGap) / 2
    ws.forEach((w, wi) => pos.set(w, { x, y: y0 + wi * rowGap }))
  })
  return { pos, width, height }
}

export function WorldGraph(props: {
  width: number
  height: number
  nodes: GraphNode[]
  links: GraphLink[]
  // trim link ends to the node rims; the drop chart draws center to center
  // behind the circles and leaves this off
  trimToRim?: boolean
  // perpendicular pixels between fanned links over one pair
  fanSpacing?: number
  labelSize?: number
  // extra svg drawn under each node, e.g. the meet ring or the reflexive loop
  nodeUnderlay?: (node: GraphNode) => ReactNode
  // props merged onto each node's group, e.g. the drop chart's drag gestures
  nodeGroupProps?: (node: GraphNode) => SVGProps<SVGGElement>
  // props merged onto the svg, e.g. pointer handlers or a background
  svgProps?: SVGProps<SVGSVGElement>
  svgRef?: Ref<SVGSVGElement>
  // extra svg over the whole graph, e.g. a caption or an add preview
  overlay?: ReactNode
}) {
  const {
    width,
    height,
    nodes,
    links,
    trimToRim = true,
    fanSpacing = 0,
    labelSize = FONT.small,
    nodeUnderlay,
    nodeGroupProps,
    svgProps,
    svgRef,
    overlay,
  } = props
  const byLabel = new Map(nodes.map((n) => [n.label, n]))

  return (
    <svg ref={svgRef} width={width} height={height} {...svgProps}>
      {/* links first, so the nodes sit on top */}
      {links.map((l) => {
        const a = byLabel.get(l.from)
        const b = byLabel.get(l.to)
        if (!a || !b) return null
        // the loop sits just outside the rim, fanned around the top so several
        // agents' loops at one world sit apart
        if (l.from === l.to) {
          const loopR = Math.max(4, a.r * 0.5)
          const count = l.fan?.count ?? 1
          const index = l.fan?.index ?? 0
          const spread = Math.PI * 0.9
          const base = -Math.PI / 2
          const theta = count <= 1 ? base : base - spread / 2 + (spread * index) / (count - 1)
          const cx = a.x + Math.cos(theta) * (a.r + loopR * 0.5)
          const cy = a.y + Math.sin(theta) * (a.r + loopR * 0.5)
          return (
            <circle
              key={l.key}
              cx={cx}
              cy={cy}
              r={loopR}
              fill="none"
              stroke={l.stroke}
              strokeOpacity={l.opacity}
              strokeWidth={l.width}
            />
          )
        }
        const dx = b.x - a.x
        const dy = b.y - a.y
        const len = Math.hypot(dx, dy) || 1
        const ux = dx / len
        const uy = dy / len
        const trimA = trimToRim ? a.r : 0
        const trimB = trimToRim ? b.r : 0
        const off = l.fan ? (l.fan.index - (l.fan.count - 1) / 2) * fanSpacing : 0
        const ox = -uy * off
        const oy = ux * off
        const x1 = a.x + ux * trimA + ox
        const y1 = a.y + uy * trimA + oy
        const x2 = b.x - ux * trimB + ox
        const y2 = b.y - uy * trimB + oy
        // room for the arrowhead so the line stops short of the head's base
        const head = l.directed ? Math.max(4, b.r * 0.6) : 0
        return (
          <g key={l.key}>
            <line
              x1={x1}
              y1={y1}
              x2={l.directed ? x2 - ux * head : x2}
              y2={l.directed ? y2 - uy * head : y2}
              stroke={l.stroke}
              strokeOpacity={l.opacity}
              strokeWidth={l.width}
            />
            {l.directed && (
              <polygon
                points={`${x2},${y2} ${x2 - ux * head - uy * head * 0.5},${y2 - uy * head + ux * head * 0.5} ${x2 - ux * head + uy * head * 0.5},${y2 - uy * head - ux * head * 0.5}`}
                fill={l.stroke}
                fillOpacity={l.opacity}
              />
            )}
          </g>
        )
      })}
      {nodes.map((n) => (
        <g key={`node-${n.label}`} opacity={n.alpha ?? 1} {...nodeGroupProps?.(n)}>
          {nodeUnderlay?.(n)}
          <circle
            cx={n.x}
            cy={n.y}
            r={n.r}
            fill={n.fill}
            stroke={n.stroke ?? (n.isTrue ? accent : line)}
            strokeWidth={n.strokeWidth ?? (n.isTrue ? 2 : 1)}
            strokeOpacity={n.strokeOpacity ?? 1}
          />
          <text
            x={n.x}
            y={n.y + labelSize / 3}
            textAnchor="middle"
            fontSize={labelSize}
            fill={ink}
            style={{
              ...(n.struck ? { textDecoration: 'line-through' } : undefined),
              pointerEvents: 'none',
              userSelect: 'none',
            }}
          >
            {n.label}
            {n.isTrue ? '*' : ''}
          </text>
        </g>
      ))}
      {overlay}
    </svg>
  )
}
