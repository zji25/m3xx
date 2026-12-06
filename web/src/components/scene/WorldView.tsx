import { useState } from 'react'

import { agentColor, desaturate } from '../../colors'
import { asSet, cellOf, type ModelInput } from '../../model'
import { parseQ, type Round } from '../../trace'
import { FONT } from '../../styles'
import { useNumberKeys } from '../../useKeys'

// the stage: two boxes over a shared left region (the prior gutter p(ω) and
// the world-label column ω) and shared columns, one per agent. top to bottom:
//   - god's view: the fixed structure. each partition is one {…} set per cell
//     at a flat tint in the agent's hue; worlds sharing a cell are the ones
//     that agent cannot tell apart. ω* is highlighted
//   - per-agent buttons over each posterior qᵢ: clicking one focuses the lens
//     below on that agent
//   - agent's view: the same cells under the lens, plus the event A bracket
//   - a footer: per agent, the worlds it still considers and the cells it
//     thinks each other agent might be in
//
// perspective lens: focusing agent i grades the agent's view by distance from
// i's mind — full colour for Ki (i's cell of ω* within Sₜ), half grey one step
// out (others' cells of Ki, fading as they agree), grey beyond
//
// worlds out of Sₜ are faded and struck; ω* is marked *. the posterior tint
// (darker = surer of A) is in the agent's view only

// stage geometry: the left region (prior gutter + ω labels) then one
// fixed-width column per agent. leftW is where the columns begin
const priorW = 58
const labelW = 38
const colW = 180
const leftW = priorW + labelW

export function stageWidth(numAgents: number) {
  return leftW + numAgents * colW
}

