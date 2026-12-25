// typescript mirror of the engine's ground shifts: a rewrite of the shared
// model (Ω, p, every Pᵢ, f) between runs

import type { ModelInput } from './model'
import { sameVector, type FrameInfo, type Q, type Round, type Tree } from './trace'

// how an update edit (drop, add) moves mass, god's declaration of what kind of
// change happened. spread keeps ratios — plain conditioning, within gp; morph
// sends it to a counterpart by d over f, the nearest or (for a drop) a chosen
// one — Winslett's lossy update, beyond GP
export type Flow = 'spread' | 'morph'

// one ground shift the user authors; p stays common across all three
export type Shift =
  // drop a world (not ω*); its mass moves per flow. toward is the counterpart
  // a morph drop sends its mass to, the one the drag chose; omit it to fall
  // back to the nearest by f
  | { kind: 'dropWorld'; label: string; flow: Flow; toward?: string }
  // replace the shared p: (label, weight) pairs covering every world once
  | { kind: 'reprice'; prior: [string, Q][] }
  // add a world at mass in (0, 1); its mass is drawn per flow. target is the
  // new world's f vector, matching the model's arity. join[agent] is a member
  // label to share that cell, or null for a new singleton
  | { kind: 'addWorld'; label: string; mass: Q; flow: Flow; target: Q[]; join: (string | null)[] }

// one run segment: the model it ran on, the ground shift that produced it (the
// batch of edits applied in one go, empty for the opening segment), its rounds
// and the tree of every world's run
export interface Segment {
  model: ModelInput
  shifts: Shift[]
  rounds: Round[]
  // each agent's relation Rᵢ on this segment's model
  frames: FrameInfo[]
  // null when the runs form no tree
  tree: Tree | null
}

// how a segment ends: the value it settles on, null without agreement, and the
// words on either side of it
export interface Outcome {
  before: string
  value: Q[] | null
  after: string
}

// the outcome a segment shows at `round`, or null before its stable end. a
// silent agent has no posterior, so it neither agrees nor disagrees
export function outcomeAt({ rounds }: Segment, round: number): Outcome | null {
  const { posteriors, stable, agreed } = rounds[round]
  if (round !== rounds.length - 1 || !stable) return null
  if (posteriors.length === 1) return { before: 'stable at ', value: posteriors[0], after: '' }
  if (agreed)
    return { before: 'agreement on ', value: posteriors[0], after: ', and it is common knowledge' }
  const voiced = posteriors.filter((q) => q.length > 0)
  if (voiced.some((q) => !sameVector(q, voiced[0])))
    return { before: 'no agreement: the posteriors differ', value: null, after: '' }
  const silent = posteriors.flatMap((q, i) => (q.length === 0 ? [`agent ${i + 1}'s`] : []))
  const whose = voiced.length === 0 ? "all agents'" : silent.join(' and ')
  return { before: `no agreement: ${whose} beliefs are ruled out`, value: null, after: '' }
}

// equal posteriors that are not Aumann's agreement: nobody can count on them,
// and they may still come apart. null when the round has none
export function fragileEqualityAt({ rounds }: Segment, round: number): Outcome | null {
  const { posteriors, agreed, posteriors_commonly_known } = rounds[round]
  if (!agreed || posteriors_commonly_known) return null
  return { before: 'equal at ', value: posteriors[0], after: ', but not common knowledge yet' }
}

// where the next ground shift can start, in words
export function describeShiftPoint(segments: Segment[]): string {
  const last = segments.length - 1
  return last === 0 ? 'the last round' : `the last round of segment ${last}`
}

// a drop flow's effect on p, in words. a morph names the counterpart its mass
// goes to: the chosen one, else the nearest by f
function dropFlowPhrase(flow: Flow, toward?: string): string {
  if (flow !== 'morph') return 'renormalize survivors'
  return `mass → ${toward ?? 'nearest'} by f`
}

// the caption for dropping `labels` under `flow` onto terminal Sₜ `publicSet`.
// a morph drop of a still-live world revives the counterpart its mass moved to,
// if that one was ruled out. `toward` names it for a single morph drop; without
// it the caption covers both cases
function dropCaption(labels: string[], flow: Flow, publicSet: string[], toward?: string): string {
  const list = labels.join(', ')
  const removed = labels.length > 1 ? `{${list}}` : list
  const noun = labels.length > 1 ? 'worlds' : 'world'
  const chosen = labels.length === 1 ? toward : undefined
  const live = flow === 'morph' && labels.some((l) => publicSet.includes(l))
  let revive = ''
  if (live && chosen === undefined) revive = ', nearest ω stays in or rejoins Sₜ'
  else if (live && !publicSet.includes(chosen!)) revive = `, ${chosen} rejoins Sₜ`
  const carries = `−${removed}${revive}; ${dropFlowPhrase(flow, chosen)}`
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
    return dropCaption([shift.label], shift.flow, publicSet, shift.toward)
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
