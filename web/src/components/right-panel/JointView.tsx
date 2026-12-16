import { agentColor, event, ink, inkFaint, inkMuted, withAlpha } from '../../colors'
import type { CoordProfile } from '../../model'
import { parseQ, sub, type Round } from '../../trace'
import { FONT } from '../../styles'

// the joint view of a vector target f: Ω → ℚᵏ: the agents' posteriors read
// together across coordinates, agreement the single point every agent lands on.
// invented for this project; the per-coordinate charts stay the faithful view.
// each coordinate is a real axis, so the scene is genuine 3d:
//   k = 2 — the (f₁, f₂) floor with the round as height, the spread descending
//           onto the agreed point like a basin
//   k = 3 — the (f₁, f₂, f₃) cube, the paths converging onto the agreed point
//   k ≥ 4 — parallel coordinates, agreement = the polylines coinciding
export function JointView(props: {
  rounds: Round[]
  roundIndex: number
  coords: CoordProfile[]
}) {
  const k = props.coords.length
  if (k === 2) return <Funnel {...props} />
  if (k === 3) return <Cube {...props} />
  return <ParallelCoords {...props} />
}

const q = (r: Round, agent: number, coord: number) => parseQ(r.posteriors[agent][coord])

// a coordinate value rescaled into [0, 1] by its own span, so each axis fills
// the unit cube
const norm = (cp: CoordProfile, v: number) => {
  const { lo, hi } = cp.range
  return hi === lo ? 0.5 : (v - lo) / (hi - lo)
}

// a coordinate's caption fⱼ
function coordLabel(j: number): string {
  return `f${sub(j + 1)}`
}

// fixed isometric projection of a unit-cube point to the svg plane: x and y
// span the floor, z rises
const COS30 = Math.cos(Math.PI / 6)
const SIN30 = Math.sin(Math.PI / 6)
const UNIT = 130 // pixels per unit edge
function project(x: number, y: number, z: number): [number, number] {
  return [(x - y) * COS30 * UNIT, ((x + y) * SIN30 - z) * UNIT]
}

// the viewbox enclosing every point, padded for the axis labels
function fitBox(points: [number, number][], pad: number) {
  const xs = points.map((p) => p[0])
  const ys = points.map((p) => p[1])
  const minX = Math.min(...xs) - pad
  const minY = Math.min(...ys) - pad
  const width = Math.max(...xs) - Math.min(...xs) + 2 * pad
  const height = Math.max(...ys) - Math.min(...ys) + 2 * pad
  return { viewBox: `${minX} ${minY} ${width} ${height}`, width, height }
}

// the eight unit-cube corners, bounding every interior point
const CORNERS: [number, number, number][] = [0, 1].flatMap((x) =>
  [0, 1].flatMap((y) => [0, 1].map((z): [number, number, number] => [x, y, z])),
)

const xy = (p: [number, number]) => `${p[0]},${p[1]}`
const poly = (ps: [number, number][]) => ps.map(xy).join(' ')

