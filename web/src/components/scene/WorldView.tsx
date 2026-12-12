import { useState, type CSSProperties, type ReactNode } from 'react'

import { agentColor } from '../../colors'
import { asSet, cellOf, type ModelInput } from '../../model'
import { parseQ, type Round } from '../../trace'
import { FONT } from '../../styles'
import { useNumberKeys } from '../../useKeys'

// the stage stacks two views over a shared left region (prior gutter p(ω) and
// the ω column) and one column per agent, so the two line up:
//   - god's view: the fixed structure. each cell is a flat, fill-less outline
//     in its agent's hue; worlds in a cell are the ones that agent cannot tell
//     apart. ω* is marked *
//   - agent's view: the same cells, now with the posterior as a fill (darker =
//     surer of A), worlds out of Sₜ struck, and the event A bracket
// focusing an agent (the buttons between the views) turns on the perspective
// lens, which reads the cells by common knowledge Mₜ; see inM and ckState

// stage geometry: the left region (prior gutter + ω labels) then one
// fixed-width column per agent, separated by a `gap` gutter shared by both
// stages so the two views stay column-aligned. leftW is where the columns begin
const priorW = 58
const labelW = 38
const colW = 180
const gap = 28
const leftW = priorW + labelW

// left edge of a column
const colX = (agent: number) => leftW + agent * (colW + gap)

export function stageWidth(numAgents: number) {
  return leftW + numAgents * colW + Math.max(0, numAgents - 1) * gap
}

// one world in the focused agent's knowledge regress out from ω*
export type RegressStep = {
  world: string
  depth: number
  // the world one depth less this one hangs off, or null for a depth-1 root
  parent: string | null
  // the agent whose cell links world to parent, or null for a root
  viaAgent: number | null
}

// the regress chain: the breadth-first tree of the focused agent's knowledge
// regress out from ω*, derived from the depth labels. worlds with a null
// depth (outside Mₜ) are skipped. a depth-1 world is a root — the focused
// agent's own info cell Pi(ω*) ∩ Sₜ — with no parent. any deeper world hangs
// off one world a single depth less that shares a cell with it under some
// agent, restricted to the public set Sₜ; that agent is viaAgent.
// deterministic: takes the first such parent, scanning agents then worlds in
// order
export function regressChain(
  model: ModelInput,
  inS: Set<string>,
  depths: (number | null)[],
): RegressStep[] {
  const depthAt = new Map(model.worlds.map((w, i) => [w, depths[i] ?? null]))
  const steps: RegressStep[] = []
  model.worlds.forEach((w) => {
    const d = depthAt.get(w) ?? null
    if (d === null) return
    if (d === 1) {
      steps.push({ world: w, depth: d, parent: null, viaAgent: null })
      return
    }
    let parent: string | null = null
    let viaAgent: number | null = null
    for (let j = 0; j < model.partitions.length && parent === null; j++) {
      const linked = cellOf(model, j, w).find(
        (v) => v !== w && inS.has(v) && depthAt.get(v) === d - 1,
      )
      if (linked !== undefined) {
        parent = linked
        viaAgent = j
      }
    }
    steps.push({ world: w, depth: d, parent, viaAgent })
  })
  return steps
}

// the worlds the regress reaches by depth k: depth ≤ k, skipping the null
// depths (outside Mₜ). lights the chain up to the lens depth and fades the
// rest. depths is in model-world order, so `worlds` gives the labels
export function reachedAt(
  worlds: string[],
  depths: (number | null)[],
  k: number,
): Set<string> {
  const reached = new Set<string>()
  worlds.forEach((w, i) => {
    const d = depths[i]
    if (d != null && d <= k) reached.add(w)
  })
  return reached
}

// the worlds grouped by the depth that reaches them, keyed by depth (1 = Ki),
// dropping the null depths (outside Mₜ). the deepest key is where the regress
// closes into Mₜ — the ring row
export function worldsByDepth(
  worlds: string[],
  depths: (number | null)[],
): Map<number, string[]> {
  const byDepth = new Map<number, string[]>()
  worlds.forEach((w, i) => {
    const d = depths[i]
    if (d == null) return
    const bucket = byDepth.get(d) ?? []
    bucket.push(w)
    byDepth.set(d, bucket)
  })
  return byDepth
}

