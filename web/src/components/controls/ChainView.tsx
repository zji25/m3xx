import { ink, inkFaint, inkMuted, surface } from '../../lib/colors'
import type { ModelInput } from '../../model/model'
import type { Round } from '../../model/trace'
import { FONT } from '../../styles'

// worlds as dots; a link between two dots whenever some agent can't tell them
// apart (they share a cell within Sₜ). the connected component holding ω* is
// common knowledge. a link drops once either endpoint leaves Sₜ, so the chain
// snaps into islands as announcements rule worlds out

// an undirected edge between two worlds, by their index in chain order
interface Edge {
  a: number
  b: number
}

// every pair that shares a cell of some agent, over the given world set
function linkedPairs(model: ModelInput, within: Set<string>): [string, string][] {
  const pairs: [string, string][] = []
  for (const partition of model.partitions) {
    for (const cell of partition) {
      const members = cell.filter((w) => within.has(w))
      for (let i = 0; i < members.length; i++) {
        for (let j = i + 1; j < members.length; j++) {
          pairs.push([members[i], members[j]])
        }
      }
    }
  }
  return pairs
}

// the fixed node order: a depth-first walk of the round-0 graph in label
// order, so each connected component stays contiguous and a path reads as a
// chain left to right
function chainOrder(model: ModelInput): string[] {
  const all = new Set(model.worlds)
  const neighbours = new Map<string, string[]>()
  for (const w of model.worlds) neighbours.set(w, [])
  for (const [a, b] of linkedPairs(model, all)) {
    neighbours.get(a)!.push(b)
    neighbours.get(b)!.push(a)
  }

  const seen = new Set<string>()
  const order: string[] = []
  const visit = (start: string) => {
    const stack = [start]
    while (stack.length) {
      const w = stack.pop()!
      if (seen.has(w)) continue
      seen.add(w)
      order.push(w)
      // label order: push reversed so the smallest is popped first
      const nbrs = [...neighbours.get(w)!].sort((x, y) => model.worlds.indexOf(y) - model.worlds.indexOf(x))
      for (const n of nbrs) if (!seen.has(n)) stack.push(n)
    }
  }
  for (const w of model.worlds) if (!seen.has(w)) visit(w)
  return order
}

export function ChainView(props: { model: ModelInput; rounds: Round[]; roundIndex: number }) {
  const { model, rounds, roundIndex } = props
  const round = rounds[roundIndex]

  // positions pinned once by the round-0 graph; only links and dimming change
  const order = chainOrder(model)
  const indexOf = new Map(order.map((w, i) => [w, i]))

  // round-0 links, drawn always; a link is live only while both endpoints
  // remain in Sₜ (announcements never add links, Sₜ only shrinks)
  const baseEdges: Edge[] = linkedPairs(model, new Set(model.worlds)).map(([a, b]) => ({
    a: indexOf.get(a)!,
    b: indexOf.get(b)!,
  }))

  const live = new Set(round.public_set)
  const meet = new Set(round.common_knowledge)

  // layout: one row, nodes evenly spaced; skip-links arc above the row
  const r = 7
  const gap = 34
  const padX = 20
  const rowY = 104
  const w = padX * 2 + (order.length - 1) * gap + r * 2
  const h = 128
  const cx = (i: number) => padX + r + i * gap

  return (
    <div>
      <svg width={w} height={h}>
        {baseEdges.map(({ a, b }, k) => {
          const on = live.has(order[a]) && live.has(order[b])
          const x1 = cx(a)
          const x2 = cx(b)
          const span = Math.abs(b - a)
          // adjacent worlds join flat along the row; a skip-link bows over it
          const apex = rowY - (span === 1 ? 0 : 10 + span * 9)
          const d =
            span === 1
              ? `M ${x1} ${rowY} L ${x2} ${rowY}`
              : `M ${x1} ${rowY} Q ${(x1 + x2) / 2} ${apex} ${x2} ${rowY}`
          return (
            <path
              key={k}
              d={d}
              fill="none"
              stroke={ink}
              strokeWidth={1.5}
              opacity={on ? 0.45 : 0}
            />
          )
        })}

        {order.map((label, i) => {
          const onTable = live.has(label)
          const inMeet = meet.has(label)
          const isTrue = label === model.true_world
          // membership reads by weight, not hue: Mₜ(ω*) is a solid filled square,
          // an islanded world a hollow square, a ruled-out world faint. ω* wears
          // an outer ring
          const stroke = !onTable ? inkFaint : ink
          return (
            <g key={label} opacity={onTable ? 1 : 0.4}>
              {isTrue && (
                <rect
                  x={cx(i) - (r + 3)}
                  y={rowY - (r + 3)}
                  width={(r + 3) * 2}
                  height={(r + 3) * 2}
                  fill="none"
                  stroke={ink}
                  strokeWidth={1.25}
                />
              )}
              <rect
                x={cx(i) - r}
                y={rowY - r}
                width={r * 2}
                height={r * 2}
                fill={inMeet ? ink : surface}
                stroke={stroke}
                strokeWidth={1.5}
              />
              <text
                x={cx(i)}
                y={rowY + 1}
                textAnchor="middle"
                dominantBaseline="middle"
                fontSize={FONT.small}
                fill={inMeet && onTable ? surface : onTable ? ink : inkMuted}
              >
                {label}
              </text>
            </g>
          )
        })}
      </svg>
      <div style={{ fontSize: `${FONT.small}px`, color: inkMuted }}>
        links: worlds <em>some</em> agent can't tell apart (within Sₜ). the cluster
        on ω* is Mₜ(ω*)
      </div>
    </div>
  )
}
