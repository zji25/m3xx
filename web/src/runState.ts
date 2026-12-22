// the run view's state

import { exampleById, type Example } from './model/examples'
import { arity, type ModelInput } from './model/model'
import type { Segment, Shift } from './model/shift'
import { maxDepthOf, type Round } from './model/trace'
import { readJson, removeLocal, writeJson } from './lib/storage'

// the layers of one run in dependency order: the static model, the
// announce-and-revise dynamics on it, the ground shift between runs
export const STAGES = ['setup', 'run', 'shift'] as const
export type Stage = (typeof STAGES)[number]

// how the worlds are drawn: every Pᵢ as a column of cells (the run stage only),
// every Rᵢ as links between worlds, or agent i's Pᵢ or Rᵢ alone, by its index
export type View = 'grid' | 'graph' | number

// `round` is within segment `seg`. `agent` is null for god's view; `depth` is
// Infinity for common knowledge (∞), a finite k for a lens depth below the
// terminal level. `coord` is the coordinate of f: Ω → ℚᵏ the scene shows in
// depth (0 for a scalar target)
export interface RunState {
  ex: string
  stage: Stage
  seg: number
  round: number
  agent: number | null
  depth: number
  coord: number
  view: View
}

// the letter each part of the view goes by in a link
export const LINK_KEY = {
  ex: 'e',
  stage: 's',
  seg: 'g',
  round: 'r',
  agent: 'a',
  depth: 'd',
  coord: 'c',
  view: 'v',
} as const satisfies Record<keyof RunState, string>

const STORAGE_KEY = 'm3xx:run'
const SHIFTS_KEY = 'm3xx:shifts'

// the run's rounds across every segment on one axis, each at a global index
export interface RoundAxis {
  // rounds summed across every segment
  total: number
  segmentCount: number
  // where each segment past the first starts
  starts: number[]
  // the segment owning a global index
  segmentOf: (index: number) => number
  // a global index as its segment and the round within it
  locate: (index: number) => { seg: number; round: number }
  // a segment and within-segment round as a global index
  indexOf: (seg: number, round: number) => number
  // a segment's first and last global index
  range: (seg: number) => { first: number; last: number }
}

export function roundAxis(segmentLengths: number[]): RoundAxis {
  const offsets: number[] = []
  let offset = 0
  for (const len of segmentLengths) {
    offsets.push(offset)
    offset += len
  }
  const total = offset
  const segmentCount = segmentLengths.length
  const segmentOf = (index: number) => {
    let seg = segmentCount - 1
    while (seg > 0 && index < offsets[seg]) seg -= 1
    return seg
  }
  return {
    total,
    segmentCount,
    starts: offsets.slice(1),
    segmentOf,
    locate: (index) => {
      const seg = segmentOf(index)
      return { seg, round: index - offsets[seg] }
    },
    indexOf: (seg, round) => offsets[seg] + round,
    range: (seg) => ({
      first: offsets[seg],
      last: (seg === segmentCount - 1 ? total : offsets[seg + 1]) - 1,
    }),
  }
}

// the one place the terminal level maps to common knowledge (∞)
export function normalizeDepth(depth: number, maxDepth: number): number {
  return depth === Infinity || depth >= maxDepth ? Infinity : depth
}

function clampRound(round: number, count: number): number {
  if (!Number.isFinite(round)) return 0
  return Math.max(0, Math.min(count - 1, round))
}

// the selected coordinate, clamped into 0..k-1 (0 when absent or out of range)
function clampCoord(raw: string | undefined, k: number): number {
  if (raw === undefined) return 0
  const coord = Number(raw) - 1
  if (!Number.isInteger(coord) || coord < 0 || coord >= k) return 0
  return coord
}

export function parseAgent(raw: string | undefined, numAgents: number): number | null {
  if (raw === undefined) return null
  const oneBased = Number(raw)
  if (!Number.isInteger(oneBased)) return null
  const agent = oneBased - 1
  if (agent < 0 || agent >= numAgents) return null
  return agent
}

