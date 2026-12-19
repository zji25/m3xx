import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'

import { accent, errorInk, ink, inkDim, inkFaint, surface, withAlpha } from '../../lib/colors'
import type { ModelInput } from '../../model/model'
import type { Carry } from '../../model/shift'
import { parseQ } from '../../model/trace'
import { FONT, panelBox } from '../../styles'

// the drop surface: a world is a circle sized by its prior p(ω), each tied by a
// faint line to its nearest counterpart(s) by d over f. clicking a world is a
// vanish (it is destroyed, survivors renormalize up); dragging it onto a
// counterpart until they touch is an absorb (it morphs into the neighbour, its
// mass flows there). ω* is locked — it cannot be dropped, only absorbed into.
// each model has one resting layout; when the model changes the circles glide
// slowly to the new one, and the circle you drag follows the pointer directly
const HEIGHT = 300

// circle radius clamps, so a near-zero world stays big enough to grab and a
// heavy one never swallows the view; area tracks p(ω) between them
const R_MIN = 15
const R_MAX = 38

// gesture thresholds: a small move is still a click; a larger one is a drag;
// circles must overlap this far for a drop to count as an absorb
const MOVE_THRESHOLD = 7
const TOUCH_PAD = 2

// fraction of the remaining gap a circle closes toward its resting spot each
// frame — small, so rearrangement between models is a slow glide, not a jump.
// below this distance a circle is treated as settled and the loop can rest
const EASE = 0.07
const SETTLE = 0.4

// a world's circle: where it is now, where it is heading, and whether the
// current model still contains it (a removed world fades and shrinks out)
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

// the pointer gesture in progress, tracked off the render path
interface Gesture {
  label: string
  pointerId: number
  downX: number
  downY: number
  px: number
  py: number
  moved: boolean
}

// the per-frame picture the loop hands react to paint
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
  x1: number
  y1: number
  x2: number
  y2: number
  alpha: number
  active: boolean
}

const dist = (ax: number, ay: number, bx: number, by: number) => Math.hypot(ax - bx, ay - by)
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))

