// the run view's state: which example, segment, round, focused agent and lens
// depth

import { clampRound, exampleById, type Example } from './examples'
import { arity, type ModelInput } from './model'
import type { Segment, Shift } from './shift'
import { maxDepthOf, type Round } from './trace'

// the whole run view in one object. `seg` selects a run segment and `round` is
// within that segment. `agent` is null for god's view; `depth` is Infinity for
// common knowledge (∞), a finite k for a lens depth below the terminal level.
// `coord` is the coordinate of f: Ω → ℚᵏ the scene shows in depth (0 for a
// scalar target)
export interface RunState {
  ex: string
  seg: number
  round: number
  agent: number | null
  depth: number
  coord: number
}

const STORAGE_KEY = 'm3xx:run'
const SHIFTS_KEY = 'm3xx:shifts'
const DOCK_KEY = 'm3xx:dock'

// the run's rounds across every segment on one axis, each at a global index.
// converts that index to and from a (segment, round) pair and locates the
// segment boundaries the rail and charts mark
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

// the one place the terminal level maps to common knowledge (∞): callers pass
// a plain finite depth and let this collapse it
export function normalizeDepth(depth: number, maxDepth: number): number {
  return depth === Infinity || depth >= maxDepth ? Infinity : depth
}

// the selected coordinate, clamped into 0..k-1 (0 when absent or out of range)
function clampCoord(raw: string | undefined, k: number): number {
  if (raw === undefined) return 0
  const coord = Number(raw) - 1
  if (!Number.isInteger(coord) || coord < 0 || coord >= k) return 0
  return coord
}

function parseAgent(raw: string | undefined, numAgents: number): number | null {
  if (raw === undefined) return null
  const oneBased = Number(raw)
  if (!Number.isInteger(oneBased)) return null
  const agent = oneBased - 1
  if (agent < 0 || agent >= numAgents) return null
  return agent
}

// a missing depth is common knowledge (∞); a finite one is normalized so a
// value at or past the terminal level reads ∞. ∞ while unfocused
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

// read the state out of the url params, clamped against the segments
export function parseRunState(
  params: Record<string, string>,
  segments: Segment[],
): RunState {
  const ex = exampleById(params.ex).id
  const seg = clampRound(Number(params.seg), segments.length)
  const segment = segments[seg]
  const round = clampRound(Number(params.round), segment.rounds.length)
  const agent = parseAgent(params.agent, segment.model.partitions.length)
  const depth = parseDepth(params.depth, agent, segment.rounds[round])
  const coord = clampCoord(params.coord, arity(segment.model))
  return { ex, seg, round, agent, depth, coord }
}

// the minimal param map for the url: `seg` only past segment 0, `agent` only
// when focused, `depth` only when focused and finite (∞ is the absent default)
export function toRouteParams(state: RunState): Record<string, string> {
  const params: Record<string, string> = {
    ex: state.ex,
  }
  if (state.seg > 0) params.seg = String(state.seg)
  params.round = String(state.round)
  if (state.agent !== null) {
    params.agent = String(state.agent + 1)
    if (state.depth !== Infinity) params.depth = String(state.depth)
  }
  if (state.coord > 0) params.coord = String(state.coord + 1)
  return params
}

// change example: start at segment 0, round 0 and common knowledge, keeping
// focus on a clamped agent (never unfocusing)
export function withExample(state: RunState, nextExample: Example): RunState {
  const numAgents = nextExample.model.partitions.length
  return {
    ex: nextExample.id,
    seg: 0,
    round: 0,
    agent: state.agent === null ? null : Math.min(state.agent, numAgents - 1),
    depth: Infinity,
    coord: 0,
  }
}

// pick the coordinate the scene shows in depth, clamped to the target's arity
export function withCoord(state: RunState, coord: number, model: ModelInput): RunState {
  const k = arity(model)
  return { ...state, coord: Math.max(0, Math.min(k - 1, coord)) }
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
  return { ...state, seg, round, depth }
}

// change round within the active segment: keep the focus, promote the depth to
// ∞ when the new round's terminal level cannot show it
export function withRound(
  state: RunState,
  nextRound: number,
  segment: Segment,
): RunState {
  const round = clampRound(nextRound, segment.rounds.length)
  const depth =
    state.agent === null
      ? Infinity
      : normalizeDepth(state.depth, maxDepthOf(segment.rounds[round], state.agent))
  return { ...state, round, depth }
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

// step the lens depth, promoting to ∞ at the terminal level. depth is
// irrelevant while unfocused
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

// the last run view, restored for a bare visit with no params
export function saveRunState(state: RunState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch {
    // storage may be blocked; the url still carries the state
  }
}

export function loadSavedRunState(): RunState | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (raw === null) return null
    const value = JSON.parse(raw) as {
      ex?: unknown
      seg?: unknown
      round?: unknown
      agent?: unknown
      depth?: unknown
      coord?: unknown
    }
    if (typeof value.ex !== 'string' || typeof value.round !== 'number') return null
    const seg = typeof value.seg === 'number' ? value.seg : 0
    const agent = typeof value.agent === 'number' ? value.agent : null
    const depth = typeof value.depth === 'number' ? value.depth : Infinity
    const coord = typeof value.coord === 'number' ? value.coord : 0
    return { ex: value.ex, seg, round: value.round, agent, depth, coord }
  } catch {
    return null
  }
}

// the width the user pinned the right dock to, or null to let it fit the
// convergence funnels
export function saveDockWidth(width: number | null): void {
  try {
    if (width === null) window.localStorage.removeItem(DOCK_KEY)
    else window.localStorage.setItem(DOCK_KEY, String(width))
  } catch {
    // storage may be blocked
  }
}

export function loadDockWidth(): number | null {
  try {
    const raw = window.localStorage.getItem(DOCK_KEY)
    if (raw === null) return null
    const width = Number(raw)
    return Number.isFinite(width) ? width : null
  } catch {
    return null
  }
}

// the authored ground shifts for the current example, so a reload restores the
// later segments alongside `seg` and `round`
export function saveShifts(ex: string, shifts: Shift[][]): void {
  try {
    if (shifts.length === 0) window.localStorage.removeItem(SHIFTS_KEY)
    else window.localStorage.setItem(SHIFTS_KEY, JSON.stringify({ ex, shifts }))
  } catch {
    // storage may be blocked
  }
}

export function loadSavedShifts(ex: string): Shift[][] {
  try {
    const raw = window.localStorage.getItem(SHIFTS_KEY)
    if (raw === null) return []
    const value = JSON.parse(raw) as { ex?: unknown; shifts?: unknown }
    if (value.ex !== ex || !Array.isArray(value.shifts)) return []
    return value.shifts as Shift[][]
  } catch {
    return []
  }
}