export function WorldView(props: { model: ModelInput; round: Round }) {
  const { model, round } = props
  const inS = new Set(round.public_set)
  const inE = new Set(model.event)
  const numAgents = model.partitions.length
  const agents = model.partitions.map((_, a) => a)

  // the agent whose perspective is active, or null for the god's view
  const [focus, setFocus] = useState<number | null>(null)
  // number keys 1..n focus an agent, toggling off when it is already focused
  const toggleFocus = (a: number) => setFocus((f) => (f === a ? null : a))
  useNumberKeys(numAgents, toggleFocus)

  const totalW = stageWidth(numAgents)
  const colCenter = (agent: number) => leftW + colW * agent + colW / 2

  const rowGap = 40
  // breathing room above the first and below the last row, so the row bands
  // and event bracket are not clipped
  const vPad = 6
  const top = rowGap / 2 + vPad
  const svgHeight =
    top + (model.worlds.length - 1) * rowGap + rowGap / 2 + vPad

  const worldY = new Map(model.worlds.map((w, i) => [w, top + i * rowGap]))
  const cellYOf = (cell: string[]) =>
    cell.reduce((s, w) => s + (worldY.get(w) ?? 0), 0) / cell.length

  // cell geometry: a per-row rect, inset by cellPad so cells float on a white
  // margin. an outer edge takes the full pad, an edge shared with a neighbour
  // takes half (so the two halves match); rows inside a cell stay seamless
  const cellPad = 4
  const half = cellPad / 2
  const sameCell = (agent: number, i: number, j: number) =>
    j >= 0 &&
    j < model.worlds.length &&
    cellOf(model, agent, model.worlds[i]).includes(model.worlds[j])
  const cellRect = (agent: number, i: number) => {
    const left = agent === 0 ? cellPad : half
    const right = agent === numAgents - 1 ? cellPad : half
    const topInset = i === 0 ? cellPad : sameCell(agent, i, i - 1) ? 0 : half
    const botInset =
      i === model.worlds.length - 1 ? cellPad : sameCell(agent, i, i + 1) ? 0 : half
    const y0 = worldY.get(model.worlds[i])! - rowGap / 2
    return {
      x: leftW + colW * agent + left,
      width: colW - left - right,
      y: y0 + topInset,
      height: rowGap - topInset - botInset,
    }
  }
  // posterior tint for the cell of `agent` that holds `w`: 0 when the cell is
  // empty in Sₜ, else 0.05..0.35 by its posterior for A (darker = surer)
  const cellTint = (agent: number, w: string) => {
    const cellIdx = model.partitions[agent].findIndex((c) => c.includes(w))
    const q = round.cell_posteriors?.[agent]?.[cellIdx] ?? null
    return q === null ? 0 : 0.05 + 0.3 * parseQ(q)
  }
  // event A (agent's view only): A can be non-contiguous, so bracket each
  // maximal run of A rows
  const eventColor = '#555'
  const aPad = 6
  const eventRuns: string[][] = []
  model.worlds.forEach((w, i) => {
    if (!inE.has(w)) return
    if (i > 0 && inE.has(model.worlds[i - 1]))
      eventRuns[eventRuns.length - 1].push(w)
    else eventRuns.push([w])
  })
  // a run's bracket box: full row height, aPad wider each side than the inner
  // box so it tucks behind it
  const eventRunBox = (run: string[]) => {
    const y = worldY.get(run[0])! - rowGap / 2
    const yBot = worldY.get(run[run.length - 1])! + rowGap / 2
    return { x: leftW - aPad, y, w: totalW - leftW + 2 * aPad, h: yBot - y }
  }

  // true-world ω* highlight band (god's view)
  const trueColor = '#000'
  const trueBand = rowGap / 2

  const struck = (present: boolean) =>
    present ? undefined : { textDecoration: 'line-through' as const }

  // agent number as a subscript, so the readout reads q₁, q₂, …
  const sub = (n: number) => String(n).replace(/\d/g, (d) => '₀₁₂₃₄₅₆₇₈₉'[+d])


  // prior weight per world: a grayscale gutter block, darker = more probable,
  // normalised to the heaviest world
  const weights = model.prior.map(parseQ)
  const maxWeight = Math.max(...weights)
  const weightShade = (i: number) =>
    maxWeight > 0 ? 0.12 + 0.76 * (weights[i] / maxWeight) : 0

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

  // lens weight in [0, 1]: sets the cell hue's saturation and fades labels in
  // the agent's view; always 1 in the god's view
  const lens = (w: string): number => {
    if (focus === null) return 1
    if (possible!.has(w)) return 1
    if (reachable!.has(w)) return 0.5
    return 0.12
  }
  // base opacity, lens-free: full unless the world has left Sₜ
  const baseOpacity = (w: string) => (inS.has(w) ? 1 : 0.35)
  // a cell label is as visible as its most-emphasised world
  const cellOpacity = (cell: string[]) =>
    focus === null ? 1 : Math.max(...cell.map(lens))

  // the distinct cells agent i thinks agent j might be in: group Ki by j's
  // cell, restricted to Sₜ. one entry when i knows j's cell, several when i
  // cannot tell them apart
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

  // extra room on the right so the event-A corner label is not clipped
  const svgW = totalW + 2 * aPad + 12

  // cell backgrounds: one inset rect per (agent, world), hue from `fill` and
  // alpha from `opacity` (the posterior tint by default)
  const cellBackgrounds = (
    fill: (agent: number, w: string) => string,
    opacity: (agent: number, w: string) => number = cellTint,
  ) =>
    agents.map((agent) =>
      model.worlds.map((w, i) => (
        <rect
          key={`cell-bg-${agent}-${w}`}
          {...cellRect(agent, i)}
          fill={fill(agent, w)}
          fillOpacity={opacity(agent, w)}
          stroke="none"
        />
      )),
    )

  // cell labels: the {…} set centred on each cell, faded by `opacity`
  const cellLabels = (opacity: (cell: string[]) => number) =>
    model.partitions.map((partition, agent) =>
      partition.map((cell) => (
        <text
          key={`${agent}-${cell.join()}`}
          x={colCenter(agent)}
          y={cellYOf(cell) + 4}
          textAnchor="middle"
          fontSize={FONT.label}
          fill="black"
          opacity={opacity(cell)}
        >
          {`{${cell.join(',')}}`}
        </text>
      )),
    )

  // border around just the agent columns, past the left region
  const columnsBorder = () => (
    <rect
      x={leftW}
      y={vPad + 0.5}
      width={totalW - leftW - 0.5}
      height={svgHeight - 2 * vPad - 1}
      fill="none"
      stroke="black"
    />
  )

  return (
    <div style={{ width: totalW }}>
      {/* god's-view header: the p(ω) and ω glyphs over the left region */}
      <div style={{ display: 'flex' }}>
        <div
          style={{
            width: priorW,
            fontSize: `${FONT.small}px`,
            textAlign: 'center',
            alignSelf: 'flex-end',
          }}
        >
          p(&omega;)
        </div>
        <div
          style={{
            width: labelW,
            fontSize: `${FONT.small}px`,
            textAlign: 'center',
            alignSelf: 'flex-end',
          }}
        >
          &omega;
        </div>
      </div>

      {/* god's view: prior gutter, ω labels, and each partition as flat {…}
          cells, ω* highlighted */}
      <svg width={svgW} height={svgHeight}>
        {/* prior probability: the exact p(ω) value, faded, left of the block */}
        {model.worlds.map((w, i) => (
          <text
            key={`prior-${w}`}
            x={(priorW - 12) / 2 - 6}
            y={worldY.get(w)! + 3}
            textAnchor="end"
            fontSize={FONT.tiny}
            fill="#999"
            opacity={baseOpacity(w)}
          >
            {model.prior[i]}
          </text>
        ))}
        {/* prior weight: a grayscale block per world in the gutter */}
        {model.worlds.map((w, i) => (
          <rect
            key={`weight-${w}`}
            x={(priorW - 12) / 2}
            y={worldY.get(w)! - 9}
            width={12}
            height={18}
            fill="black"
            fillOpacity={weightShade(i)}
            stroke="black"
            strokeOpacity={0.25}
          />
        ))}
        {/* flat fill in each agent's hue: the god's view is fixed structure,
            not posterior (that tint is in the agent's view below) */}
        {cellBackgrounds(
          (agent) => agentColor(agent),
          () => 0.15,
        )}
        {/* ω* highlight: a band behind the ω* row, wider than the box */}
        <rect
          x={leftW - aPad}
          y={worldY.get(model.true_world)! - trueBand / 2}
          width={totalW - leftW + 2 * aPad}
          height={trueBand}
          fill={trueColor}
          fillOpacity={0.25}
          stroke="none"
        />
        {model.worlds.map((w) => {
          const y = worldY.get(w)!
          const present = inS.has(w)
          const label = w + (w === model.true_world ? '*' : '')
          return (
            <text
              key={w}
              x={priorW + labelW / 2}
              y={y + 4}
              textAnchor="middle"
              fontSize={FONT.small}
              fill="black"
              opacity={baseOpacity(w)}
              style={struck(present)}
            >
              {label}
            </text>
          )
        })}

        {cellLabels(() => 1)}
        {columnsBorder()}
      </svg>

      {/* agent's-view header: a focus button per agent over its qᵢ */}
      <div style={{ display: 'flex' }}>
        <div style={{ width: leftW }} />
        {agents.map((a) => (
          <div key={a} style={{ width: colW, textAlign: 'center' }}>
            <button
              onClick={() => toggleFocus(a)}
              style={{
                fontWeight: focus === a ? 'bold' : 'normal',
                color: 'black',
                background: agentColor(a),
                border: '1px solid black',
                borderRadius: '3px',
                padding: '2px 8px',
              }}
            >
              {focus === a ? '\u25b8 ' : ''}agent {a + 1}
            </button>
            <div style={{ fontSize: '18px' }}>
              q{sub(a + 1)} = {round.posteriors[a]}
            </div>
          </div>
        ))}
      </div>

      {/* agent's view: the same cells under the lens (full when none), no
          gutter or ω labels */}
      <svg width={svgW} height={svgHeight}>
        {/* cells under the lens: vivid = in the focused agent's mind */}
        {cellBackgrounds((agent, w) => desaturate(agentColor(agent), lens(w)))}
        {cellLabels(cellOpacity)}
        {/* event A: a border-only bracket per run, before the box border so
            they tuck behind where they overlap */}
        {eventRuns.map((run) => {
          const b = eventRunBox(run)
          return (
            <rect
              key={`eventA-border-${run.join(',')}`}
              x={b.x}
              y={b.y}
              width={b.w}
              height={b.h}
              fill="none"
              stroke={eventColor}
              strokeWidth={2}
            />
          )
        })}
        {/* an A at the top bracket's top-right corner (only the top run) */}
        {eventRuns.length > 0 &&
          (() => {
            const b = eventRunBox(eventRuns[0])
            return (
              <text
                x={b.x + b.w + 3}
                y={b.y + 2}
                textAnchor="start"
                dominantBaseline="hanging"
                fontSize={FONT.label}
                fontWeight="bold"
                fill={eventColor}
              >
                A
              </text>
            )
          })()}
        {columnsBorder()}
      </svg>

      {/* footer: per agent, what it considers and thinks of others */}
      <div style={{ display: 'flex', alignItems: 'flex-start' }}>
        <div style={{ width: leftW }} />
        {agents.map((a) => {
          const ownCell = cellOf(model, a, model.true_world)
          const others = agents.filter((j) => j !== a)
          return (
            <div key={a} style={{ width: colW, padding: '2px', fontSize: `${FONT.small}px` }}>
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
