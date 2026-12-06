import { useState } from 'react'

import { asSet, cellOf, type ModelInput } from '../model'
import type { Round } from '../trace'

// the stage, with the agent readouts merged into the world view (one column
// per agent, shared by the view and the panels, so the agent count only
// scales the layout once). for each agent, top to bottom in its column:
//   - a header: the agent and its posterior at the true world. clicking it
//     "views from" that agent (the perspective lens, below)
//   - the bipartite/n-partite threads: every world is a polyline from its
//     label (left) across to the cell it belongs to in each agent's column
//   - a footer: the worlds it still considers possible (its own cell, with
//     worlds ruled out by announcements struck through) and, for each other
//     agent, the distinct cells it thinks that agent might be in
//
// perspective lens: the god view (no agent focused) is unchanged. focusing
// agent i dims the diagram to what the world looks like to i:
//   - full emphasis: Ki, the worlds i still considers possible (its own cell
//     of the true world, restricted to Sₜ)
//   - half emphasis: the worlds i thinks some other agent might still
//     consider (one step out: the other agents' cells of the worlds in Ki).
//     these are exactly the worlds i is unsure about at the next level, and
//     they fade away as announcements make the agents agree
//   - everything else is dimmed right down
//
// worlds removed from Sₜ are dashed, faded and struck. the true world is
// marked *, event worlds with an open dot. schematic only: no colour, the
// lens is pure opacity
export function WorldView(props: { model: ModelInput; round: Round }) {
  const { model, round } = props
  const inS = new Set(round.public_set)
  const inE = new Set(model.event)
  const numAgents = model.partitions.length
  const agents = model.partitions.map((_, a) => a)

  // the agent whose perspective is active, or null for the god view
  const [focus, setFocus] = useState<number | null>(null)

  const labelW = 60
  const colW = 130
  const totalW = labelW + numAgents * colW
  const colCenter = (agent: number) => labelW + colW * agent + colW / 2

  const rowGap = 34
  const top = 12
  const svgHeight = top + model.worlds.length * rowGap + 4

  const worldY = new Map(model.worlds.map((w, i) => [w, top + i * rowGap]))
  const cellYOf = (cell: string[]) =>
    cell.reduce((s, w) => s + (worldY.get(w) ?? 0), 0) / cell.length
  const cellYForWorld = (agent: number, w: string) =>
    cellYOf(model.partitions[agent].find((c) => c.includes(w))!)

  const struck = (present: boolean) =>
    present ? undefined : { textDecoration: 'line-through' as const }

  // agent number as a subscript, so the readout reads q₁, q₂, …
  const sub = (n: number) => String(n).replace(/\d/g, (d) => '₀₁₂₃₄₅₆₇₈₉'[+d])

  // Ki: the worlds the focused agent still considers possible
  const possible =
    focus === null
      ? null
      : new Set(cellOf(model, focus, model.true_world).filter((w) => inS.has(w)))

  // one step out from Ki: worlds the focused agent thinks another agent might
  // still consider
  const reachable =
    focus === null || possible === null
      ? null
      : new Set(
          [...possible].flatMap((w) =>
            agents
              .filter((j) => j !== focus)
              .flatMap((j) => cellOf(model, j, w).filter((v) => inS.has(v))),
          ),
        )

  // lens opacity for a world: the god view leaves everything at 1
  const lens = (w: string): number => {
    if (focus === null) return 1
    if (possible!.has(w)) return 1
    if (reachable!.has(w)) return 0.5
    return 0.12
  }
  const worldOpacity = (w: string) => (inS.has(w) ? 1 : 0.35) * lens(w)
  // a cell label is as visible as its most-emphasised world
  const cellOpacity = (cell: string[]) =>
    focus === null ? 1 : Math.max(...cell.map(lens))

  // the distinct cells agent i thinks agent j might be in: group Ki by j's
  // cell, restricted to Sₜ. one entry when i knows j's cell, several when i
  // cannot tell them apart. replaces the old line, which showed j's cell of
  // the true world (where j actually is) instead of i's belief about j
  const beliefCells = (i: number, j: number): string[][] => {
    const ki = cellOf(model, i, model.true_world).filter((w) => inS.has(w))
    const seen = new Set<string>()
    const out: string[][] = []
    for (const w of ki) {
      const cell = cellOf(model, j, w).filter((v) => inS.has(v))
      const key = cell.join(',')
      if (!seen.has(key)) {
        seen.add(key)
        out.push(cell)
      }
    }
    return out
  }

  return (
    <div style={{ width: totalW }}>
      {/* header row: agent + posterior over each column. click to view from */}
      <div style={{ display: 'flex' }}>
        <div style={{ width: labelW }} />
        {agents.map((a) => (
          <div key={a} style={{ width: colW, textAlign: 'center' }}>
            <button
              onClick={() => setFocus((f) => (f === a ? null : a))}
              style={{ fontWeight: focus === a ? 'bold' : 'normal' }}
            >
              {focus === a ? '\u25b8 ' : ''}agent {a + 1}
            </button>
            <div style={{ fontSize: '18px' }}>
              q{sub(a + 1)} = {round.posteriors[a]}
            </div>
            <div>at &omega;* = {model.true_world}</div>
          </div>
        ))}
      </div>

      {/* threads: worlds as edges across the agents' columns */}
      <svg width={totalW} height={svgHeight} style={{ border: '1px solid' }}>
        {model.worlds.map((w) => {
          const y = worldY.get(w)!
          const present = inS.has(w)
          const points = [
            `${labelW},${y}`,
            ...agents.map((a) => `${colCenter(a)},${cellYForWorld(a, w)}`),
          ].join(' ')
          const label =
            w +
            (w === model.true_world ? '*' : '') +
            (inE.has(w) ? '\u00b0' : '')
          return (
            <g
              key={w}
              stroke="black"
              strokeDasharray={present ? undefined : '3 3'}
              opacity={worldOpacity(w)}
            >
              <polyline points={points} fill="none" />
              <text
                x={labelW / 2}
                y={y + 4}
                textAnchor="middle"
                fontSize={11}
                stroke="none"
                fill="black"
                style={struck(present)}
              >
                {label}
              </text>
            </g>
          )
        })}

        {model.partitions.map((partition, agent) =>
          partition.map((cell) => (
            <text
              key={`${agent}-${cell.join()}`}
              x={colCenter(agent)}
              y={cellYOf(cell) + 4}
              textAnchor="middle"
              fontSize={12}
              opacity={cellOpacity(cell)}
            >
              {`{${cell.join(',')}}`}
            </text>
          )),
        )}
      </svg>

      {/* footer row: what each agent considers possible and thinks of others */}
      <div style={{ display: 'flex', alignItems: 'flex-start' }}>
        <div style={{ width: labelW }} />
        {agents.map((a) => {
          const ownCell = cellOf(model, a, model.true_world)
          const others = agents.filter((j) => j !== a)
          return (
            <div key={a} style={{ width: colW, padding: '2px' }}>
              <div>
                considers:{' '}
                {ownCell.map((w, i) => (
                  <span key={w}>
                    {i > 0 && ', '}
                    <span style={struck(inS.has(w))}>{w}</span>
                  </span>
                ))}
              </div>
              {others.map((j) => (
                <div key={j}>
                  thinks a{j + 1}:{' '}
                  {beliefCells(a, j).map(asSet).join(' or ')}
                </div>
              ))}
            </div>
          )
        })}
      </div>
    </div>
  )
}
