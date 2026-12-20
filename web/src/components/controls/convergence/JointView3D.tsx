import type { ReactNode } from 'react'
import { Canvas } from '@react-three/fiber'
import { Html, Line, OrbitControls } from '@react-three/drei'

import { agentColor, event, ink, inkFaint, inkMuted, withAlpha } from '../../../lib/colors'
import type { CoordProfile } from '../../../model/target'
import { parseQ, sub, type Round } from '../../../model/trace'
import { FONT } from '../../../styles'

// the lit, orbit-rotatable joint view for k = 2 and k = 3, split into its own
// chunk so three.js loads only when a vector run opens it

type Vec3 = [number, number, number]

const q = (r: Round, agent: number, coord: number) => parseQ(r.posteriors[agent][coord])

// a coordinate rescaled into [0, 1] by its own span, filling the unit cube
const norm = (cp: CoordProfile, v: number) => {
  const { lo, hi } = cp.range
  return hi === lo ? 0.5 : (v - lo) / (hi - lo)
}

// recentre [0, 1] onto [-½, ½] so the scene orbits about its middle
const mid = (v: number): number => v - 0.5

// a coordinate's caption fⱼ
function coordLabel(j: number): string {
  return `f${sub(j + 1)}`
}

// the eight unit-cube corners (centred), bounding every interior point
const CORNERS: Vec3[] = [-0.5, 0.5].flatMap((x) =>
  [-0.5, 0.5].flatMap((y) => [-0.5, 0.5].map((z): Vec3 => [x, y, z])),
)

// the cube edges: corner pairs that differ in exactly one axis
const EDGES: [Vec3, Vec3][] = CORNERS.flatMap((a, i) =>
  CORNERS.slice(i + 1)
    .filter((b) => a.reduce((n, v, k) => n + (v === b[k] ? 0 : 1), 0) === 1)
    .map((b): [Vec3, Vec3] => [a, b]),
)

export default function JointView3D(props: {
  rounds: Round[]
  roundIndex: number
  coords: CoordProfile[]
  agents?: number[]
}) {
  return props.coords.length === 2 ? <Funnel {...props} /> : <Cube {...props} />
}

// the stage: soft lighting, drag to rotate, scroll to zoom
function Stage(props: { caption: ReactNode; children: ReactNode }) {
  return (
    <div>
      <div style={{ position: 'relative', width: '100%', height: 230, cursor: 'grab' }}>
        <Canvas flat dpr={[1, 2]} camera={{ position: [1.7, 1.3, 1.7], fov: 42 }} style={{ background: 'transparent' }}>
          <ambientLight intensity={0.85} />
          <directionalLight position={[3, 4, 2]} intensity={1.1} />
          {props.children}
          <OrbitControls enablePan={false} enableDamping minDistance={1.4} maxDistance={4} />
        </Canvas>
      </div>
      <div style={{ fontSize: `${FONT.small}px`, color: withAlpha(ink, 0.85) }}>{props.caption}</div>
    </div>
  )
}

// a caption pinned to a point in the scene
function Label(props: { at: Vec3; children: ReactNode; color?: string }) {
  return (
    <Html
      position={props.at}
      center
      style={{
        pointerEvents: 'none',
        fontFamily: 'inherit',
        fontSize: `${FONT.tiny}px`,
        color: props.color ?? ink,
        whiteSpace: 'nowrap',
      }}
    >
      {props.children}
    </Html>
  )
}

// an agent's joint posterior at the current round, a lit sphere in its hue
function AgentDot(props: { at: Vec3; hue: string }) {
  return (
    <mesh position={props.at}>
      <sphereGeometry args={[0.032, 24, 24]} />
      <meshStandardMaterial color={props.hue} roughness={0.45} metalness={0.1} />
    </mesh>
  )
}

// the agreed point every path closes onto, an open wireframe sphere
function Agreed(props: { at: Vec3 }) {
  return (
    <mesh position={props.at}>
      <sphereGeometry args={[0.05, 16, 12]} />
      <meshBasicMaterial color={inkMuted} wireframe transparent opacity={0.6} />
    </mesh>
  )
}

