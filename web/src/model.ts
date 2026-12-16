// the model input format (see engine/src/model.rs) and helpers over it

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

// how f reads on screen; the discriminant every surface branches on. a new
// kind of f adds a variant here, then fills its arm at each surface
export type TargetDisplay =
  // f = 1_A: the event A describes f, read as a probability
  | { kind: 'indicator'; A: string[] }
  // a richer f: its per-world values f(ω), read as an expectation
  | { kind: 'valued' }

// the one descriptor of f, built once per model and read, never recomputed, by
// every surface that shows f
export interface TargetProfile {
  range: FRange
  values: string[]
  display: TargetDisplay
}

export function buildTargetProfile(model: ModelInput): TargetProfile {
  const values = distinctFValues(model)
  const indicator = values.every((v) => v === '0' || v === '1')
  return {
    range: fRange(model),
    values,
    display: indicator ? { kind: 'indicator', A: membersOfA(model) } : { kind: 'valued' },
  }
}

// the clause after the `f` symbol, shared so the top bar and conversation
// header never drift
export function targetSummary(targetProfile: TargetProfile): string {
  const d = targetProfile.display
  switch (d.kind) {
    case 'indicator':
      return `= 1_A, A = ${asSet(d.A)}`
    case 'valued':
      return `: Ω → ℚ, f(ω) ∈ ${asSet(targetProfile.values)}`
  }
}