// a missing depth is common knowledge (∞), as is any depth while unfocused
function parseDepth(
  raw: string | undefined,
  agent: number | null,
  round: Round,
): number {
  if (agent === null || raw === undefined) return Infinity
  const depth = Number(raw)
  if (!Number.isInteger(depth) || depth < 1) return Infinity
  return normalizeDepth(depth, maxDepthOf(round, agent))
}

// a ground shift starts only where the run has ended: the last segment's
// terminal, stable round
export function canShiftAt(segments: Segment[], seg: number, round: number): boolean {
  const { rounds } = segments[seg]
  return seg === segments.length - 1 && round === rounds.length - 1 && rounds[round].stable
}

// the shift stage gives way to the run stage wherever no shift can start
function clampStage(stage: Stage, segments: Segment[], seg: number, round: number): Stage {
  return stage === 'shift' && !canShiftAt(segments, seg, round) ? 'run' : stage
}

// a view that names no stage is a run being read, so it opens on the run stage
function parseStage(raw: unknown): Stage {
  return STAGES.find((s) => s === raw) ?? 'run'
}

function clampView(view: View, numAgents: number): View {
  return typeof view === 'number' ? Math.min(view, numAgents - 1) : view
}

function parseView(raw: string | undefined, numAgents: number): View {
  if (raw === 'graph') return 'graph'
  const oneBased = Number(raw)
  if (!Number.isInteger(oneBased) || oneBased < 1) return 'grid'
  return clampView(oneBased - 1, numAgents)
}

// read the state out of a link, clamped against the segments
export function parseRunState(
  params: Record<string, string>,
  segments: Segment[],
): RunState {
  const ex = exampleById(params[LINK_KEY.ex]).id
  const seg = clampRound(Number(params[LINK_KEY.seg]), segments.length)
  const segment = segments[seg]
  const round = clampRound(Number(params[LINK_KEY.round]), segment.rounds.length)
  const agent = parseAgent(params[LINK_KEY.agent], segment.model.partitions.length)
  const depth = parseDepth(params[LINK_KEY.depth], agent, segment.rounds[round])
  const coord = clampCoord(params[LINK_KEY.coord], arity(segment.model))
  const stage = clampStage(parseStage(params[LINK_KEY.stage]), segments, seg, round)
  const view = parseView(params[LINK_KEY.view], segment.model.partitions.length)
  return { ex, stage, seg, round, agent, depth, coord, view }
}

// the minimal param map for the url, leaving out parts at their default
export function toRouteParams(state: RunState): Record<string, string> {
  const params: Record<string, string> = {
    [LINK_KEY.ex]: state.ex,
  }
  if (state.stage !== 'run') params[LINK_KEY.stage] = state.stage
  if (state.seg > 0) params[LINK_KEY.seg] = String(state.seg)
  params[LINK_KEY.round] = String(state.round)
  if (state.agent !== null) {
    params[LINK_KEY.agent] = String(state.agent + 1)
    if (state.depth !== Infinity) params[LINK_KEY.depth] = String(state.depth)
  }
  if (state.coord > 0) params[LINK_KEY.coord] = String(state.coord + 1)
  if (state.view !== 'grid') {
    params[LINK_KEY.view] = String(state.view === 'graph' ? 'graph' : state.view + 1)
  }
  return params
}

// change example: start over, but never unfocus, and keep the view. a fresh run
// has nothing to shift yet, so the shift stage falls back to the run stage
export function withExample(state: RunState, nextExample: Example): RunState {
  const numAgents = nextExample.model.partitions.length
  return {
    ex: nextExample.id,
    stage: state.stage === 'shift' ? 'run' : state.stage,
    seg: 0,
    round: 0,
    agent: state.agent === null ? null : Math.min(state.agent, numAgents - 1),
    depth: Infinity,
    coord: 0,
    view: clampView(state.view, numAgents),
  }
}

// switch stage, staying at the same point of the run
export function withStage(state: RunState, stage: Stage, segments: Segment[]): RunState {
  return { ...state, stage: clampStage(stage, segments, state.seg, state.round) }
}

