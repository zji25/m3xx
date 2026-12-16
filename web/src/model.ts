// the model input format (see engine/src/model.rs) and helpers over it

import { event, withAlpha } from './colors'
import { parseQ } from './trace'

export interface ModelInput {
  worlds: string[]
  prior: string[]
  // one partition per agent; each partition is a list of cells; each cell is
  // a list of world labels
  partitions: string[][][]
  // the target f, one value per world in `worlds` order. agents announce
  // E[f | Pᵢ(ω) ∩ Sₜ]; the event A is the case f = 1_A
  target: string[]
  true_world: string
}

// the cell of `agent`'s partition that contains `label`, ignoring
// announcements. every world is in exactly one cell, so this always hits
export function cellOf(model: ModelInput, agent: number, label: string): string[] {
  return model.partitions[agent].find((cell) => cell.includes(label)) ?? []
}

// render a set of labels as {a, b, c}
export function asSet(labels: string[]): string {
  return `{${labels.join(', ')}}`
}

// the {f = 1} set, i.e. A when f = 1_A
function membersOfA(model: ModelInput): string[] {
  return model.worlds.filter((_, i) => model.target[i] === '1')
}

// the distinct values f takes, in ascending order, as their exact strings
function distinctFValues(model: ModelInput): string[] {
  const seen = new Map<number, string>()
  model.target.forEach((v) => {
    if (!seen.has(parseQ(v))) seen.set(parseQ(v), v)
  })
  return [...seen.entries()].sort((a, b) => a[0] - b[0]).map(([, v]) => v)
}

// f's span as [low, high]: the numeric extremes with their exact strings,
// labelling the axis. the posterior E[f | ·] lives inside this range, so the
// charts and tints scale to it. for an indicator it is [0, 1]
export interface FRange {
  lo: number
  hi: number
  loLabel: string
  hiLabel: string
}

function fRange(model: ModelInput): FRange {
  let lo = model.target[0]
  let hi = model.target[0]
  for (const v of model.target) {
    if (parseQ(v) < parseQ(lo)) lo = v
    if (parseQ(v) > parseQ(hi)) hi = v
  }
  return { lo: parseQ(lo), hi: parseQ(hi), loLabel: lo, hiLabel: hi }
}

// how f reads on screen; the discriminant every surface branches on, in the
// order the classifier tries them
export type TargetDisplay =
  // f = 1_A: the event A describes f, read as a probability
  | { kind: 'indicator'; A: string[] }
  // a richer f in [0, 1], read as a degree of safety; tinted by value (beyond
  // 1976/1982)
  | { kind: 'safety' }
  // a richer f whose range crosses zero, read as a gain/loss
  | { kind: 'signed' }
  // any other richer f, read as an expectation of its values f(ω)
  | { kind: 'valued' }

// the safety reading is honoured only when f's values really sit in [0, 1]
function classifyDisplay(
  model: ModelInput,
  values: string[],
  range: FRange,
  opts: { safety?: boolean },
): TargetDisplay {
  if (values.every((v) => v === '0' || v === '1'))
    return { kind: 'indicator', A: membersOfA(model) }
  if (opts.safety && range.lo >= 0 && range.hi <= 1) return { kind: 'safety' }
  if (range.lo < 0 && range.hi > 0) return { kind: 'signed' }
  return { kind: 'valued' }
}

// a safety eval's value → colour map, shared so the f(ω) column and the charts
// grade the same blue. the value's place in f's range sets its blue, floored so
// the lowest stays legible; scaling to the range extends it to any f
function safetyTint(range: FRange): (v: number) => string {
  const { lo, hi } = range
  const floor = 0.35
  return (v) => withAlpha(event, floor + (1 - floor) * (hi === lo ? 1 : (v - lo) / (hi - lo)))
}

// the one descriptor of f, built once per model and read, never recomputed, by
// every surface that shows f
export interface TargetProfile {
  range: FRange
  values: string[]
  display: TargetDisplay
  // a value → colour tint when f carries one (a safety eval)
  tint?: (v: number) => string
}

export function buildTargetProfile(
  model: ModelInput,
  opts: { safety?: boolean } = {},
): TargetProfile {
  const values = distinctFValues(model)
  const range = fRange(model)
  const display = classifyDisplay(model, values, range, opts)
  const tint = display.kind === 'safety' ? safetyTint(range) : undefined
  return { range, values, display, tint }
}

// the clause after the `f` symbol, shared so the top bar and conversation
// header never drift
export function targetSummary(targetProfile: TargetProfile): string {
  const d = targetProfile.display
  switch (d.kind) {
    case 'indicator':
      return `= 1_A, A = ${asSet(d.A)}`
    case 'safety':
      return `: Ω → [0, 1], f(ω) ∈ ${asSet(targetProfile.values)}`
    case 'signed':
    case 'valued':
      return `: Ω → ℚ, f(ω) ∈ ${asSet(targetProfile.values)}`
  }
}
