import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'

import { accent, errorInk, ink, inkDim, inkFaint, inkMuted, line, surface, withAlpha } from '../../lib/colors'
import { asSet, type ModelInput } from '../../model/model'
import { type TargetProfile } from '../../model/target'
import type { Carry } from '../../model/shift'
import { parseQ, sub } from '../../model/trace'
import { FONT, panelBox, selectedControl, shiftHintSize } from '../../styles'
import { Popup } from '../Popup'

// the panel authors reprice only; drops and adds are made on the chart itself
export type ShiftKind = 'reprice'

// exact rationals for w and each fⱼ
const addInput: CSSProperties = {
  background: surface,
  color: ink,
  border: `1px solid ${line}`,
  padding: '2px 4px',
  fontFamily: 'inherit',
  fontSize: `${FONT.tiny}px`,
  width: '38px',
}
const addButton: CSSProperties = {
  background: surface,
  color: ink,
  border: `1px solid ${line}`,
  padding: '2px 8px',
  fontFamily: 'inherit',
  fontSize: `${FONT.tiny}px`,
  cursor: 'pointer',
}

// the accented "apply" button that commits a staged reprice
const applyButton: CSSProperties = { ...addButton, borderColor: accent }

// the reprice body, stacked under the chart
const shiftSection: CSSProperties = {
  marginTop: '8px',
  display: 'flex',
  flexDirection: 'column',
  gap: '6px',
}
const shiftRow: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: '6px',
  flexWrap: 'wrap',
}
const shiftHint: CSSProperties = { fontSize: `${shiftHintSize}px`, color: inkMuted }

// worlds as circles linked to their nearest counterparts by d over f.
// vanish, absorb, or add a world; ω* can only be absorbed into
const HEIGHT = 230

// circle radius clamps, so a near-zero world stays big enough to grab and a
// heavy one never swallows the view; area tracks p(ω) between them
const R_MIN = 13
const R_MAX = 32

// gesture thresholds: a small move is still a click; a larger one is a drag;
// circles must overlap this far for a drop to count as an absorb
const MOVE_THRESHOLD = 7
const TOUCH_PAD = 2

// fraction of the remaining gap a circle closes toward its resting spot each
// frame — small, so rearrangement between models is a slow glide, not a jump.
// below this distance a circle is treated as settled and the loop can rest
const EASE = 0.07
const SETTLE = 0.4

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

// a world being authored: anchor, preview spot, mass w, f, and per agent
// whether it joins one of their cells or stands alone
interface AddDraft {
  px: number
  py: number
  cx: number
  cy: number
  mass: string
  target: string[]
  join: (string | null)[]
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
  x1: number
  y1: number
  x2: number
  y2: number
  alpha: number
  // the dragged world's own links glow; the one over its absorb target glows most
  dragged: boolean
  active: boolean
}

const dist = (ax: number, ay: number, bx: number, by: number) => Math.hypot(ax - bx, ay - by)
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))

