import type { ModelInput } from '../model'
import type { Round } from '../trace'

// the bipartite world view: agent 1's cells as boxes on the left, agent 2's
// on the right, each world drawn as an edge bending through a labelled point
// in the middle (world = edge between the two cells that share it). worlds
// removed by announcements (not in S) are dashed and struck through. the true
// world is marked with *, event worlds with an open dot.
//
// schematic only: plain black strokes, no colour. parallel edges between the
// same pair of cells are separated by giving every world its own vertical
// slot, so no two labels overlap
export function WorldView(props: { model: ModelInput; round: Round }) {
  const { model, round } = props
  const inS = new Set(round.public_set)
  const inE = new Set(model.event)

  const rowGap = 34
  const top = 24
  const leftX = 70
  const rightX = 390
  const midX = 230
  const height = top + model.worlds.length * rowGap

  // y of each world, in model order
  const worldY = new Map(model.worlds.map((w, i) => [w, top + i * rowGap]))

  // y of a cell box: the average of its worlds' rows
  const cellY = (cell: string[]) =>
    cell.reduce((s, w) => s + (worldY.get(w) ?? 0), 0) / cell.length

  const cellBox = (cell: string[], x: number, anchor: 'start' | 'end') => {
    const y = cellY(cell)
    return (
      <g key={`${anchor}-${cell.join()}`}>
        <text x={x} y={y + 4} textAnchor={anchor} fontSize={12}>
          {`{${cell.join(',')}}`}
        </text>
      </g>
    )
  }

  return (
    <svg width={460} height={height} style={{ border: '1px solid' }}>
      <text x={leftX} y={14} textAnchor="end" fontSize={11}>
        agent 1
      </text>
      <text x={rightX} y={14} textAnchor="start" fontSize={11}>
        agent 2
      </text>

      {model.worlds.map((w) => {
        const y = worldY.get(w)!
        const ly = cellY(model.partitions[0].find((c) => c.includes(w))!)
        const ry = cellY(model.partitions[1].find((c) => c.includes(w))!)
        const present = inS.has(w)
        const label =
          w + (w === model.true_world ? '*' : '') + (inE.has(w) ? '\u00b0' : '')
        return (
          <g
            key={w}
            stroke="black"
            strokeDasharray={present ? undefined : '3 3'}
            opacity={present ? 1 : 0.35}
          >
            <polyline
              points={`${leftX},${ly} ${midX},${y} ${rightX},${ry}`}
              fill="none"
            />
            <text
              x={midX}
              y={y - 3}
              textAnchor="middle"
              fontSize={11}
              stroke="none"
              fill="black"
              style={present ? undefined : { textDecoration: 'line-through' }}
            >
              {label}
            </text>
          </g>
        )
      })}

      {model.partitions[0].map((cell) => cellBox(cell, leftX, 'end'))}
      {model.partitions[1].map((cell) => cellBox(cell, rightX, 'start'))}
    </svg>
  )
}