// the (f₁, f₂) floor with the round as height: each round's spread is a loop,
// the levels stacking from round 0 down to the agreed point on the floor — a
// funnel narrowing as Sₜ narrows
function Funnel(props: {
  rounds: Round[]
  roundIndex: number
  coords: CoordProfile[]
}) {
  const { rounds, roundIndex, coords } = props
  const numAgents = rounds[0].posteriors.length
  const [cx, cy] = coords
  const last = rounds.length - 1

  // round 0 highest, the final round on the floor
  const heightOf = (i: number) => (last === 0 ? 0 : (last - i) / last)
  const at = (i: number, agent: number) =>
    project(norm(cx, q(rounds[i], agent, 0)), norm(cy, q(rounds[i], agent, 1)), heightOf(i))
  // the agents' loop at one round level, every agent in index order
  const levelLoop = (i: number) => Array.from({ length: numAgents }, (_, a) => at(i, a))

  const o = project(0, 0, 0)
  const x1 = project(1, 0, 0)
  const y1 = project(0, 1, 0)
  const xy1 = project(1, 1, 0)
  const zTop = project(0, 0, 1)
  const agreed = project(norm(cx, q(rounds[last], 0, 0)), norm(cy, q(rounds[last], 0, 1)), 0)

  const { viewBox, width, height } = fitBox(CORNERS.map((c) => project(...c)), 40)

  return (
    <div>
      <svg width={width} height={height} viewBox={viewBox}>
        {/* the (f₁, f₂) floor and a light grid across it */}
        <polygon points={poly([o, x1, xy1, y1])} fill={withAlpha(inkMuted, 0.05)} stroke="none" />
        {[0.5].flatMap((t) => [
          <line key={`gx${t}`} x1={project(t, 0, 0)[0]} y1={project(t, 0, 0)[1]} x2={project(t, 1, 0)[0]} y2={project(t, 1, 0)[1]} stroke={inkFaint} strokeWidth={0.5} />,
          <line key={`gy${t}`} x1={project(0, t, 0)[0]} y1={project(0, t, 0)[1]} x2={project(1, t, 0)[0]} y2={project(1, t, 0)[1]} stroke={inkFaint} strokeWidth={0.5} />,
        ])}

        {/* the two floor axes and the round rising from the back corner */}
        <line x1={o[0]} y1={o[1]} x2={x1[0]} y2={x1[1]} stroke={ink} />
        <line x1={o[0]} y1={o[1]} x2={y1[0]} y2={y1[1]} stroke={ink} />
        <line x1={o[0]} y1={o[1]} x2={zTop[0]} y2={zTop[1]} stroke={inkMuted} strokeDasharray="2 3" />
        <text x={x1[0]} y={x1[1] + 14} fontSize={FONT.tiny} textAnchor="middle" fill={ink}>
          {coordLabel(0)}
        </text>
        <text x={y1[0] - 4} y={y1[1] + 10} fontSize={FONT.tiny} textAnchor="end" fill={ink}>
          {coordLabel(1)}
        </text>
        <text x={zTop[0] - 4} y={zTop[1]} fontSize={FONT.tiny} textAnchor="end" fill={inkMuted}>
          r0
        </text>

        {/* the stacked spread loops, narrowing from round 0 down to the floor */}
        {rounds.map((_, i) => (
          <polygon
            key={`level-${i}`}
            points={poly(levelLoop(i))}
            fill={i === roundIndex ? withAlpha(ink, 0.08) : 'none'}
            stroke={withAlpha(i === roundIndex ? ink : inkMuted, i === roundIndex ? 0.7 : 0.4)}
            strokeWidth={i === roundIndex ? 1 : 0.5}
          />
        ))}

        {/* the agreed point the funnel closes onto */}
        <circle cx={agreed[0]} cy={agreed[1]} r={6} fill="none" stroke={inkMuted} strokeDasharray="2 2" />

        {/* each agent's descent, its current-round position a solid dot */}
        {Array.from({ length: numAgents }, (_, agent) => {
          const hue = agentColor(agent, numAgents)
          const path = rounds.map((_, i) => at(i, agent))
          const cur = at(roundIndex, agent)
          return (
            <g key={agent}>
              <polyline points={poly(path)} fill="none" stroke={hue} strokeWidth={1.5} strokeOpacity={0.35} />
              <circle cx={cur[0]} cy={cur[1]} r={3.5} fill={hue} />
            </g>
          )
        })}
      </svg>
      <div style={{ fontSize: `${FONT.small}px`, color: withAlpha(ink, 0.85) }}>
        the <span style={{ color: event }}>f</span> spread descending onto the agreed point
      </div>
    </div>
  )
}

