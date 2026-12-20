// the model input format (see engine/src/model.rs) and raw facts about the
// target f: Ω → ℚᵏ. how f reads on screen lives in reading.ts; this file only
// reports what f is

import { parseQ } from './trace'

export interface ModelInput {
  worlds: string[]
  prior: string[]
  // one partition per agent; each partition is a list of cells; each cell is
  // a list of world labels
  partitions: string[][][]
  // optional per-agent accessibility relations Rᵢ: entry i is a list of
  // [ω, ω′] pairs ("at ω, i considers ω′ possible") replacing agent i's
  // partition, or null to keep it. absent when every agent has a partition
  relations?: ([string, string][] | null)[]
  // the target f: Ω → ℚᵏ, one vector per world in `worlds` order, every vector
  // the same length k ≥ 1 (k = 1 is the scalar f: Ω → ℚ). agents announce
  // E[fⱼ | Pᵢ(ω) ∩ Sₜ] coordinate by coordinate; a coordinate fⱼ = 1_A is the
  // case fⱼ = 1
  target: string[][]
  true_world: string
}

// the number of coordinates k of f: Ω → ℚᵏ
export function arity(model: ModelInput): number {
  return model.target[0]?.length ?? 0
}

// coordinate j of f across the worlds, in `worlds` order
export function coordColumn(model: ModelInput, coord: number): string[] {
  return model.target.map((vector) => vector[coord])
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

// the {fⱼ = 1} set, i.e. A when a coordinate reads fⱼ = 1_A
export function membersOfA(model: ModelInput, coord: number): string[] {
  return model.worlds.filter((_, i) => model.target[i][coord] === '1')
}

// the distinct values a coordinate takes, in ascending order, as their exact
// strings
export function distinctFValues(column: string[]): string[] {
  const seen = new Map<number, string>()
  column.forEach((v) => {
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

export function fRange(column: string[]): FRange {
  let lo = column[0]
  let hi = column[0]
  for (const v of column) {
    if (parseQ(v) < parseQ(lo)) lo = v
    if (parseQ(v) > parseQ(hi)) hi = v
  }
  return { lo: parseQ(lo), hi: parseQ(hi), loLabel: lo, hiLabel: hi }
}
