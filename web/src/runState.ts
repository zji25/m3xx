// the run view's state: which example, round, focused agent and lens depth

import { clampRound, exampleById, type Example } from './examples'
import type { ModelInput } from './model'
import type { Round, Trace } from './trace'

// the whole run view in one object. `agent` is null for god's view; `depth` is
// Infinity for common knowledge (∞), a finite k for a lens depth below the
// terminal level
export interface RunState {
  ex: string
  round: number
  agent: number | null
  depth: number
}

const STORAGE_KEY = 'm3xx:run'

// where agent a's knowledge regress at ω* closes into Mₜ: any deeper depth is
// the same view
export function maxDepthOf(round: Round, agent: number): number {
  return Math.max(1, ...round.knowledge_depths[agent].map((d) => d ?? 0))
}

// a finite depth at or past the terminal level is common knowledge
export function normalizeDepth(depth: number, maxDepth: number): number {
  return depth === Infinity || depth >= maxDepth ? Infinity : depth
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

// read the state out of the url params, clamped against the trace and model
export function parseRunState(
  params: Record<string, string>,
  trace: Trace,
  model: ModelInput,
): RunState {
  const ex = exampleById(params.ex).id
  const round = clampRound(Number(params.round), trace.rounds.length)
  const agent = parseAgent(params.agent, model.partitions.length)
  const depth = parseDepth(params.depth, agent, trace.rounds[round])
  return { ex, round, agent, depth }
}

// the minimal param map for the url: `agent` only when focused, `depth` only
// when focused and finite (∞ is the absent default)
export function toRouteParams(state: RunState): Record<string, string> {
  const params: Record<string, string> = {
    ex: state.ex,
    round: String(state.round),
  }
  if (state.agent !== null) {
    params.agent = String(state.agent + 1)
    if (state.depth !== Infinity) params.depth = String(state.depth)
  }
  return params
}

// change example: start at round 0 and common knowledge, keeping focus on a
// clamped agent (never unfocusing)
export function withExample(state: RunState, nextExample: Example): RunState {
  const numAgents = nextExample.model.partitions.length
  return {
    ex: nextExample.id,
    round: 0,
    agent: state.agent === null ? null : Math.min(state.agent, numAgents - 1),
    depth: Infinity,
  }
}

// change round within an example: keep the focus, promote the depth to ∞ when
// the new round's terminal level cannot show it
export function withRound(
  state: RunState,
  nextRound: number,
  roundCount: number,
  trace: Trace,
): RunState {
  const round = clampRound(nextRound, roundCount)
  const depth =
    state.agent === null
      ? Infinity
      : normalizeDepth(state.depth, maxDepthOf(trace.rounds[round], state.agent))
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

// the last run view, restored for a bare `#/` with no params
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
      round?: unknown
      agent?: unknown
      depth?: unknown
    }
    if (typeof value.ex !== 'string' || typeof value.round !== 'number') return null
    const agent = typeof value.agent === 'number' ? value.agent : null
    const depth = typeof value.depth === 'number' ? value.depth : Infinity
    return { ex: value.ex, round: value.round, agent, depth }
  } catch {
    return null
  }
}
