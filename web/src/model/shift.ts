// typescript mirror of the engine's ground shifts: a rewrite of the shared
// model (Ω, p, every Pᵢ, f) between runs

import type { ModelInput } from './model'
import type { FrameInfo, Q, Round } from './trace'

// how a drop redistributes the dropped world's mass: vanish evaporates it and
// renormalizes survivors proportionally (preserving ratios); absorb moves it to
// the dropped world's nearest counterpart(s) by d over f. god's declaration of
// what change happened
export type Carry = 'vanish' | 'absorb'

// one ground shift the user authors; p stays common across all three
export type Shift =
  // drop a world (not ω*); mass redistributes per carry
  | { kind: 'dropWorld'; label: string; carry: Carry }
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
  // each agent's relation Rᵢ on this segment's model, one per agent
  frames: FrameInfo[]
}

// the carry's effect on p, in words
function carryPhrase(carry: Carry): string {
  return carry === 'absorb' ? 'absorb into nearest f' : 'renormalize p'
}

// one edit, worded for the conversation log
export function describeShift(shift: Shift): string {
  if (shift.kind === 'dropWorld') {
    return `drop world ${shift.label} (${carryPhrase(shift.carry)}, carry Sₜ)`
  }
  if (shift.kind === 'reprice') {
    const weights = shift.prior.map(([w, q]) => `${w}: ${q}`).join(', ')
    return `reprice shared p (${weights}; reset Sₜ = Ω)`
  }
  return `add world ${shift.label} at mass ${shift.mass} (inject into Sₜ)`
}

// a whole ground shift: several drops sharing one carry collapse to one "drop
// worlds …"; any other mix joins its edits
export function describeShifts(shifts: Shift[]): string {
  const drops = shifts.filter((s) => s.kind === 'dropWorld') as Extract<
    Shift,
    { kind: 'dropWorld' }
  >[]
  if (
    drops.length === shifts.length &&
    shifts.length > 1 &&
    drops.every((s) => s.carry === drops[0].carry)
  ) {
    const labels = drops.map((s) => s.label).join(', ')
    return `drop worlds ${labels} (${carryPhrase(drops[0].carry)}, carry Sₜ)`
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