// the (f₁, f₂) floor with the round as height: the spread descends onto the
// agreed point on the floor, a funnel narrowing as Sₜ narrows
function Funnel(props: {
  rounds: Round[]
  roundIndex: number
  coords: CoordProfile[]
  agents?: number[]
}) {
  const { rounds, roundIndex, coords } = props
  const numAgents = rounds[0].posteriors.length
  const drawn = props.agents ?? Array.from({ length: numAgents }, (_, a) => a)
  const [cx, cz] = coords
  const last = rounds.length - 1

  // round 0 at the top, the final round on the floor
  const heightOf = (i: number) => (last === 0 ? -0.5 : 0.5 - i / last)
  const at = (i: number, agent: number): Vec3 => [
    mid(norm(cx, q(rounds[i], agent, 0))),
    heightOf(i),
    mid(norm(cz, q(rounds[i], agent, 1))),
  ]
  const floor = -0.5
  const agreed: Vec3 = [mid(norm(cx, q(rounds[last], 0, 0))), floor, mid(norm(cz, q(rounds[last], 0, 1)))]

  const origin: Vec3 = [-0.5, floor, -0.5]
  const xEnd: Vec3 = [0.5, floor, -0.5]
  const zEnd: Vec3 = [-0.5, floor, 0.5]
  const yEnd: Vec3 = [-0.5, 0.5, -0.5]
  const curLoop = drawn.map((a) => at(roundIndex, a))

  return (
    <Stage
      caption={
        <>
          the <span style={{ color: event }}>f</span> spread descending onto the agreed point
        </>
      }
    >
      {/* the (f₁, f₂) floor and a faint centre cross */}
      <mesh position={[0, floor, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial color={inkMuted} transparent opacity={0.06} side={2} />
      </mesh>
      <Line points={[[-0.5, floor, 0], [0.5, floor, 0]]} color={inkFaint} lineWidth={0.5} />
      <Line points={[[0, floor, -0.5], [0, floor, 0.5]]} color={inkFaint} lineWidth={0.5} />

      {/* the two floor axes and the round rising from the back corner */}
      <Line points={[origin, xEnd]} color={ink} lineWidth={1} />
      <Line points={[origin, zEnd]} color={ink} lineWidth={1} />
      <Line points={[origin, yEnd]} color={inkMuted} lineWidth={0.75} />
      <Label at={xEnd} color={ink}>{coordLabel(0)}</Label>
      <Label at={zEnd} color={ink}>{coordLabel(1)}</Label>
      <Label at={yEnd} color={inkMuted}>r0</Label>

      <Agreed at={agreed} />

      {/* the current round's spread, a loop over the drawn agents */}
      {curLoop.length > 1 && <Line points={[...curLoop, curLoop[0]]} color={withAlpha(ink, 0.6)} lineWidth={1} />}

      {/* each drawn agent's descent and its current-round position */}
      {drawn.map((agent) => {
        const hue = agentColor(agent, numAgents)
        const path = rounds.map((_, i) => at(i, agent))
        return (
          <group key={agent}>
            {path.length > 1 && <Line points={path} color={hue} lineWidth={1.5} transparent opacity={0.4} />}
            <AgentDot at={at(roundIndex, agent)} hue={hue} />
          </group>
        )
      })}
    </Stage>
  )
}

// the (f₁, f₂, f₃) cube: each joint posterior a point, its path over the rounds
// a faint line, converging on the agreed point
function Cube(props: {
  rounds: Round[]
  roundIndex: number
  coords: CoordProfile[]
  agents?: number[]
}) {
  const { rounds, roundIndex, coords } = props
  const numAgents = rounds[0].posteriors.length
  const drawn = props.agents ?? Array.from({ length: numAgents }, (_, a) => a)
  const last = rounds.length - 1
  const at = (i: number, agent: number): Vec3 => [
    mid(norm(coords[0], q(rounds[i], agent, 0))),
    mid(norm(coords[1], q(rounds[i], agent, 1))),
    mid(norm(coords[2], q(rounds[i], agent, 2))),
  ]

  const origin: Vec3 = [-0.5, -0.5, -0.5]
  const axisEnds: Vec3[] = [[0.5, -0.5, -0.5], [-0.5, 0.5, -0.5], [-0.5, -0.5, 0.5]]
  const agreed = at(last, 0)
  const curLoop = drawn.map((a) => at(roundIndex, a))

  return (
    <Stage
      caption={
        <>
          the joint <span style={{ color: event }}>f</span> converging in (f{sub(1)}, f{sub(2)}, f{sub(3)})
        </>
      }
    >
      {/* the cube frame, faint */}
      {EDGES.map(([a, b], i) => (
        <Line key={i} points={[a, b]} color={inkFaint} lineWidth={0.5} />
      ))}

      {/* the three axes from the origin corner, labelled */}
      {axisEnds.map((e, j) => (
        <group key={j}>
          <Line points={[origin, e]} color={ink} lineWidth={1} />
          <Label at={e} color={ink}>{coordLabel(j)}</Label>
        </group>
      ))}

      <Agreed at={agreed} />

      {/* the current round's spread, a loop over the drawn agents */}
      {curLoop.length > 1 && <Line points={[...curLoop, curLoop[0]]} color={withAlpha(ink, 0.6)} lineWidth={1} />}

      {/* each drawn agent's path across the rounds and its current position */}
      {drawn.map((agent) => {
        const hue = agentColor(agent, numAgents)
        const path = rounds.map((_, i) => at(i, agent))
        return (
          <group key={agent}>
            {path.length > 1 && <Line points={path} color={hue} lineWidth={1.5} transparent opacity={0.4} />}
            <AgentDot at={at(roundIndex, agent)} hue={hue} />
          </group>
        )
      })}
    </Stage>
  )
}
