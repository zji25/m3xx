// typescript mirror of the engine's ground shifts (see engine/src/shift.rs). a
// shift rewrites the shared model (Ω, p, every Pᵢ, A) between runs

import type { ModelInput } from './model'
import type { Q, Round } from './trace'

// one ground shift the user authors; p stays common across all three
export type Shift =
  // drop a world (not ω*); p renormalizes over the rest
  | { kind: 'dropWorld'; label: string }
  // replace the shared p: (label, weight) pairs covering every world once
  | { kind: 'reprice'; prior: [string, Q][] }
  // add a world at mass in (0, 1), scaling the rest by (1 − mass). join[agent]
  // is a member label to share that cell, or null for a new singleton
  | { kind: 'addWorld'; label: string; mass: Q; join: (string | null)[] }

// one run segment: the model it ran on, the shift that produced it (null for
// the opening segment), its rounds, and whether the agents agreed
export interface Segment {
  model: ModelInput
  shift: Shift | null
  rounds: Round[]
  agreed: boolean
}

// one-line description of a shift for the conversation log
export function describeShift(shift: Shift): string {
  if (shift.kind === 'dropWorld') {
    return `drop world ${shift.label} (renormalize p, carry Sₜ)`
  }
  if (shift.kind === 'reprice') {
    const weights = shift.prior.map(([w, q]) => `${w}: ${q}`).join(', ')
    return `reprice shared p (${weights}; reset Sₜ = Ω)`
  }
  return `add world ${shift.label} at mass ${shift.mass} (inject into Sₜ)`
}

// default unused label for an added world: next integer past existing numeric
// labels, or w<n> otherwise
export function defaultAddedLabel(worlds: string[]): string {
  const nums = worlds.map((w) => Number(w)).filter((n) => Number.isInteger(n))
  const start = nums.length > 0 ? Math.max(...nums) + 1 : worlds.length + 1
  let candidate = nums.length > 0 ? String(start) : `w${start}`
  let n = start
  while (worlds.includes(candidate)) {
    n += 1
    candidate = nums.length > 0 ? String(n) : `w${n}`
  }
  return candidate
}