// pick the coordinate, clamped to the target's arity
export function withCoord(state: RunState, coord: number, model: ModelInput): RunState {
  const k = arity(model)
  return { ...state, coord: Math.max(0, Math.min(k - 1, coord)) }
}

export function withView(state: RunState, view: View): RunState {
  return { ...state, view }
}

// jump to a segment and within-segment round, keeping focus and promoting
// depth to ∞ when the target round's terminal level cannot show it
export function withSegment(
  state: RunState,
  nextSeg: number,
  segments: Segment[],
  nextRound = 0,
): RunState {
  const seg = clampRound(nextSeg, segments.length)
  const segment = segments[seg]
  const round = clampRound(nextRound, segment.rounds.length)
  const depth =
    state.agent === null
      ? Infinity
      : normalizeDepth(state.depth, maxDepthOf(segment.rounds[round], state.agent))
  return { ...state, stage: clampStage(state.stage, segments, seg, round), seg, round, depth }
}

// change round within the active segment
export function withRound(
  state: RunState,
  nextRound: number,
  segments: Segment[],
): RunState {
  const segment = segments[state.seg]
  const round = clampRound(nextRound, segment.rounds.length)
  const depth =
    state.agent === null
      ? Infinity
      : normalizeDepth(state.depth, maxDepthOf(segment.rounds[round], state.agent))
  return { ...state, stage: clampStage(state.stage, segments, state.seg, round), round, depth }
}

// click an agent: toggle focus off when it is the focused one, enter focus at
// common knowledge from god's view, or switch agents keeping a shown depth
export function withToggleAgent(
  state: RunState,
  clickedAgent: number,
  round: Round,
): RunState {
  if (state.agent === clickedAgent) return { ...state, agent: null, depth: Infinity }
  if (state.agent === null) {
    return { ...state, agent: clickedAgent, depth: Infinity }
  }
  return {
    ...state,
    agent: clickedAgent,
    depth: normalizeDepth(state.depth, maxDepthOf(round, clickedAgent)),
  }
}

// step the lens depth, irrelevant while unfocused
export function withDepth(
  state: RunState,
  nextDepth: number,
  round: Round,
): RunState {
  if (state.agent === null) return { ...state, depth: Infinity }
  return {
    ...state,
    depth: normalizeDepth(nextDepth, maxDepthOf(round, state.agent)),
  }
}

// the last run view, restored for a visit with no params
export function saveRunState(state: RunState): void {
  writeJson(STORAGE_KEY, state)
}

export function loadSavedRunState(): RunState | null {
  const value = readJson<{
    ex?: unknown
    stage?: unknown
    seg?: unknown
    round?: unknown
    agent?: unknown
    depth?: unknown
    coord?: unknown
    view?: unknown
  }>(STORAGE_KEY)
  if (value === null) return null
  if (typeof value.ex !== 'string' || typeof value.round !== 'number') return null
  const seg = typeof value.seg === 'number' ? value.seg : 0
  const agent = typeof value.agent === 'number' ? value.agent : null
  const depth = typeof value.depth === 'number' ? value.depth : Infinity
  const coord = typeof value.coord === 'number' ? value.coord : 0
  const view = value.view === 'graph' || typeof value.view === 'number' ? value.view : 'grid'
  return {
    ex: value.ex,
    stage: parseStage(value.stage),
    seg,
    round: value.round,
    agent,
    depth,
    coord,
    view,
  }
}

// the authored ground shifts for the current example, so a reload restores the
// later segments alongside `seg` and `round`
export function saveShifts(ex: string, shifts: Shift[][]): void {
  if (shifts.length === 0) removeLocal(SHIFTS_KEY)
  else writeJson(SHIFTS_KEY, { ex, shifts })
}

export function loadSavedShifts(ex: string): Shift[][] {
  const value = readJson<{ ex?: unknown; shifts?: unknown }>(SHIFTS_KEY)
  if (value === null) return []
  if (value.ex !== ex || !Array.isArray(value.shifts)) return []
  return value.shifts as Shift[][]
}