// the (f₁, f₂, f₃) cube: each agent's joint posterior a point, its path over
// the rounds a faint polyline, the agreed point every path closes onto a ring
function Cube(props: {
  rounds: Round[]
  roundIndex: number
  coords: CoordProfile[]
}) {
  const { rounds, roundIndex, coords } = props
  const numAgents = rounds[0].posteriors.length
  const last = rounds.length - 1
  const at = (i: number, agent: number) =>
    project(
      norm(coords[0], q(rounds[i], agent, 0)),
      norm(coords[1], q(rounds[i], agent, 1)),
      norm(coords[2], q(rounds[i], agent, 2)),
    )

  const o = project(0, 0, 0)
  const ends: [number, number][] = [project(1, 0, 0), project(0, 1, 0), project(0, 0, 1)]
  // the cube edges behind the data
  const edges = CORNERS.flatMap((a, i) =>
    CORNERS.slice(i + 1)
      .filter((b) => a.reduce((n, v, k) => n + (v === b[k] ? 0 : 1), 0) === 1)
      .map((b): [[number, number, number], [number, number, number]] => [a, b]),
  )
  const agreed = at(last, 0)

  const { viewBox, width, height } = fitBox(CORNERS.map((c) => project(...c)), 40)

  return (
    <div>
      <svg width={width} height={height} viewBox={viewBox}>
        {/* the cube frame, faint */}
        {edges.map(([a, b], i) => {
          const pa = project(...a)
          const pb = project(...b)
          return <line key={i} x1={pa[0]} y1={pa[1]} x2={pb[0]} y2={pb[1]} stroke={inkFaint} strokeWidth={0.5} />
        })}

        {/* the three axes f₁, f₂, f₃ from the origin, each labelled at its end */}
        {ends.map((e, j) => (
          <g key={j}>
            <line x1={o[0]} y1={o[1]} x2={e[0]} y2={e[1]} stroke={ink} />
            <text x={e[0]} y={e[1] + (j === 2 ? 0 : 12)} fontSize={FONT.tiny} textAnchor={j === 1 ? 'end' : 'middle'} fill={ink}>
              {coordLabel(j)}
            </text>
          </g>
        ))}

        {/* the agreed point every path closes onto */}
        <circle cx={agreed[0]} cy={agreed[1]} r={6} fill="none" stroke={inkMuted} strokeDasharray="2 2" />

        {/* each agent's path across the rounds, its current position a solid dot */}
        {Array.from({ length: numAgents }, (_, agent) => {
          const hue = agentColor(agent, numAgents)
          const path = rounds.map((_, i) => at(i, agent))
          const cur = at(roundIndex, agent)
          return (
            <g key={agent}>
              <polyline points={poly(path)} fill="none" stroke={hue} strokeWidth={1.5} strokeOpacity={0.35} />
              <circle cx={cur[0]} cy={cur[1]} r={3.5} fill={hue} />
            </g>
          )
        })}
      </svg>
      <div style={{ fontSize: `${FONT.small}px`, color: withAlpha(ink, 0.85) }}>
        the joint <span style={{ color: event }}>f</span> converging in (f{sub(1)}, f{sub(2)}, f{sub(3)})
      </div>
    </div>
  )
}

// parallel coordinates for arity ≥ 4: one vertical axis per coordinate fⱼ,
// each agent a polyline across them at the current round — they agree when the
// polylines coincide. a faint dashed line marks the run's agreed values
function ParallelCoords(props: {
  rounds: Round[]
  roundIndex: number
  coords: CoordProfile[]
}) {
  const { rounds, roundIndex, coords } = props
  const numAgents = rounds[0].posteriors.length
  const k = coords.length
  const w = 300
  const h = 200
  const pad = 28
  const axisX = (j: number) => pad + (j / (k - 1)) * (w - 2 * pad)
  const yFor = (j: number, v: number) => {
    const { lo, hi } = coords[j].range
    return h - pad - ((v - lo) / (hi - lo || 1)) * (h - 2 * pad)
  }
  const round = rounds[roundIndex]
  const last = rounds[rounds.length - 1]
  const polyOf = (r: Round, agent: number) =>
    coords.map((_, j) => `${axisX(j)},${yFor(j, q(r, agent, j))}`).join(' ')

  return (
    <div>
      <svg width={w} height={h} style={{ border: `1px solid ${inkMuted}` }}>
        {/* one vertical axis per coordinate, labelled fⱼ with its range ends */}
        {coords.map((cp, j) => (
          <g key={j}>
            <line x1={axisX(j)} y1={pad} x2={axisX(j)} y2={h - pad} stroke={ink} strokeOpacity={0.5} />
            <text x={axisX(j)} y={pad - 6} fontSize={FONT.tiny} textAnchor="middle" fill={ink}>
              {coordLabel(j)}
            </text>
            <text x={axisX(j)} y={h - pad + 11} fontSize={FONT.tiny} textAnchor="middle" fill={inkMuted}>
              {cp.range.loLabel}
            </text>
            <text x={axisX(j)} y={pad + 4} fontSize={FONT.tiny} textAnchor="middle" fill={inkMuted}>
              {cp.range.hiLabel}
            </text>
          </g>
        ))}

        {/* the run's agreed values, the target the agents converge onto */}
        <polyline points={polyOf(last, 0)} fill="none" stroke={inkMuted} strokeWidth={1.5} strokeDasharray="2 2" />

        {Array.from({ length: numAgents }, (_, agent) => (
          <polyline
            key={agent}
            points={polyOf(round, agent)}
            fill="none"
            stroke={agentColor(agent, numAgents)}
            strokeWidth={2}
            strokeOpacity={0.85}
          />
        ))}
      </svg>
      <div style={{ fontSize: `${FONT.small}px`, width: w, color: withAlpha(ink, 0.85) }}>
        joint posterior at this round
      </div>
    </div>
  )
}
