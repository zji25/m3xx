import { asSet } from '../../model/model'
import type { CoordProfile } from '../../model/target'
import { formatVector, sameVector, type Q, type Tree, type TreeLevel } from '../../model/trace'
import {
  ink,
  inkDim,
  inkFaint,
  inkMuted,
  line,
  surface,
  surfaceState,
} from '../../theme/colors'
import { FONT, agentTagPad } from '../../theme/styles'
import { valueInk } from '../../theme/tint'
import { AgentTag } from '../../ui/AgentTag'
import { rowGeom } from './convergence/chart'

const sidePad = 10
// a character's width in the monospace font, as a share of its size
const charWidth = 0.6

// what was announced on the way to a node, in words
function nodeTitle({ speaker }: TreeLevel, worlds: string[], value: Q[]): string {
  if (speaker === null) return asSet(worlds)
  const says = value.length === 0 ? 'is silent' : `says ${formatVector(value)}`
  return `${asSet(worlds)}: agent ${speaker + 1} ${says}`
}

// every world's run at once: a column per world, a row per round, and a bar
// over the worlds whose announcements have matched so far. each leaf carries
// the value of fⱼ its run settles on
export function RunTree(props: {
  tree: Tree
  round: number
  profile: CoordProfile
  coord: number
  // ω*, whose path is the run that happens, or null for a viewer who does not
  // know it
  trueWorld: string | null
}) {
  const { tree, round, profile, coord, trueWorld } = props
  const { levels, settled } = tree
  const last = levels.length - 1

  // the leaves read in order put the worlds of every node side by side
  const order = levels[last].nodes.flatMap((node) => node.worlds)
  const columnOf = new Map(order.map((world, i) => [world, i]))
  // narrower once many worlds share the tree
  const colW = Math.max(30, Math.min(48, 470 / order.length))
  const w = order.length * colW + 2 * sidePad
  const centerOf = (world: string) => sidePad + (columnOf.get(world)! + 0.5) * colW

  const { h, yFor } = rowGeom(levels.length)
  const spacing = last > 0 ? yFor(0) - yFor(1) : h
  const barH = Math.min(18, spacing * 0.7)
  const inkOf = valueInk(profile)
  const branches = levels.some((level) => level.nodes.length > 1)

  return (
    <div>
      <svg width={w} height={h} style={{ border: `1px solid ${line}` }}>
        {/* the current round */}
        <rect
          x={0}
          y={yFor(round) - barH / 2 - 4}
          width={w}
          height={barH + 8}
          fill={surfaceState}
        />
        {levels.map((level, t) =>
          level.nodes.map((node, i) => {
            const first = Math.min(...node.worlds.map((world) => columnOf.get(world)!))
            const x = sidePad + first * colW + 2
            const width = node.worlds.length * colW - 4
            const center = x + width / 2
            const y = yFor(t)
            const happens = trueWorld !== null && node.worlds.includes(trueWorld)
            const stroke = happens ? ink : inkFaint
            return (
              <g key={`${t}-${i}`}>
                <title>{nodeTitle(level, node.worlds, node.value)}</title>
                {t > 0 && (
                  <line
                    x1={center}
                    y1={y + barH / 2}
                    x2={center}
                    y2={yFor(t - 1) - barH / 2}
                    stroke={stroke}
                  />
                )}
                <rect
                  x={x}
                  y={y - barH / 2}
                  width={width}
                  height={barH}
                  rx={3}
                  fill={surface}
                  stroke={stroke}
                />
                {node.worlds.map((world) => (
                  <text
                    key={world}
                    x={centerOf(world)}
                    y={y}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fontSize={Math.min(FONT.tiny, barH)}
                    fontWeight={world === trueWorld ? 'bold' : 'normal'}
                    fill={happens ? ink : inkDim}
                  >
                    {world}
                    {world === trueWorld && '*'}
                  </text>
                ))}
                {t === last && (
                  <LeafValue
                    posteriors={settled[i]}
                    coord={coord}
                    x={center}
                    y={y - barH / 2}
                    width={width}
                    inkOf={inkOf}
                  />
                )}
              </g>
            )
          }),
        )}
      </svg>
      <div style={{ fontSize: '10px', lineHeight: `${FONT.small * 1.4}px`, color: inkMuted }}>
        {branches
          ? 'each branch is a run that would happen if one of its worlds were true. focus an agent to see which ones it considers possible'
          : 'every world gives the same run'}
      </div>
    </div>
  )
}

// what a run settles on, over its leaf: one value where the agents agree, else
// a tag per agent with its own
function LeafValue(props: {
  posteriors: Q[][]
  coord: number
  // the middle of the leaf's top edge
  x: number
  y: number
  // the leaf's, which values too long for it shrink to
  width: number
  inkOf: (q: Q) => string
}) {
  const { posteriors, coord, x, y, width, inkOf } = props
  const values = posteriors.map((q) => q[coord] ?? '—')
  const textWidth = (text: string) => text.length * charWidth * FONT.small

  if (posteriors.every((q) => sameVector(q, posteriors[0]))) {
    const [value] = values
    const scale = Math.min(1, width / textWidth(value))
    return (
      <text
        x={x}
        y={y - 5}
        textAnchor="middle"
        fontSize={FONT.small * scale}
        fill={posteriors[0].length === 0 ? inkMuted : inkOf(value)}
      >
        {value}
      </text>
    )
  }

  const gap = 3
  const natural = values.reduce((sum, v) => sum + textWidth(v) + 2 * agentTagPad + gap, 1)
  const scale = Math.min(1, width / natural)
  const height = 14
  return (
    <foreignObject
      width={natural}
      height={height}
      transform={`translate(${x - (natural * scale) / 2} ${y - 2 - height * scale}) scale(${scale})`}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'center',
          gap,
          fontSize: `${FONT.small}px`,
          lineHeight: `${height}px`,
          whiteSpace: 'nowrap',
          color: ink,
        }}
      >
        {values.map((value, agent) => (
          <AgentTag key={agent} agent={agent} numAgents={posteriors.length}>
            {value}
          </AgentTag>
        ))}
      </div>
    </foreignObject>
  )
}