// ground-shift editor, authored at a segment's terminal stable round (awareness
// / reverse bayesianism). worlds vanish, absorb or are added on the chart; the
// reprice mode and its apply sit in the corner. the frame rings accent while a
// shift is available
export function ShiftPanel(props: {
  model: ModelInput
  width: number
  // one label list per world, in `model.worlds` order
  neighbors: string[][]
  onDrop: (label: string, carry: Carry) => string | null
  // how each fⱼ is entered when adding a world
  targetProfile: TargetProfile
  addLabel: string
  // add a world at mass w and f, joining the given cell per agent (null is a
  // singleton)
  onAdd: (mass: string, target: string[], join: (string | null)[]) => string | null
  available: boolean
  kind: ShiftKind | null
  onSelectKind: (kind: ShiftKind | null) => void
  reprice: string[]
  onChangeReprice: (index: number, value: string) => void
  onResetReprice: () => void
  onApply: () => void
  error: string | null
}) {
  const W = Math.max(props.width, 240)
  const {
    model,
    neighbors,
    onDrop,
    targetProfile,
    addLabel,
    onAdd,
    available,
    kind,
    onSelectKind,
    reprice,
    onChangeReprice,
    onResetReprice,
    onApply,
    error,
  } = props
  const trueWorld = model.true_world

  const nodesRef = useRef<Map<string, Node>>(new Map())
  const adjacencyRef = useRef<Map<string, Set<string>>>(new Map())
  const gestureRef = useRef<Gesture | null>(null)
  const committedRef = useRef(false)
  const mountedRef = useRef(false)
  const svgRef = useRef<SVGSVGElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const inputsRef = useRef({ trueWorld, onDrop })
  const [view, setView] = useState<{ nodes: NodeView[]; links: LinkView[] }>({ nodes: [], links: [] })
  const [dropError, setDropError] = useState<string | null>(null)
  // the vanish menu for the right-clicked world
  const [menu, setMenu] = useState<{ label: string; x: number; y: number } | null>(null)
  const [add, setAdd] = useState<AddDraft | null>(null)
  const [addError, setAddError] = useState<string | null>(null)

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
          x1: na.x,
          y1: na.y,
          x2: nb.x,
          y2: nb.y,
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

  // resting spots from each world's prior and its place on the ring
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

  // the staged w, on the same area scale as the resting circles
  const previewRadius = (mass: string) => {
    const m = parseQ(mass) || 0
    const priors = model.worlds.map((_, i) => parseQ(model.prior[i]))
    const pMax = Math.max(...priors, 1e-9)
    return R_MIN + (R_MAX - R_MIN) * Math.sqrt(Math.max(m, 0) / pMax)
  }

  const setCoord = (j: number, v: string) =>
    setAdd((d) => (d ? { ...d, target: d.target.map((t, i) => (i === j ? v : t)) } : d))

  const setJoin = (a: number, v: string | null) =>
    setAdd((d) => (d ? { ...d, join: d.join.map((j, i) => (i === a ? v : j)) } : d))

  const commitAdd = () => {
    if (!add) return
    const err = onAdd(add.mass.trim(), add.target.map((t) => t.trim()), add.join)
    if (err) setAddError(err)
    else {
      setAdd(null)
      setAddError(null)
    }
  }

  // ω* has no vanish
  const onContextMenu = (label: string) => (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (label === inputsRef.current.trueWorld || committedRef.current) return
    if (!nodesRef.current.has(label)) return
    const rect = containerRef.current!.getBoundingClientRect()
    setAdd(null)
    setMenu({ label, x: e.clientX - rect.left, y: e.clientY - rect.top })
  }

  // a new world starts at mass 1/5, each fⱼ at its range's low, a singleton to
  // every agent
  const onAddContextMenu = (e: React.MouseEvent) => {
    e.preventDefault()
    setMenu(null)
    const box = containerRef.current!.getBoundingClientRect()
    const svgRect = svgRef.current!.getBoundingClientRect()
    setAdd({
      px: e.clientX - box.left,
      py: e.clientY - box.top,
      cx: ((e.clientX - svgRect.left) * W) / svgRect.width,
      cy: ((e.clientY - svgRect.top) * HEIGHT) / svgRect.height,
      mass: '1/5',
      target: targetProfile.coords.map((c) => c.range.loLabel),
      join: model.partitions.map(() => null),
    })
    setAddError(null)
  }

  const onPointerDown = (label: string) => (e: React.PointerEvent) => {
    if (e.button !== 0) return
    setMenu(null)
    setAdd(null)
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
    // only a drag can absorb
    if (!g.moved) return
    const target = neighborUnder(nodesRef.current, adjacencyRef.current, g.label)
    if (target) commit(g.label, 'absorb')
    // a miss eases the circle back to its resting spot
    ensureLoop()
  }

  return (
    // the box hugs the chart's own width, so the drop surface stays compact
    // rather than stretching across the column; a green frame marks a round
    // where a shift is available
    <div
      ref={containerRef}
      style={{
        ...panelBox,
        width: W,
        boxSizing: 'content-box',
        position: 'relative',
        borderColor: available ? accent : line,
      }}
    >
      <div style={{ fontSize: `${FONT.small}px`, color: ink, marginBottom: '4px' }}>
        ground shift
      </div>
      <div style={{ fontSize: `${FONT.tiny}px`, color: inkDim, marginBottom: '6px' }}>
        right-click a world to vanish (p renormalizes over the rest); drag it onto its nearest by f
        to merge (its mass flows there); right-click empty space to add a world. &omega;* cannot
        be dropped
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
        onContextMenu={onAddContextMenu}
      >
        {view.links.map((l) => (
          <line
            key={l.key}
            x1={l.x1}
            y1={l.y1}
            x2={l.x2}
            y2={l.y2}
            stroke={l.active ? accent : l.dragged ? '#ffffff' : inkDim}
            strokeOpacity={(l.active ? 0.7 : l.dragged ? 0.5 : 0.3) * l.alpha}
            strokeWidth={l.active ? 2 : l.dragged ? 1.5 : 1}
          />
        ))}
        {view.nodes.map((node) => {
          // fill deepens with size; ω* is solid because it is fixed
          const shade = 0.1 + (0.24 * (node.r - R_MIN)) / (R_MAX - R_MIN) + (node.isTrue ? 0.22 : 0)
          return (
            <g
              key={node.label}
              onPointerDown={onPointerDown(node.label)}
              onContextMenu={onContextMenu(node.label)}
              style={{ cursor: node.isTrue ? 'default' : 'pointer' }}
            >
              <circle
                cx={node.x}
                cy={node.y}
                r={node.r}
                fill={withAlpha(ink, Math.max(0, shade) * node.alpha)}
                stroke={node.isHovered ? accent : node.isTrue ? ink : inkDim}
                strokeOpacity={(node.isTrue ? 1 : 0.65) * node.alpha}
                strokeWidth={node.isHovered ? 2 : 1.5}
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
        {add && (
          // the staged world, dashed until it is committed
          <g style={{ pointerEvents: 'none' }}>
            <circle
              cx={add.cx}
              cy={add.cy}
              r={previewRadius(add.mass)}
              fill={withAlpha(ink, 0.08)}
              stroke={accent}
              strokeDasharray="4 3"
              strokeWidth={1.5}
            />
            <text
              x={add.cx}
              y={add.cy + 4}
              textAnchor="middle"
              fontSize={FONT.small}
              fill={withAlpha(ink, 0.8)}
            >
              {addLabel}
            </text>
          </g>
        )}
      </svg>
      {menu && model.worlds.includes(menu.label) && (
        <Popup anchor={{ x: menu.x, y: menu.y }} onDismiss={() => setMenu(null)} style={{ padding: '2px' }}>
          <button
            type="button"
            onClick={() => {
              commit(menu.label, 'vanish')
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
            vanish
          </button>
        </Popup>
      )}
      {add && (
        <Popup
          anchor={{ x: add.px, y: add.py }}
          onDismiss={() => {
            setAdd(null)
            setAddError(null)
          }}
          style={{
            padding: '6px',
            display: 'flex',
            flexDirection: 'column',
            gap: '6px',
            whiteSpace: 'nowrap',
          }}
        >
          <div style={{ color: ink }}>add world {addLabel}</div>
          <div style={{ display: 'flex', gap: '16px' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span style={{ color: inkDim }}>&omega;</span>
                <input
                  type="text"
                  value={add.mass}
                  onChange={(e) => setAdd((d) => (d ? { ...d, mass: e.target.value } : d))}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') commitAdd()
                  }}
                  style={addInput}
                />
              </label>
              {targetProfile.coords.map((c, j) => (
                <label key={j} style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <span style={{ color: inkDim }}>f{sub(j + 1)}</span>
                  {c.reading.kind === 'indicator' ? (
                    // an indicator coordinate is a plain 0 / 1 choice
                    <span style={{ display: 'inline-flex', gap: '4px' }}>
                      {['0', '1'].map((v) => (
                        <button
                          key={v}
                          type="button"
                          onClick={() => setCoord(j, v)}
                          style={{
                            ...addButton,
                            ...(add.target[j] === v ? selectedControl('center') : {}),
                          }}
                        >
                          {v}
                        </button>
                      ))}
                    </span>
                  ) : (
                    <>
                      <input
                        type="text"
                        value={add.target[j]}
                        onChange={(e) => setCoord(j, e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') commitAdd()
                        }}
                        style={addInput}
                      />
                      <span style={{ color: inkFaint }}>
                        [{c.range.loLabel}, {c.range.hiLabel}]
                      </span>
                    </>
                  )}
                </label>
              ))}
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              {model.partitions.map((partition, a) => (
                <label key={a} style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <span style={{ color: inkDim }}>agent {a + 1}</span>
                  <select
                    value={add.join[a] ?? ''}
                    onChange={(e) => setJoin(a, e.target.value === '' ? null : e.target.value)}
                    style={{ ...addInput, width: '124px' }}
                  >
                    <option value="">singleton</option>
                    {partition.map((cell, ci) => (
                      <option key={ci} value={cell[0]}>
                        join {asSet(cell)}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
          </div>
          <div style={{ display: 'flex', gap: '6px', justifyContent: 'flex-end' }}>
            <button
              type="button"
              onClick={() => {
                setAdd(null)
                setAddError(null)
              }}
              style={addButton}
            >
              cancel
            </button>
            <button type="button" onClick={commitAdd} style={{ ...addButton, borderColor: accent }}>
              add
            </button>
          </div>
          {addError && <div style={{ color: errorInk }}>{addError}</div>}
        </Popup>
      )}
      {dropError && (
        <div style={{ marginTop: '6px', fontSize: `${FONT.tiny}px`, color: errorInk }}>{dropError}</div>
      )}

      {/* reprice body: a typed exact p(ω) per world, applied over the shared
          prior, resetting Sₜ = Ω */}
      {kind === 'reprice' && (
        <div style={shiftSection}>
          <div style={shiftRow}>
            <span style={shiftHint}>type an exact p(&omega;) per world — they must sum to 1</span>
            <span style={{ display: 'inline-flex', gap: '4px', marginLeft: 'auto' }}>
              <button type="button" onClick={onResetReprice} style={addButton}>
                reset
              </button>
              <button type="button" onClick={onApply} style={applyButton}>
                apply
              </button>
            </span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
            {model.worlds.map((w, i) => (
              <label
                key={w}
                style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: `${FONT.tiny}px` }}
              >
                <span style={{ width: '20px', textAlign: 'right', color: w === trueWorld ? ink : inkDim }}>
                  {w}
                  {w === trueWorld ? '*' : ''}
                </span>
                <input
                  type="text"
                  aria-label={`prior for world ${w}`}
                  value={reprice[i] ?? ''}
                  onChange={(e) => onChangeReprice(i, e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') onApply()
                  }}
                  style={{ ...addInput, width: '60px', textAlign: 'right' }}
                />
              </label>
            ))}
          </div>
          <div style={shiftHint}>p is shared across agents and resets Sₜ = &Omega;</div>
        </div>
      )}

      {error && (
        <div style={{ marginTop: '6px', fontSize: `${FONT.tiny}px`, color: errorInk }}>
          {error}
        </div>
      )}

      {/* reprice mode toggle, in the panel's bottom-right corner */}
      <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '8px' }}>
        <button
          type="button"
          onClick={() => onSelectKind(kind === 'reprice' ? null : 'reprice')}
          style={{ ...addButton, ...(kind === 'reprice' ? selectedControl('center') : {}) }}
        >
          reprice
        </button>
      </div>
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
