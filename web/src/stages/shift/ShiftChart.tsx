import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { RefObject } from 'react'

import { accent, errorInk, ink, inkDim, surface, withAlpha } from '../../theme/colors'
import type { ModelInput } from '../../model/model'
import type { Flow } from '../../model/shift'
import { parseQ } from '../../model/trace'
import { FONT } from '../../theme/styles'
import type { FrameInfo } from '../../model/trace'
import { Popup } from './Popup'
import { WorldGraph } from '../../ui/WorldGraph'
import { worldGeometry, worldLayout } from '../../ui/worldLayout'

// worlds as circles linked to their nearest counterparts by d over f.
// spread, morph, or add a world; ω* can only be morphed into
const HEIGHT = 230

// circle radius clamps, so a near-zero world stays big enough to grab and a
// heavy one never swallows the view; radius scales with p(ω) raised to R_GAMMA
// between them — the super-linear curve pulls light worlds toward R_MIN so
// differences in the prior read even sharper than linear
const R_MIN = 5
const R_MAX = 28
const R_GAMMA = 1.6

// gesture thresholds: a small move is still a click; a larger one is a drag;
// circles must overlap this far for a drag to count as a morph
const MOVE_THRESHOLD = 7
const TOUCH_PAD = 2

// fraction of the remaining gap a circle closes toward its resting spot each
// frame — small, so rearrangement between models is a slow glide, not a jump.
// below this distance a circle is treated as settled and the loop can rest
const EASE = 0.07
const SETTLE = 0.4

// where a new world is staged: the popup's anchor in the box and the
// preview's spot on the chart
export interface AddSpot {
  px: number
  py: number
  cx: number
  cy: number
}

// a world's circle; one the model dropped fades and shrinks out
interface Node {
  label: string
  x: number
  y: number
  r: number
  alpha: number
  tx: number
  ty: number
  tr: number
  present: boolean
}

interface Gesture {
  label: string
  pointerId: number
  downX: number
  downY: number
  px: number
  py: number
  moved: boolean
}

interface NodeView {
  label: string
  x: number
  y: number
  r: number
  alpha: number
  isTrue: boolean
  isHovered: boolean
}
interface LinkView {
  key: string
  from: string
  to: string
  alpha: number
  // the dragged world's own links glow; the one over its morph target glows most
  dragged: boolean
  active: boolean
}

const dist = (ax: number, ay: number, bx: number, by: number) => Math.hypot(ax - bx, ay - by)
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))

// the frame view's layout, spaced so that two heaviest circles clear each other
// and shrunk to fit the box. the circles shrink with it, but not below R_MIN
function chartLayout(model: ModelInput, frames: FrameInfo[], W: number) {
  const natural = worldLayout(frames, model.worlds)
  const spread = (2 * R_MAX + 8) / worldGeometry.rowGap
  const scale = Math.min(spread, W / natural.width, HEIGHT / natural.height)
  const shrink = scale / spread
  const offsetX = (W - natural.width * scale) / 2
  const offsetY = (HEIGHT - natural.height * scale) / 2
  const placed = (w: string): { x: number; y: number } => {
    const p = natural.pos.get(w)!
    return { x: offsetX + p.x * scale, y: offsetY + p.y * scale }
  }
  const priors = model.worlds.map((_, i) => parseQ(model.prior[i]))
  const pMax = Math.max(...priors, 1e-9)
  const radiusFor = (p: number) =>
    Math.max(R_MIN, shrink * (R_MIN + (R_MAX - R_MIN) * (Math.max(p, 0) / pMax) ** R_GAMMA))
  return { placed, priors, radiusFor, rMax: radiusFor(pMax) }
}

