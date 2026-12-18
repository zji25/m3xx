// typescript mirror of the engine's ground shifts (see engine/src/shift.rs). a
// shift rewrites the shared model (Ω, p, every Pᵢ, f) between runs

import type { ModelInput } from './model'
import type { Q, Round } from './trace'

// one ground shift the user authors; p stays common across all three
export type Shift =
  // drop a world (not ω*); p renormalizes over the rest
  | { kind: 'dropWorld'; label: string }
  // replace the shared p: (label, weight) pairs covering every world once
  | { kind: 'reprice'; prior: [string, Q][] }
  // add a world at mass in (0, 1), scaling the rest by (1 − mass). target is
  // the new world's f vector, matching the model's arity. join[agent] is a
  // member label to share that cell, or null for a new singleton
  | { kind: 'addWorld'; label: string; mass: Q; target: Q[]; join: (string | null)[] }

// one run segment: the model it ran on, the ground shift that produced it (the
// batch of edits applied in one go, empty for the opening segment), its rounds,
// and whether the agents agreed
export interface Segment {
  model: ModelInput
  shifts: Shift[]
  rounds: Round[]
  agreed: boolean
}

// one-line description of a single edit for the conversation log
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

// one-line description of a ground shift for the conversation log: several
// drops read as one "drop worlds …"; any other mix joins its edits
export function describeShifts(shifts: Shift[]): string {
  if (shifts.length > 1 && shifts.every((s) => s.kind === 'dropWorld')) {
    const labels = shifts.map((s) => (s as { label: string }).label).join(', ')
    return `drop worlds ${labels} (renormalize p, carry Sₜ)`
  }
  return shifts.map(describeShift).join('; ')
}

// the label for a newly added world. awareness only grows, so a world number
// is never reused, even once the world has been dropped
export function nextWorldLabel(seen: string[]): string {
  const nums = seen.map((w) => Number(w)).filter((n) => Number.isInteger(n))
  if (nums.length > 0) return String(Math.max(...nums) + 1)
  const wNums = seen
    .map((w) => /^w(\d+)$/.exec(w))
    .filter((m): m is RegExpExecArray => m !== null)
    .map((m) => Number(m[1]))
  return `w${wNums.length > 0 ? Math.max(...wNums) + 1 : seen.length + 1}`
}
