// typescript mirror of the engine's ground shifts: a rewrite of the shared
// model (Ω, p, every Pᵢ, f) between runs

import type { ModelInput } from './model'
import type { FrameInfo, Q, Round } from './trace'

// how an update edit (drop, add) moves mass, god's declaration of what kind of
// change happened. spread keeps ratios — plain conditioning, within gp; morph
// sends it to the nearest counterpart(s) by d over f — winslett's lossy update,
// beyond gp
export type Flow = 'spread' | 'morph'

// one ground shift the user authors; p stays common across all three
export type Shift =
  // drop a world (not ω*); its mass moves per flow
  | { kind: 'dropWorld'; label: string; flow: Flow }
  // replace the shared p: (label, weight) pairs covering every world once
  | { kind: 'reprice'; prior: [string, Q][] }
  // add a world at mass in (0, 1); its mass is drawn per flow. target is the
  // new world's f vector, matching the model's arity. join[agent] is a member
  // label to share that cell, or null for a new singleton
  | { kind: 'addWorld'; label: string; mass: Q; flow: Flow; target: Q[]; join: (string | null)[] }

// one run segment: the model it ran on, the ground shift that produced it (the
// batch of edits applied in one go, empty for the opening segment), its rounds,
// and whether the agents agreed
export interface Segment {
  model: ModelInput
  shifts: Shift[]
  rounds: Round[]
  agreed: boolean
  // each agent's relation Rᵢ on this segment's model
  frames: FrameInfo[]
}

// a drop flow's effect on p, in words
function dropFlowPhrase(flow: Flow): string {
  return flow === 'morph' ? 'mass → nearest by f' : 'renormalize survivors'
}

// the caption for dropping `labels` under `flow` onto terminal Sₜ `publicSet`.
// a morph drop revives its nearest counterpart into Sₜ, but only when a dropped
// world was still live; one already ruled out has none to revive
function dropCaption(labels: string[], flow: Flow, publicSet: string[]): string {
  const list = labels.join(', ')
  const removed = labels.length > 1 ? `{${list}}` : list
  const noun = labels.length > 1 ? 'worlds' : 'world'
  const revives = flow === 'morph' && labels.some((l) => publicSet.includes(l))
  const revive = revives ? ', nearest ω rejoins Sₜ' : ''
  const carries = `−${removed}${revive}; ${dropFlowPhrase(flow)}`
  return `drop ${noun} ${list} · update, Sₜ carries (${carries})`
}

// an add flow's source for the new mass, in words
function addFlowPhrase(flow: Flow): string {
  return flow === 'morph' ? 'split off nearest by f' : 'scale the rest by 1 − m'
}

// one edit, worded in km terms: its revise/update class, what that does to Sₜ,
// and the flow's effect on p. drop and add are updates (Sₜ carries); reprice is
// a revise (Sₜ resets to Ω). `publicSet` is the terminal Sₜ the shift lands on,
// read to tell whether a morph drop revives a world
export function describeShift(shift: Shift, publicSet: string[]): string {
  if (shift.kind === 'dropWorld') {
    return dropCaption([shift.label], shift.flow, publicSet)
  }
  if (shift.kind === 'reprice') {
    const weights = shift.prior.map(([w, q]) => `${w}: ${q}`).join(', ')
    return `reprice shared p (${weights}) · revise, Sₜ resets to Ω`
  }
  return `add world ${shift.label} at mass ${shift.mass} · update, Sₜ gains ${shift.label} (${addFlowPhrase(shift.flow)})`
}

// a whole ground shift landing on terminal Sₜ `publicSet`: several drops
// sharing one flow collapse to one "drop worlds …"; any other mix joins its
// edits
export function describeShifts(shifts: Shift[], publicSet: string[]): string {
  const drops = shifts.filter(
    (s): s is Extract<Shift, { kind: 'dropWorld' }> => s.kind === 'dropWorld',
  )
  if (
    drops.length === shifts.length &&
    shifts.length > 1 &&
    drops.every((s) => s.flow === drops[0].flow)
  ) {
    return dropCaption(drops.map((s) => s.label), drops[0].flow, publicSet)
  }
  return shifts.map((s) => describeShift(s, publicSet)).join('; ')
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