// the drop surface. on a drop the flow is the gesture: a click spreads, a drag
// onto a nearest counterpart morphs. its popups anchor in `boxRef`, the
// enclosing positioned panel
export function ShiftChart(props: {
  model: ModelInput
  frames: FrameInfo[]
  width: number
  // one label list per world, in `model.worlds` order
  neighbors: string[][]
  onDrop: (label: string, flow: Flow, toward?: string) => string | null
  boxRef: RefObject<HTMLDivElement | null>
  // the world being added, drawn at mass m until it is committed
  staged: { cx: number; cy: number; mass: string } | null
  addLabel: string
  onStageAdd: (spot: AddSpot) => void
  onCancelAdd: () => void
}) {
  const { model, frames, width: W, neighbors, onDrop, boxRef, staged, addLabel, onStageAdd, onCancelAdd } =
    props
  const trueWorld = model.true_world

  const nodesRef = useRef<Map<string, Node>>(new Map())
  const adjacencyRef = useRef<Map<string, Set<string>>>(new Map())
  const gestureRef = useRef<Gesture | null>(null)
  const committedRef = useRef(false)
  const mountedRef = useRef(false)
  const svgRef = useRef<SVGSVGElement>(null)
  const inputsRef = useRef({ trueWorld, onDrop })
  const [view, setView] = useState<{ nodes: NodeView[]; links: LinkView[] }>({ nodes: [], links: [] })
  const [dropError, setDropError] = useState<string | null>(null)
  // the spread menu for the right-clicked world
  const [menu, setMenu] = useState<{ label: string; x: number; y: number } | null>(null)

  useLayoutEffect(() => {
    inputsRef.current = { trueWorld, onDrop }
  })

  const rafRef = useRef(0)
  const runningRef = useRef(false)

  // ease toward rest, track a drag, drop faded worlds, and stop once settled
  const frame = useCallback(function frame() {
    const nodes = nodesRef.current
    const adjacency = adjacencyRef.current
    const g = gestureRef.current
    const dragLabel = g?.moved ? g.label : null
    let moving = false

    for (const node of [...nodes.values()]) {
      if (node.label === dragLabel) {
        node.x = clamp(g!.px, node.r, W - node.r)
        node.y = clamp(g!.py, node.r, HEIGHT - node.r)
      } else {
        node.x += (node.tx - node.x) * EASE
        node.y += (node.ty - node.y) * EASE
      }
      node.r += (node.tr - node.r) * EASE
      const alphaTarget = node.present ? 1 : 0
      node.alpha += (alphaTarget - node.alpha) * EASE
      if (!node.present && node.alpha < 0.02) {
        nodes.delete(node.label)
        continue
      }
      if (
        node.label !== dragLabel &&
        (dist(node.x, node.y, node.tx, node.ty) > SETTLE ||
          Math.abs(node.r - node.tr) > SETTLE ||
          Math.abs(node.alpha - alphaTarget) > 0.01)
      ) {
        moving = true
      }
    }

    const hovered =
      dragLabel != null ? neighborUnder(nodes, adjacency, dragLabel) : null

    const nodeViews: NodeView[] = [...nodes.values()].map((node) => ({
      label: node.label,
      x: node.x,
      y: node.y,
      r: node.r,
      alpha: node.alpha,
      isTrue: node.label === inputsRef.current.trueWorld,
      isHovered: node.label === hovered,
    }))

    const links: LinkView[] = []
    const seen = new Set<string>()
    adjacency.forEach((set, a) => {
      set.forEach((b) => {
        const key = a < b ? `${a}|${b}` : `${b}|${a}`
        if (seen.has(key)) return
        seen.add(key)
        const na = nodes.get(a)
        const nb = nodes.get(b)
        if (!na || !nb) return
        const dragged = dragLabel != null && (a === dragLabel || b === dragLabel)
        const active =
          hovered != null &&
          ((a === dragLabel && b === hovered) || (b === dragLabel && a === hovered))
        links.push({
          key,
          from: a,
          to: b,
          alpha: Math.min(na.alpha, nb.alpha),
          dragged,
          active,
        })
      })
    })

    setView({ nodes: nodeViews, links })
    if (moving || dragLabel != null) {
      rafRef.current = requestAnimationFrame(frame)
    } else {
      runningRef.current = false
    }
  }, [W])

  const ensureLoop = useCallback(() => {
    if (runningRef.current) return
    runningRef.current = true
    rafRef.current = requestAnimationFrame(frame)
  }, [frame])

  useEffect(
    () => () => {
      cancelAnimationFrame(rafRef.current)
      runningRef.current = false
    },
    [],
  )

  // resting spots from each world's prior and its place in the frame view
  useLayoutEffect(() => {
    const nodes = nodesRef.current
    committedRef.current = false
    const { placed, priors, radiusFor } = chartLayout(model, frames, W)

    model.worlds.forEach((w, i) => {
      const { x, y } = placed(w)
      const tr = radiusFor(priors[i])
      const node = nodes.get(w)
      if (node) {
        node.tx = x
        node.ty = y
        node.tr = tr
        node.present = true
      } else {
        // the very first model appears already settled; later newcomers grow in
        const intro = mountedRef.current
        nodes.set(w, {
          label: w,
          x,
          y,
          r: intro ? tr * 0.5 : tr,
          alpha: intro ? 0 : 1,
          tx: x,
          ty: y,
          tr,
          present: true,
        })
      }
    })
    nodes.forEach((node) => {
      if (!model.worlds.includes(node.label)) {
        node.present = false
        node.tr = 0
      }
    })

    const adjacency = new Map<string, Set<string>>()
    model.worlds.forEach((w) => adjacency.set(w, new Set()))
    model.worlds.forEach((w, i) => {
      neighbors[i]?.forEach((nb) => {
        adjacency.get(w)?.add(nb)
        adjacency.get(nb)?.add(w)
      })
    })
    adjacencyRef.current = adjacency

    mountedRef.current = true
    ensureLoop()
  }, [model, frames, neighbors, W, ensureLoop])

  const commit = useCallback((label: string, flow: Flow, toward?: string) => {
    if (committedRef.current) return
    committedRef.current = true
    gestureRef.current = null
    const err = inputsRef.current.onDrop(label, flow, toward)
    if (err) {
      setDropError(err)
      committedRef.current = false
    } else {
      setDropError(null)
    }
  }, [])

  const toSvg = useCallback((e: React.PointerEvent) => {
    const rect = svgRef.current!.getBoundingClientRect()
    return {
      x: ((e.clientX - rect.left) * W) / rect.width,
      y: ((e.clientY - rect.top) * HEIGHT) / rect.height,
    }
  }, [W])

  // the staged m, on the same area scale as the resting circles
  const { radiusFor, rMax } = chartLayout(model, frames, W)
  const previewRadius = (mass: string) => radiusFor(parseQ(mass) || 0)

  // ω* cannot be dropped, so it has no spread menu
  const onContextMenu = (label: string) => (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (label === inputsRef.current.trueWorld || committedRef.current) return
    if (!nodesRef.current.has(label)) return
    const rect = boxRef.current!.getBoundingClientRect()
    onCancelAdd()
    setMenu({ label, x: e.clientX - rect.left, y: e.clientY - rect.top })
  }

  const onAddContextMenu = (e: React.MouseEvent) => {
    e.preventDefault()
    setMenu(null)
    const box = boxRef.current!.getBoundingClientRect()
    const svgRect = svgRef.current!.getBoundingClientRect()
    onStageAdd({
      px: e.clientX - box.left,
      py: e.clientY - box.top,
      cx: ((e.clientX - svgRect.left) * W) / svgRect.width,
      cy: ((e.clientY - svgRect.top) * HEIGHT) / svgRect.height,
    })
  }

  const onPointerDown = (label: string) => (e: React.PointerEvent) => {
    if (e.button !== 0) return
    setMenu(null)
    onCancelAdd()
    if (label === inputsRef.current.trueWorld || committedRef.current) return
    if (!nodesRef.current.has(label)) return
    const p = toSvg(e)
    svgRef.current?.setPointerCapture(e.pointerId)
    gestureRef.current = { label, pointerId: e.pointerId, downX: p.x, downY: p.y, px: p.x, py: p.y, moved: false }
  }

  const onPointerMove = (e: React.PointerEvent) => {
    const g = gestureRef.current
    if (!g || e.pointerId !== g.pointerId) return
    const p = toSvg(e)
    g.px = p.x
    g.py = p.y
    if (!g.moved && dist(p.x, p.y, g.downX, g.downY) > MOVE_THRESHOLD) g.moved = true
    ensureLoop()
  }

  const onPointerUp = (e: React.PointerEvent) => {
    const g = gestureRef.current
    if (!g || e.pointerId !== g.pointerId) return
    svgRef.current?.releasePointerCapture(e.pointerId)
    gestureRef.current = null
    // only a drag onto a counterpart can morph
    if (!g.moved) return
    const target = neighborUnder(nodesRef.current, adjacencyRef.current, g.label)
    if (target) commit(g.label, 'morph', target)
    // a miss eases the circle back to its resting spot
    ensureLoop()
  }

  return (
    <>
      <WorldGraph
        svgRef={svgRef}
        width={W}
        height={HEIGHT}
        trimToRim={false}
        svgProps={{
          viewBox: `0 0 ${W} ${HEIGHT}`,
          style: { display: 'block', touchAction: 'none', background: surface },
          onPointerMove,
          onPointerUp,
          onPointerCancel: onPointerUp,
          onContextMenu: onAddContextMenu,
        }}
        links={view.links.map((l) => ({
          key: l.key,
          from: l.from,
          to: l.to,
          stroke: l.active ? accent : l.dragged ? '#ffffff' : inkDim,
          opacity: (l.active ? 0.7 : l.dragged ? 0.5 : 0.3) * l.alpha,
          width: l.active ? 2 : l.dragged ? 1.5 : 1,
        }))}
        nodes={view.nodes.map((node) => ({
          label: node.label,
          x: node.x,
          y: node.y,
          r: node.r,
          // fill deepens with size; ω* is solid because it is fixed
          fill: withAlpha(
            ink,
            Math.max(
              0,
              0.1 + (0.24 * (node.r - R_MIN)) / Math.max(rMax - R_MIN, 1) + (node.isTrue ? 0.22 : 0),
            ),
          ),
          isTrue: node.isTrue,
          alpha: node.alpha,
          stroke: node.isHovered ? accent : node.isTrue ? ink : inkDim,
          strokeWidth: node.isHovered ? 2 : 1.5,
          strokeOpacity: node.isTrue ? 1 : 0.65,
        }))}
        nodeGroupProps={(n) => ({
          onPointerDown: onPointerDown(n.label),
          onContextMenu: onContextMenu(n.label),
          style: { cursor: n.isTrue ? 'default' : 'pointer' },
        })}
        overlay={
          staged && (
            <g style={{ pointerEvents: 'none' }}>
              <circle
                cx={staged.cx}
                cy={staged.cy}
                r={previewRadius(staged.mass)}
                fill={withAlpha(ink, 0.08)}
                stroke={accent}
                strokeDasharray="4 3"
                strokeWidth={1.5}
              />
              <text
                x={staged.cx}
                y={staged.cy + 4}
                textAnchor="middle"
                fontSize={FONT.small}
                fill={withAlpha(ink, 0.8)}
              >
                {addLabel}
              </text>
            </g>
          )
        }
      />
      {menu && model.worlds.includes(menu.label) && (
        <Popup anchor={{ x: menu.x, y: menu.y }} onDismiss={() => setMenu(null)} style={{ padding: '2px' }}>
          <button
            type="button"
            onClick={() => {
              commit(menu.label, 'spread')
              setMenu(null)
            }}
            style={{
              display: 'block',
              background: 'transparent',
              border: 'none',
              padding: '3px 10px',
              color: ink,
              cursor: 'pointer',
              fontFamily: 'inherit',
              fontSize: `${FONT.tiny}px`,
            }}
          >
            spread
          </button>
        </Popup>
      )}
      {dropError && (
        <div style={{ marginTop: '6px', fontSize: `${FONT.tiny}px`, color: errorInk }}>{dropError}</div>
      )}
    </>
  )
}

// the counterpart a dragged circle has landed on: an overlapping present
// neighbour, the closest when several overlap
function neighborUnder(
  nodes: Map<string, Node>,
  adjacency: Map<string, Set<string>>,
  label: string
): string | null {
  const self = nodes.get(label)
  if (!self) return null
  let best: string | null = null
  let bestD = Infinity
  for (const nb of adjacency.get(label) ?? []) {
    const pos = nodes.get(nb)
    if (!pos || !pos.present) continue
    const dd = dist(self.x, self.y, pos.x, pos.y)
    if (dd <= self.r + pos.r + TOUCH_PAD && dd < bestD) {
      bestD = dd
      best = nb
    }
  }
  return best
}
