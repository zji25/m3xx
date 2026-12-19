import { type CSSProperties, type ReactNode } from 'react'

import { accent, agentColor, ink, inkMuted, line, surface } from '../../../lib/colors'
import { cellOf, type ModelInput, type TargetProfile } from '../../../model/model'
import { parseQ, type Round } from '../../../model/trace'
import { FONT } from '../../../styles'

// the prior reprice edit: per-world p(ω) inputs in place of the gutter values,
// a ground shift authored in god's omniscient view
export type PriorEdit =
  | {
      kind: 'reprice'
      values: string[]
      onChange: (index: number, value: string) => void
      onApply: () => void
    }
  | null

// stage geometry: the left region (prior gutter + ω labels) then one
// fixed-width column per agent, separated by a `gap` gutter. leftW is where the
// columns begin
export const priorW = 58
export const labelW = 38
export const colW = 156
export const gap = 28
export const leftW = priorW + labelW

// left edge of a column
export const colX = (agent: number) => leftW + agent * (colW + gap)

// horizontal centre of a column
export const colCenter = (agent: number) => colX(agent) + colW / 2

// the ω column's centre and the p(ω) glyph's centre: the x anchors the left
// region's labels share, so a symbol stays put across the svg grids and the
// html headers
export const omegaX = priorW + labelW / 2
export const priorGlyphX = priorW / 2

export function stageWidth(numAgents: number) {
  return leftW + numAgents * colW + Math.max(0, numAgents - 1) * gap
}

// vertical rhythm: each world rides a row `rowGap` tall; `vPad` adds breathing
// room above the first and below the last row so the row bands are not clipped
export const rowGap = 34
export const vPad = 6
// horizontal bleed past the columns: the full-width ω* highlight band extends
// this far on each side so it tucks behind the box border, and the svg carries
// it as right-hand padding
export const bleed = 6
// each world's value f(ω) rides a gutter to the right of the columns; a scalar
// target takes this whole width
export const fGutterW = 34
// one coordinate's sub-column width when a vector target lists several values
export const fColW = 30
// cells are inset by cellPad so they float on a black margin
export const cellPad = 4
// how far a split cell's spine lane sits off its column's left edge
const laneInset = 13

// strike-through for a world absent from Sₜ
export const struck = (present: boolean) =>
  present ? undefined : { textDecoration: 'line-through' as const }

// a header-strip glyph pinned to one of the layout's x anchors, so it sits
// over the column it names
export const absGlyph = (x: number, glyph: ReactNode, extra?: CSSProperties) => (
  <div
    style={{
      position: 'absolute',
      left: x,
      bottom: 0,
      transform: 'translateX(-50%)',
      fontSize: `${FONT.small}px`,
      textAlign: 'center',
      whiteSpace: 'nowrap',
      ...extra,
    }}
  >
    {glyph}
  </div>
)

// the stage layout: the geometry derived from the model and round, plus the
// cell/label/border builders the stage draws off
export type Layout = ReturnType<typeof buildLayout>