// the linking agent per world of the chain (each step's viaAgent). null marks
// a root: parent and viaAgent are null together, so the view reads a null here
// as a root node too
export function viaAgentOf(chain: RegressStep[]): Map<string, number | null> {
  return new Map(chain.map((s) => [s.world, s.viaAgent]))
}

// the nested-knowledge gloss for a regress depth d. depth 1 is "agent i
// knows" (R1 = Kᵢ); further levels name the alternating agent for n ≤ 2, else
// "everyone knows". empty below depth 1
export function depthGloss(d: number, focus: number, numAgents: number): string {
  if (d < 1) return ''
  if (numAgents >= 3) {
    return Array.from({ length: d }, (_, i) =>
      i === 0 ? `agent ${focus + 1} knows` : 'everyone knows',
    ).join(' that ')
  }
  const other = numAgents === 1 ? focus : 1 - focus
  return Array.from({ length: d }, (_, i) => {
    const agent = i % 2 === 0 ? focus : other
    return i === 0 ? `agent ${agent + 1} knows` : `${agent + 1} knows`
  }).join(' that ')
}

export function WorldView(props: { model: ModelInput; round: Round }) {
  const { model, round } = props
  const inS = new Set(round.public_set)
  const inE = new Set(model.event)
  const numAgents = model.partitions.length
  const agents = model.partitions.map((_, a) => a)

  // the "everyone knows" chip treatment (ownerless levels: depth ≥ 2 when
  // n ≥ 3, and the ∞ chip)
  // width of one hue band in the stripe
  const stripeW = 4.5
  // width of the vivid left edge strip
  const edgeW = 4
  // thin diagonal stripes cycling every agent hue, one band each
  const everyoneStripe = `repeating-linear-gradient(135deg, ${agents
    .map((a, i) => `${agentColor(a, numAgents)} ${i * stripeW}px ${(i + 1) * stripeW}px`)
    .join(', ')})`
  // keeps the stripe vivid in the edge strip, faded across the body, so it
  // continues inward from the edge
  const everyoneMask = `linear-gradient(to right, #000 ${edgeW}px, #0000004d ${edgeW}px)`

  // the agent whose perspective is active, or null for the god's view
  const [focus, setFocus] = useState<number | null>(null)
  // number keys 1..n focus an agent, toggling off when it is already focused
  const toggleFocus = (a: number) => setFocus((f) => (f === a ? null : a))
  useNumberKeys(numAgents, toggleFocus)
  // lens depth k, Infinity for ∞. 2 by default: Ki and one step out
  const [depth, setDepth] = useState(2)

  const totalW = stageWidth(numAgents)
  const colCenter = (agent: number) => colX(agent) + colW / 2

  // horizontal bleed past the columns: full-width bands (the ω* highlight and
  // the event A bracket) extend this far on each side so they tuck behind the
  // box border, and the svg carries it as right-hand padding
  const bleed = 6
  const columnsSpan = { x: leftW - bleed, width: totalW - leftW + 2 * bleed }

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
  // margin. left and right always take the full pad (columns are gutter-
  // separated); vertically, an edge between two different cells takes half so
  // the halves match, while rows inside one cell stay seamless
  const cellPad = 4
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
  const eventRuns: string[][] = []
  model.worlds.forEach((w, i) => {
    if (!inE.has(w)) return
    if (i > 0 && inE.has(model.worlds[i - 1]))
      eventRuns[eventRuns.length - 1].push(w)
    else eventRuns.push([w])
  })
  // a run's bracket box: full row height, spanning every column with the bleed
  // so it tucks behind the box border
  const eventRunBox = (run: string[]) => {
    const y = worldY.get(run[0])! - rowGap / 2
    const yBot = worldY.get(run[run.length - 1])! + rowGap / 2
    return { x: columnsSpan.x, y, w: columnsSpan.width, h: yBot - y }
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

  // depth at which each world enters the focused agent's knowledge regress,
  // or null when it never does (outside Mₜ). depth 1 is Ki
  const depths = focus === null ? null : round.knowledge_depths[focus]
  const depthOf = (w: string) => depths?.[model.worlds.indexOf(w)] ?? null
  // the regress reaches Mₜ at maxDepth, so any deeper k shows the same
  const maxDepth = Math.max(1, ...(depths ?? []).map((d) => d ?? 0))
  const k = Math.min(depth, maxDepth)

  // the focused agent's regress chain
  const chain = focus === null || depths === null ? [] : regressChain(model, inS, depths)
  // the linking agent per world — a node's hue and root/non-root shape
  const viaAgent = viaAgentOf(chain)
  // the distinct agents that link a world in at each depth: the "via …" note
  // under the everyone chips, naming which agents do the linking work there
  const linkersByDepth = chain.reduce((m, s) => {
    if (s.viaAgent === null) return m
    const set = m.get(s.depth) ?? new Set<number>()
    set.add(s.viaAgent)
    return m.set(s.depth, set)
  }, new Map<number, Set<number>>())
  // the worlds lit at the current lens depth k
  const reached = depths === null ? new Set<string>() : reachedAt(model.worlds, depths, k)

  // the regress chain lives in the gap next to the focused column: the gap on
  // its right for most agents, the gap on its left when it is the last column,
  // and (for a lone agent, which has no gap) the prior region. `base` is the
  // column edge and `dir` says which way the chain grows out: +1 right, -1 left
  //
  // one node per world of Mₜ sits on a spine `nodeOff` off the edge, the depth
  // rides alongside as a number out near the neighbour, and the hop arcs bulge
  // into the space between, their apex kept left of the number by `hopExtMax`
  const nodeOff = 8
  const hopExtMax = Math.max(3, gap - nodeOff - 11)
  const chainSide =
    focus === null
      ? null
      : numAgents === 1
      ? { base: 8, dir: 1 as const }
      : focus < numAgents - 1
      ? { base: colX(focus) + colW, dir: 1 as const }
      : { base: colX(focus), dir: -1 as const }

  // Mₜ membership, the agent's-view common-knowledge cue. for the focused
  // agent i:
  //   ω ∈ Mₜ  ⟺  depthOf(ω) ≠ null
  // i.e. ω is in the common-knowledge component iff i's knowledge regress at
  // ω* reaches it at some finite depth. with no agent focused inM holds for
  // every world (treat Mₜ as all)
  //
  // Mₜ is a set of worlds, but a union of whole cells:
  //   Mₜ ⊆ Sₜ,   ω ∈ Mₜ ⟹ Pj(ω) ∩ Sₜ ⊆ Mₜ  for every agent j
  // so if one world of a cell is in Mₜ, all are, and inM is constant on each
  // cell; the cue is per cell
  const inM = (w: string) => focus === null || depthOf(w) !== null
  // grey outline for a cell ruled out of Sₜ
  const outM = '#9aa0a6'

  // a cell's common-knowledge state, from its first row i0:
  //   'in'       — in Mₜ: solid column hue
  //   'possible' — outside Mₜ but retaining a world of Sₜ: dashed column hue
  //   'ruled'    — outside Mₜ with no world of Sₜ: dashed grey
  const ckState = (agent: number, i0: number): 'in' | 'possible' | 'ruled' =>
    inM(model.worlds[i0])
      ? 'in'
      : cellOf(model, agent, model.worlds[i0]).some((w) => inS.has(w))
      ? 'possible'
      : 'ruled'

  // extra room on the right so the event-A corner label is not clipped
  const svgW = totalW + 2 * bleed + 12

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

  // god's-view outline weight, shared by the hollow blocks and the spine offset
  const godStroke = 13

  // god's view only: each cell as a hollow block in the agent's hue, the same
  // silhouette as a filled block but with its interior dropped. the stroke is
  // inset by half its width so it sits inside the footprint (no bleed into the
  // inter-cell gaps). hollow = fixed structure (how worlds are grouped), to set
  // it apart from the agent's view, where a fill carries the posterior
  const cellOutlines = (strokeW: number) =>
    agents.map((agent) =>
      cellRuns(agent).map(({ i0, i1 }) => {
        const r0 = cellRect(agent, i0)
        const r1 = cellRect(agent, i1)
        const h = r1.y + r1.height - r0.y
        return (
          <rect
            key={`cell-outline-${agent}-${i0}`}
            x={r0.x + strokeW / 2}
            y={r0.y + strokeW / 2}
            width={r0.width - strokeW}
            height={h - strokeW}
            fill="none"
            stroke={agentColor(agent, numAgents)}
            strokeWidth={strokeW}
            strokeOpacity={0.2}
          />
        )
      }),
    )

  // split (non-contiguous) cells of a column, each with the cell, its runs,
  // the lane x its spine and label share, and the visible spine segments.
  // cells stack in depth by partition order (first = nearest): each rides its
  // own lane, offset rightward by depth, and has the blocks of any nearer cell
  // carved out of its connector, so it reads as passing behind them
  const splitCellsOf = (agent: number) => {
    const partition = model.partitions[agent]
    // the partition cell owning each row; its index is the row's depth
    const ownerOf = model.worlds.map((w) => partition.findIndex((c) => c.includes(w)))
    const baseX = colX(agent) + cellPad + godStroke + 8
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

  // god's view only: the connector spines of a column's split cells, each a
  // vertical line in the agent's hue drawn on its visible (non-occluded)
  // segments, so the pieces read as one cell stacked behind the nearer ones
  const cellSpines = () =>
    agents.map((agent) => {
      const hue = agentColor(agent, numAgents)
      return splitCellsOf(agent).flatMap(({ segments, x }, i) =>
        segments.map((seg, j) => (
          <line
            key={`spine-${agent}-${i}-${j}`}
            x1={x}
            y1={seg.top}
            x2={x}
            y2={seg.bot}
            stroke={hue}
            strokeWidth={10}
            strokeOpacity={0.35}
          />
        )),
      )
    })

  // a thin outline in the agent's hue over the cell fill: one crisp border per
  // piece plus the carved thin connector segments, so a cell (especially a
  // split one) reads as one high-contrast shape. shared by both views; the
  // agent's view passes `tint`, `opacity` and `dash` so the outline carries Mₜ
  // (see ckState). Mₜ is a union of whole cells, so one test per cell suffices.
  // the wide spines stay god's-view only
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

  // cell labels: the {…} set for each cell, inked by `ink` (grey tracks the
  // same Mₜ membership as the cell's outline). a contiguous cell centres on
  // its whole block; a split cell would centre onto the empty rows between its
  // pieces, so instead it sits on the top piece, over the connector spine
  const cellLabels = (ink: (cell: string[]) => string = () => 'black') =>
    model.partitions.map((partition, agent) => {
      const spineOf = new Map(splitCellsOf(agent).map((s) => [s.cell, s]))
      return partition.map((cell) => {
        const split = spineOf.get(cell)
        const top = split?.runs[0]
        const x = split ? split.x : colCenter(agent)
        const y =
          top === undefined
            ? cellYOf(cell)
            : (worldY.get(model.worlds[top.i0])! +
                worldY.get(model.worlds[top.i1])!) /
              2
        return (
          <text
            key={`${agent}-${cell.join()}`}
            x={x}
            y={y + 3}
            textAnchor="middle"
            fontSize={FONT.tiny}
            fill={ink(cell)}
          >
            {`{${cell.join(',')}}`}
          </text>
        )
      })
    })

  // the ω label column, same geometry in both views so they line up. god's
  // view inks every world black and marks ω*; the agent's view greys worlds
  // outside Mₜ and strikes those out of Sₜ
  const worldLabels = (
    fill: (w: string) => string,
    content: (w: string) => string,
    style?: (w: string) => CSSProperties | undefined,
  ) =>
    model.worlds.map((w) => (
      <text
        key={w}
        x={priorW + labelW / 2}
        y={worldY.get(w)! + 4}
        textAnchor="middle"
        fontSize={FONT.small}
        fill={fill(w)}
        style={style?.(w)}
      >
        {content(w)}
      </text>
    ))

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

  // a glyph over the left region, bottom-aligned so it sits just above the
  // stage; labels the p(ω) and ω columns in both headers
  const leftGlyph = (width: number, glyph: ReactNode) => (
    <div
      style={{
        width,
        fontSize: `${FONT.small}px`,
        textAlign: 'center',
        alignSelf: 'flex-end',
      }}
    >
      {glyph}
    </div>
  )

  // an html column aligned to the svg grid: colW wide, gap-separated
  const colStyle = (a: number): CSSProperties => ({
    width: colW,
    marginLeft: a === 0 ? 0 : gap,
  })

  return (
    <div style={{ width: totalW }}>
      {/* god's-view header: the p(ω) and ω glyphs over the left region */}
      <div style={{ display: 'flex' }}>
        {leftGlyph(priorW, <>p(&omega;)</>)}
        {leftGlyph(labelW, <>&omega;</>)}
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
        {/* hollow blocks in each agent's hue: the god's view is fixed
            structure, so the cell carries no fill — only a thick, muted
            outline. the posterior tint lives in the agent's view below */}
        {cellOutlines(godStroke)}
        {/* wide muted spines tying the pieces of any split (non-contiguous)
            cell together */}
        {cellSpines()}
        {/* thin crisp outlines + connectors over the blocks, for contrast */}
        {cellCrisp()}
        {/* ω* highlight: a band behind the ω* row, bleeding past the box */}
        <rect
          x={columnsSpan.x}
          y={worldY.get(model.true_world)! - trueBand / 2}
          width={columnsSpan.width}
          height={trueBand}
          fill={trueColor}
          fillOpacity={0.32}
          stroke="none"
        />
        {worldLabels(
          () => 'black',
          (w) => w + (w === model.true_world ? '*' : ''),
        )}

        {cellLabels()}
        {columnsBorder()}
      </svg>

      {/* agent's-view header */}
      <div
        style={{
          display: 'flex',
          alignItems: 'flex-end',
          marginTop: rowGap / 2,
        }}
      >
        {/* the ω glyph */}
        <div style={{ width: priorW }} />
        {leftGlyph(labelW, <>&omega;</>)}
        {/* a focus button per agent over its qᵢ */}
        {agents.map((a) => (
          <div key={a} style={{ ...colStyle(a), textAlign: 'center' }}>
            <button
              onClick={() => toggleFocus(a)}
              style={{
                fontWeight: focus === a ? 'bold' : 'normal',
                color: 'black',
                background: agentColor(a, numAgents),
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

      {/* agent's view: ω labels and cells under the lens (full when none) */}
      <svg width={svgW} height={svgHeight}>
        {/* regress chain, with depth folded into the nodes. one node per world
            of Mₜ on a spine in the focused column's gutter: a seed square for
            each depth-1 root (the info cell Pi(ω*), in the focused agent's hue;
            the agent cannot tell ω* from the cell's other worlds, so no root is
            singled out), a filled dot for each deeper world (in the hue of the
            agent whose cell linked it in), and an open ring where the regress
            closes into Mₜ (max depth). a hop arc joins each non-root to its
            parent, coloured by that linking agent, and the depth rides
            alongside as a number. each world's hue is its one linking agent,
            so it is one hue from the depth chip's everyone band, not the whole
            band. everything past the chosen depth k fades, so raising k lights
            the next level */}
        {chainSide && (
          <>
            {/* the common-knowledge symbol Mₜ heads the chain's gutter, naming
                the set the chain spans */}
            {(() => {
              const { base, dir } = chainSide
              return (
                <text
                  x={base + (dir * gap) / 2}
                  y={top - 8}
                  textAnchor="middle"
                  fontSize={FONT.label}
                  fill="black"
                >
                  M{sub(round.round)}
                </text>
              )
            })()}
            {/* hop arcs first, so the nodes sit on top of them */}
            {chain.map((s) => {
              if (s.parent === null || s.viaAgent === null) return null
              const { base, dir } = chainSide
              const spineX = base + dir * nodeOff
              const yP = worldY.get(s.parent)!
              const yC = worldY.get(s.world)!
              const rows = Math.abs(yC - yP) / rowGap
              // bulge outward off the spine, wider for longer hops; the curve's
              // apex (control point is twice the apex) stays left of the number
              const ext = Math.max(3, Math.min(hopExtMax, 4 + 2 * rows))
              const cx = spineX + dir * 2 * ext
              const active = reached.has(s.world)
              return (
                <path
                  key={`hop-${s.world}`}
                  d={`M ${spineX} ${yP} Q ${cx} ${(yP + yC) / 2} ${spineX} ${yC}`}
                  fill="none"
                  stroke={agentColor(s.viaAgent, numAgents)}
                  strokeWidth={1.5}
                  strokeOpacity={active ? 0.7 : 0.15}
                />
              )
            })}
            {/* nodes + depth numbers, one per world of Mₜ */}
            {model.worlds.map((w) => {
              const d = depthOf(w)
              if (d === null) return null
              const { base, dir } = chainSide
              const spineX = base + dir * nodeOff
              const y = worldY.get(w)!
              const active = reached.has(w)
              const op = active ? 1 : 0.25
              // a null linking agent marks a root (depth-1 info cell); it and
              // its parent are set together in the chain
              const via = viaAgent.get(w) ?? null
              const isRoot = via === null
              // roots take the focused agent's own hue (its info cell); deeper
              // worlds take the hue of the agent whose cell linked them in
              const paint =
                via === null
                  ? agentColor(focus!, numAgents)
                  : agentColor(via, numAgents)
              const digitX = dir === 1 ? base + gap - 2 : base - gap + 2
              return (
                <g key={`node-${w}`}>
                  {isRoot ? (
                    <rect
                      x={spineX - 2.5}
                      y={y - 2.5}
                      width={5}
                      height={5}
                      fill={paint}
                      fillOpacity={op}
                      stroke="none"
                    />
                  ) : (
                    <circle cx={spineX} cy={y} r={2.5} fill={paint} fillOpacity={op} />
                  )}
                  {d === maxDepth && (
                    <circle
                      cx={spineX}
                      cy={y}
                      r={5}
                      fill="none"
                      stroke={paint}
                      strokeOpacity={op}
                    />
                  )}
                  <text
                    x={digitX}
                    y={y + 4}
                    textAnchor={dir === 1 ? 'end' : 'start'}
                    fontSize={FONT.tiny}
                    fill={active ? 'black' : '#bbb'}
                  >
                    {d}
                  </text>
                </g>
              )
            })}
          </>
        )}
        {worldLabels(
          (w) => (inM(w) ? 'black' : '#999'),
          (w) => w,
          (w) => struck(inS.has(w)),
        )}
        {/* cells: the fill is pure posterior — full agent hue, alpha = the
            cell's posterior for A (none when the cell is empty in Sₜ) */}
        {cellBackgrounds((agent) => agentColor(agent, numAgents))}
        {/* the same crisp outline as the god's view, its colour and dash now
            carrying the cell's common-knowledge state (see ckState) */}
        {cellCrisp(
          (agent, i0) =>
            ckState(agent, i0) === 'ruled' ? outM : agentColor(agent, numAgents),
          (agent, i0) => (ckState(agent, i0) === 'ruled' ? 0.45 : 0.8),
          (agent, i0) => ckState(agent, i0) !== 'in',
        )}
        {cellLabels((cell) => (cell.some(inM) ? 'black' : '#999'))}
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

      {/* depth control: step through the focused agent's nested knowledge */}
      <div
        style={{
          display: 'flex',
          alignItems: 'flex-start',
          gap: '4px',
          minHeight: '24px',
          fontSize: `${FONT.small}px`,
        }}
      >
        <div style={{ width: leftW }} />
        {focus === null ? (
          <span style={{ color: '#999' }}>
            focus an agent to step through its knowledge depths
          </span>
        ) : (
          <>
            {/* one chip per depth 1..maxDepth from depthGloss's "knows that"
                clauses: filled while within k, accented on the left by that
                step's agent hue, or the everyone band for the ownerless levels
                (depth ≥ 2 when n ≥ 3) and the ∞ chip */}
            {(() => {
              const clauses = depthGloss(maxDepth, focus, numAgents).split(' that ')
              // hue for step i, mirroring depthGloss's alternation; null is
              // "everyone" (no single hue)
              const stepAgent = (i: number): number | null =>
                numAgents >= 3
                  ? i === 0
                    ? focus
                    : null
                  : i % 2 === 0
                    ? focus
                    : numAgents === 1
                      ? focus
                      : 1 - focus
              return Array.from({ length: maxDepth }, (_, i) => {
                const n = i + 1
                const isInf = n === maxDepth
                // ∞ (deepest level) is active once k reaches maxDepth
                const active = isInf ? k === maxDepth : k === n
                const filled = n <= k
                const agent = isInf ? null : stepAgent(i)
                // a null agent is an ownerless level: the everyone stripes
                // (painted below), else a single-hue edge + faded hue body
                const everyone = agent === null
                const hue = everyone ? '' : agentColor(agent, numAgents)
                // the agents that link worlds in at this depth (everyone chips)
                const linkers = [...(linkersByDepth.get(n) ?? [])].sort((a, b) => a - b)
                return (
                  <div
                    key={n}
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                    }}
                  >
                    <button
                      onClick={() => setDepth(isInf ? Infinity : n)}
                      style={{
                        position: 'relative',
                        overflow: 'hidden',
                        fontWeight: active ? 'bold' : 'normal',
                        color: 'black',
                        opacity: filled ? 1 : 0.4,
                        backgroundImage: everyone
                          ? undefined
                          : `linear-gradient(${hue}, ${hue})`,
                        backgroundSize: everyone ? undefined : '3px 100%',
                        backgroundPosition: everyone ? undefined : 'left center',
                        backgroundRepeat: 'no-repeat',
                        backgroundColor:
                          !everyone && filled
                            ? `${hue}${active ? '40' : '1f'}`
                            : 'white',
                        border: '1px solid #ddd',
                        borderRadius: '3px',
                        padding: '0 6px 0 9px',
                        cursor: 'pointer',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {/* everyone: the stripe layer, faded past the edge */}
                      {everyone && (
                        <span
                          aria-hidden
                          style={{
                            position: 'absolute',
                            inset: 0,
                            backgroundImage: everyoneStripe,
                            WebkitMaskImage: everyoneMask,
                            maskImage: everyoneMask,
                            pointerEvents: 'none',
                          }}
                        />
                      )}
                      <span style={{ position: 'relative' }}>
                        {isInf ? '\u221e common knowledge' : clauses[i]}
                      </span>
                    </button>
                    {everyone && linkers.length > 0 && (
                      <span
                        style={{
                          fontSize: `${FONT.tiny}px`,
                          color: '#aaa',
                          marginTop: '1px',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        via {linkers.map((a) => a + 1).join(' & ')}
                      </span>
                    )}
                  </div>
                )
              })
            })()}
            <span style={{ color: '#999' }}>
              &infin; = M{sub(round.round)}, reached at depth {maxDepth}
            </span>
          </>
        )}
      </div>

      {/* footer: Pi* is the cell holding ω* (struck outside Sₜ). per agent:
          its own Pi*, then per other agent j its Pj* — "= C" if known,
          "∈ { … }" if one of several */}
      <div style={{ display: 'flex', alignItems: 'flex-start' }}>
        <div style={{ width: leftW }} />
        {agents.map((a) => {
          const ownCell = cellOf(model, a, model.true_world)
          const others = agents.filter((j) => j !== a)
          return (
            <div
              key={a}
              style={{ ...colStyle(a), padding: '2px', fontSize: `${FONT.small}px` }}
            >
              <div>
                P{sub(a + 1)}* = {'{'}
                {ownCell.map((w, i) => (
                  <span key={w}>
                    {i > 0 && ', '}
                    <span style={struck(inS.has(w))}>{w}</span>
                  </span>
                ))}
                {'}'}
              </div>
              {others.map((j) => {
                const cells = round.belief_cells[a][j]
                const known = cells.length === 1
                return (
                  <div key={j} style={{ marginLeft: 8 }}>
                    P{sub(j + 1)}* {known ? '=' : '\u2208'}{' '}
                    {known ? asSet(cells[0]) : `{ ${cells.map(asSet).join(', ')} }`}
                  </div>
                )
              })}
            </div>
          )
        })}
      </div>
    </div>
  )
}