export function DropChart(props: {
  model: ModelInput
  width: number
  // one label list per world, in `model.worlds` order
  neighbors: string[][]
  onDrop: (label: string, carry: Carry) => string | null
}) {
  const W = Math.max(props.width, 240)
  const { model, neighbors, onDrop } = props
  const trueWorld = model.true_world

  const nodesRef = useRef<Map<string, Node>>(new Map())
  const adjacencyRef = useRef<Map<string, Set<string>>>(new Map())
  const gestureRef = useRef<Gesture | null>(null)
  const committedRef = useRef(false)
  const mountedRef = useRef(false)
  const svgRef = useRef<SVGSVGElement>(null)
  const inputsRef = useRef({ trueWorld, onDrop })
  const [view, setView] = useState<{ nodes: NodeView[]; links: LinkView[] }>({ nodes: [], links: [] })
  const [error, setError] = useState<string | null>(null)

  useLayoutEffect(() => {
    inputsRef.current = { trueWorld, onDrop }
  })

  const rafRef = useRef(0)
  const runningRef = useRef(false)

  // one slow frame: ease every resting circle toward its target, let the dragged
  // one track the pointer, drop faded-out worlds, then publish the picture. it
  // keeps itself going only while something still moves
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
        const active =
          hovered != null &&
          ((a === dragLabel && b === hovered) || (b === dragLabel && a === hovered))
        links.push({
          key,
          x1: na.x,
          y1: na.y,
          x2: nb.x,
          y2: nb.y,
          alpha: Math.min(na.alpha, nb.alpha),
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

  useEffect(() => () => cancelAnimationFrame(rafRef.current), [])

  // reconcile the circles with the current model: set each world's resting
  // target by prior and ring position, spawn a newcomer small and clear, mark a
  // dropped world for fade-out, and let the loop carry everyone there slowly
  useLayoutEffect(() => {
    const nodes = nodesRef.current
    committedRef.current = false

    const priors = model.worlds.map((_, i) => parseQ(model.prior[i]))
    const pMax = Math.max(...priors, 1e-9)
    const radiusFor = (p: number) => R_MIN + (R_MAX - R_MIN) * Math.sqrt(Math.max(p, 0) / pMax)
    const n = model.worlds.length
    const ring = Math.min(W, HEIGHT) / 2 - R_MAX - 6
    const placed = (i: number): { x: number; y: number } => {
      if (n <= 1) return { x: W / 2, y: HEIGHT / 2 }
      const a = (i / n) * Math.PI * 2 - Math.PI / 2
      return { x: W / 2 + Math.cos(a) * ring, y: HEIGHT / 2 + Math.sin(a) * ring }
    }

    model.worlds.forEach((w, i) => {
      const { x, y } = placed(i)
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
  }, [model.worlds, model.prior, neighbors, W, ensureLoop])

  const commit = useCallback((label: string, carry: Carry) => {
    if (committedRef.current) return
    committedRef.current = true
    gestureRef.current = null
    const err = inputsRef.current.onDrop(label, carry)
    if (err) {
      setError(err)
      committedRef.current = false
    } else {
      setError(null)
    }
  }, [])

  const toSvg = useCallback((e: React.PointerEvent) => {
    const rect = svgRef.current!.getBoundingClientRect()
    return {
      x: ((e.clientX - rect.left) * W) / rect.width,
      y: ((e.clientY - rect.top) * HEIGHT) / rect.height,
    }
  }, [W])

  const onPointerDown = (label: string) => (e: React.PointerEvent) => {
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
    if (!g.moved) {
      commit(g.label, 'vanish')
      return
    }
    const target = neighborUnder(nodesRef.current, adjacencyRef.current, g.label)
    if (target) commit(g.label, 'absorb')
    // a miss just releases the circle; the loop eases it back to its resting spot
    ensureLoop()
  }

  return (
    <div style={panelBox}>
      <div style={{ fontSize: `${FONT.small}px`, color: ink, marginBottom: '4px' }}>
        drop a world <span style={{ color: inkDim }}>(beyond Aumann &amp; GP)</span>
      </div>
      <div style={{ fontSize: `${FONT.tiny}px`, color: inkDim, marginBottom: '6px' }}>
        click a world to vanish (p renormalizes over the rest); drag it onto its nearest by f to
        merge (its mass flows there). &omega;* cannot be dropped
      </div>
      <svg
        ref={svgRef}
        width={W}
        height={HEIGHT}
        viewBox={`0 0 ${W} ${HEIGHT}`}
        style={{ display: 'block', touchAction: 'none', background: surface }}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        {view.links.map((l) => (
          <line
            key={l.key}
            x1={l.x1}
            y1={l.y1}
            x2={l.x2}
            y2={l.y2}
            stroke={l.active ? accent : inkFaint}
            strokeOpacity={(l.active ? 0.6 : 0.18) * l.alpha}
            strokeWidth={l.active ? 2 : 1}
          />
        ))}
        {view.nodes.map((node) => {
          const shade = 0.1 + (0.24 * (node.r - R_MIN)) / (R_MAX - R_MIN)
          return (
            <g
              key={node.label}
              onPointerDown={onPointerDown(node.label)}
              style={{ cursor: node.isTrue ? 'default' : 'pointer' }}
            >
              <circle
                cx={node.x}
                cy={node.y}
                r={node.r}
                fill={withAlpha(ink, Math.max(0, shade) * node.alpha)}
                stroke={node.isTrue || node.isHovered ? accent : inkDim}
                strokeOpacity={0.85 * node.alpha}
                strokeWidth={node.isTrue || node.isHovered ? 2 : 1.5}
              />
              <text
                x={node.x}
                y={node.y + 4}
                textAnchor="middle"
                fontSize={FONT.small}
                fill={withAlpha(ink, node.alpha)}
                style={{ pointerEvents: 'none', userSelect: 'none' }}
              >
                {node.label}
                {node.isTrue ? '*' : ''}
              </text>
            </g>
          )
        })}
      </svg>
      {error && (
        <div style={{ marginTop: '6px', fontSize: `${FONT.tiny}px`, color: errorInk }}>{error}</div>
      )}
    </div>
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