export function buildLayout(
  model: ModelInput,
  round: Round,
  targetProfile: TargetProfile,
  // the coordinate of f: Ω → ℚᵏ the scene draws in depth
  coord: number,
) {
  const numAgents = model.partitions.length
  const agents = model.partitions.map((_, a) => a)
  const coordProfile = targetProfile.coords[coord]
  const arity = targetProfile.coords.length
  // every world's value f(ω) rides the gutter: a scalar takes the single
  // column, a vector gives each coordinate its own narrow sub-column
  const fGutter = arity === 1 ? fGutterW : fColW * arity

  const totalW = stageWidth(numAgents)
  const columnsSpan = { x: leftW - bleed, width: totalW - leftW + 2 * bleed }
  // the f(ω) gutter centre (its header x) and one centre per coordinate
  // sub-column, just past the columns border
  const fX = totalW + bleed + fGutter / 2
  const fColCenter = (c: number) => totalW + bleed + fColW * c + fColW / 2
  // the f(ω) gutter's left edge and width
  const fGutterLeft = totalW + bleed
  const fGutterWidth = fGutter

  const top = rowGap / 2 + vPad
  const svgHeight = top + (model.worlds.length - 1) * rowGap + rowGap / 2 + vPad
  // extra room on the right so the f(ω) gutter is not clipped
  const svgW = totalW + bleed + fGutter + 10

  const worldY = new Map(model.worlds.map((w, i) => [w, top + i * rowGap]))
  const cellYOf = (cell: string[]) =>
    cell.reduce((s, w) => s + (worldY.get(w) ?? 0), 0) / cell.length

  // cell geometry: a per-row rect, inset by cellPad so cells float on a black
  // margin. left and right always take the full pad (columns are gutter-
  // separated); vertically, an edge between two different cells takes half so
  // the halves match, while rows inside one cell stay seamless
  const half = cellPad / 2
  const sameCell = (agent: number, i: number, j: number) =>
    j >= 0 &&
    j < model.worlds.length &&
    cellOf(model, agent, model.worlds[i]).includes(model.worlds[j])
  const cellRect = (agent: number, i: number) => {
    // each column keeps a cellPad margin on both sides; the gap between
    // columns is left empty
    const left = cellPad
    const right = cellPad
    const topInset = i === 0 ? cellPad : sameCell(agent, i, i - 1) ? 0 : half
    const botInset =
      i === model.worlds.length - 1 ? cellPad : sameCell(agent, i, i + 1) ? 0 : half
    const y0 = worldY.get(model.worlds[i])! - rowGap / 2
    return {
      x: colX(agent) + left,
      width: colW - left - right,
      y: y0 + topInset,
      height: rowGap - topInset - botInset,
    }
  }
  // the selected coordinate's cell expectation E[fⱼ | ·] rescaled into [0, 1]
  // by that coordinate's own span, so a tint reads as "where in fⱼ's range this
  // cell sits". for an indicator coordinate the span is [0, 1] and this is the
  // posterior for A unchanged
  const { lo: fLo, hi: fHi } = coordProfile.range
  const fNorm = (v: number) => (fHi === fLo ? 0.5 : (v - fLo) / (fHi - fLo))

  // tint for the cell of `agent` that holds `w`: 0 when the cell is empty in
  // Sₜ, else 0.05..0.35 by the selected coordinate's rescaled expectation
  // (stronger = higher fⱼ)
  const cellTint = (agent: number, w: string) => {
    const cellIdx = model.partitions[agent].findIndex((c) => c.includes(w))
    const q = round.cell_posteriors?.[agent]?.[cellIdx]?.[coord] ?? null
    return q === null ? 0 : 0.05 + 0.3 * fNorm(parseQ(q))
  }

  // contiguous runs of rows sharing a cell, per agent. a non-contiguous cell
  // splits into separate runs, like the event-A bracketing, so each run is one
  // seamless block
  const cellRuns = (agent: number) => {
    const runs: { i0: number; i1: number }[] = []
    model.worlds.forEach((_, i) => {
      if (i > 0 && sameCell(agent, i, i - 1)) runs[runs.length - 1].i1 = i
      else runs.push({ i0: i, i1: i })
    })
    return runs
  }

  // split (non-contiguous) cells of a column, each with the cell, its runs,
  // the lane x its spine and label share, and the visible spine segments.
  // cells stack in depth by partition order (first = nearest): each rides its
  // own lane, offset rightward by depth, and has the blocks of any nearer cell
  // carved out of its connector, so it reads as passing behind them
  const splitCellsOf = (agent: number) => {
    const partition = model.partitions[agent]
    // the partition cell owning each row; its index is the row's depth
    const ownerOf = model.worlds.map((w) => partition.findIndex((c) => c.includes(w)))
    const baseX = colX(agent) + cellPad + laneInset + 8
    const laneGap = 13

    return partition
      .map((cell, cellIndex) => {
        const idx = cell.map((w) => model.worlds.indexOf(w)).sort((a, b) => a - b)
        const runs: { i0: number; i1: number }[] = []
        idx.forEach((i) => {
          const last = runs[runs.length - 1]
          if (last && i === last.i1 + 1) last.i1 = i
          else runs.push({ i0: i, i1: i })
        })
        return { cell, cellIndex, runs }
      })
      .filter(({ runs }) => runs.length >= 2)
      .map(({ cell, cellIndex, runs }, rank) => {
        const x = baseX + rank * laneGap
        const segments: { top: number; bot: number }[] = []
        runs.slice(0, -1).forEach((r, i) => {
          const above = cellRect(agent, r.i1)
          const below = cellRect(agent, runs[i + 1].i0)
          // gap from border to border, with each nearer cell's block carved
          // out so the line shows only in front or in a seam
          let parts = [{ top: above.y + above.height, bot: below.y }]
          for (let row = r.i1 + 1; row <= runs[i + 1].i0 - 1; row++) {
            if (ownerOf[row] >= cellIndex) continue
            const b = cellRect(agent, row)
            const [lo, hi] = [b.y, b.y + b.height]
            parts = parts.flatMap((p) =>
              hi <= p.top || lo >= p.bot
                ? [p]
                : [
                    ...(lo > p.top ? [{ top: p.top, bot: lo }] : []),
                    ...(hi < p.bot ? [{ top: hi, bot: p.bot }] : []),
                  ],
            )
          }
          segments.push(...parts)
        })
        return { cell, runs, x, segments }
      })
  }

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

  // a thin outline in the agent's hue over the cell fill: one crisp border per
  // piece plus the carved thin connector segments, so a cell (especially a
  // split one) reads as one high-contrast shape. the stage passes `tint`,
  // `opacity` and `dash` so the outline carries Mₜ (see ckState). Mₜ is a union
  // of whole cells, so one test per cell suffices
  const cellCrisp = (
    tint: (agent: number, i0: number) => string = (a) => agentColor(a, numAgents),
    opacity: (agent: number, i0: number) => number = () => 0.8,
    dash: (agent: number, i0: number) => boolean = () => false,
  ) =>
    agents.map((agent) => {
      const w = 1.5
      const dashOf = (i0: number) => (dash(agent, i0) ? '3 3' : undefined)
      const blocks = cellRuns(agent).map(({ i0, i1 }) => {
        const r0 = cellRect(agent, i0)
        const r1 = cellRect(agent, i1)
        const h = r1.y + r1.height - r0.y
        return (
          <rect
            key={`crisp-${agent}-${i0}`}
            x={r0.x + w / 2}
            y={r0.y + w / 2}
            width={r0.width - w}
            height={h - w}
            rx={2}
            fill="none"
            stroke={tint(agent, i0)}
            strokeWidth={w}
            strokeOpacity={opacity(agent, i0)}
            strokeDasharray={dashOf(i0)}
          />
        )
      })
      const conns = splitCellsOf(agent).flatMap(({ segments, x, runs }, i) =>
        segments.map((seg, j) => (
          <line
            key={`crispconn-${agent}-${i}-${j}`}
            x1={x}
            y1={seg.top}
            x2={x}
            y2={seg.bot}
            stroke={tint(agent, runs[0].i0)}
            strokeWidth={w}
            strokeOpacity={opacity(agent, runs[0].i0)}
            strokeDasharray={dashOf(runs[0].i0)}
          />
        )),
      )
      return [...blocks, ...conns]
    })

  // cell labels: the {…} set for each cell, inked by `inkOf` (grey tracks the
  // same Mₜ membership as the cell's outline). a contiguous cell centres on
  // its whole block; a split cell would centre onto the empty rows between its
  // pieces, so instead it sits on the top piece, over the connector spine
  const cellLabels = (inkOf: (cell: string[]) => string = () => ink) =>
    model.partitions.map((partition, agent) => {
      const spineOf = new Map(splitCellsOf(agent).map((s) => [s.cell, s]))
      return partition.map((cell) => {
        const split = spineOf.get(cell)
        const top0 = split?.runs[0]
        const x = split ? split.x : colCenter(agent)
        const y =
          top0 === undefined
            ? cellYOf(cell)
            : (worldY.get(model.worlds[top0.i0])! +
                worldY.get(model.worlds[top0.i1])!) /
              2
        return (
          <text
            key={`${agent}-${cell.join()}`}
            x={x}
            y={y + 3}
            textAnchor="middle"
            fontSize={FONT.tiny}
            fill={inkOf(cell)}
          >
            {`{${cell.join(',')}}`}
          </text>
        )
      })
    })

  // a per-world label column: one entry per world on its row, centred on `x`
  // (the ω column by default). shared by the ω column and the f(ω) gutter, so
  // the two never drift. the caller inks and strikes per world: ω* marked in
  // the omniscient view, worlds outside Mₜ greyed and those out of Sₜ struck
  const worldLabels = (
    fill: (w: string, i: number) => string,
    content: (w: string, i: number) => string,
    style?: (w: string) => CSSProperties | undefined,
    x: number = omegaX,
    fontSize: number = FONT.small,
  ) =>
    model.worlds.map((w, i) => (
      <text
        key={w}
        x={x}
        y={worldY.get(w)! + 4}
        textAnchor="middle"
        fontSize={fontSize}
        fill={fill(w, i)}
        style={style?.(w)}
      >
        {content(w, i)}
      </text>
    ))

  // prior gutter: the exact p(ω) beside a grayscale weight block, brighter =
  // more probable (normalised to the heaviest world). p is the common prior,
  // within every agent's reach. while repricing it becomes per-world inputs
  const priorGutter = (edit: PriorEdit = null) => {
    if (edit?.kind === 'reprice') {
      return model.worlds.map((w, i) => (
        <foreignObject
          key={`reprice-${w}`}
          x={2}
          y={worldY.get(w)! - 10}
          width={priorW - 6}
          height={20}
        >
          <input
            type="text"
            aria-label={`prior for world ${w}`}
            value={edit.values[i] ?? ''}
            onChange={(e) => edit.onChange(i, e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') edit.onApply()
            }}
            style={{
              width: '100%',
              height: '18px',
              boxSizing: 'border-box',
              background: surface,
              color: ink,
              border: `1px solid ${accent}`,
              fontSize: `${FONT.tiny}px`,
              textAlign: 'right',
              padding: '0 3px',
              fontFamily: 'inherit',
            }}
          />
        </foreignObject>
      ))
    }
    const weights = model.prior.map(parseQ)
    const maxWeight = Math.max(...weights)
    const shade = (i: number) => (maxWeight > 0 ? 0.12 + 0.76 * (weights[i] / maxWeight) : 0)
    return model.worlds.map((w, i) => (
      <g key={`prior-${w}`}>
        <text
          x={priorW - 16 - 4}
          y={worldY.get(w)! + 3}
          textAnchor="end"
          fontSize={FONT.tiny}
          fill={inkMuted}
        >
          {model.prior[i]}
        </text>
        <rect
          x={priorW - 16}
          y={worldY.get(w)! - 9}
          width={12}
          height={18}
          fill={ink}
          fillOpacity={shade(i)}
          stroke={ink}
          strokeOpacity={0.25}
        />
      </g>
    ))
  }

  // border around just the agent columns, past the left region
  const columnsBorder = () => (
    <rect
      x={leftW}
      y={vPad + 0.5}
      width={totalW - leftW - 0.5}
      height={svgHeight - 2 * vPad - 1}
      fill="none"
      stroke={line}
    />
  )

  return {
    numAgents,
    agents,
    arity,
    totalW,
    columnsSpan,
    fX,
    fColCenter,
    fGutterLeft,
    fGutterWidth,
    top,
    svgHeight,
    svgW,
    worldY,
    cellYOf,
    sameCell,
    cellRect,
    cellTint,
    cellRuns,
    splitCellsOf,
    cellBackgrounds,
    cellCrisp,
    cellLabels,
    worldLabels,
    priorGutter,
    columnsBorder,
  }
}
