// the built-in presets the ui offers
// presets are ordered by increasing complexity

import type { ModelInput } from './model'

// a binary target coordinate f = 1_A:
// f(ω) = 1 if ω ∈ A, else 0
export function indicator(worlds: string[], members: string[]): string[] {
  return worlds.map((w) => (members.includes(w) ? '1' : '0'))
}

export function vectorTarget(...columns: string[][]): string[][] {
  return columns[0].map((_, i) => columns.map((column) => column[i]))
}

// one announcement reveals A: agent 1's cell is exactly A, so the first
// announcement rules out the rest and both agree at once
export const EXAMPLE_ONE_ANNOUNCEMENT: ModelInput = {
  worlds: ['1', '2', '3', '4'],
  prior: ['1/4', '1/4', '1/4', '1/4'],
  partitions: [
    [['1', '2'], ['3', '4']],
    [['1', '2', '3'], ['4']],
  ],
  target: vectorTarget(indicator(['1', '2', '3', '4'], ['1', '2'])),
  true_world: '1',
}

// crosscutting partitions: both posteriors are 1/2 and already common
// knowledge, so they agree with no world ruled out (the static point)
export const EXAMPLE_CROSSCUTTING: ModelInput = {
  worlds: ['1', '2', '3', '4'],
  prior: ['1/4', '1/4', '1/4', '1/4'],
  partitions: [
    [['1', '2'], ['3', '4']],
    [['1', '3'], ['2', '4']],
  ],
  target: vectorTarget(indicator(['1', '2', '3', '4'], ['1', '4'])),
  true_world: '1',
}

// posteriors start unequal (1/2 and 2/3) and not common knowledge, so static
// theorem gives nothing on its own; agreement is only reached by iterating
// announcements.
// each announcement conditions the agents to shrink public set Sₜ, so agent
// 1's posterior moves although its partition never changes, until both settle
// at 1/2
export const EXAMPLE_ITERATED: ModelInput = {
  worlds: ['1', '2', '3', '4'],
  prior: ['1/4', '1/4', '1/4', '1/4'],
  partitions: [
    [['1', '2'], ['3', '4']],
    [['1', '2', '3'], ['4']],
  ],
  target: vectorTarget(indicator(['1', '2', '3', '4'], ['1', '3'])),
  true_world: '1',
}

// a longer run: Sₜ shrinks 9 → 6 → 4 → 3 before agreement
export const EXAMPLE_LONG_RUN: ModelInput = {
  worlds: ['1', '2', '3', '4', '5', '6', '7', '8', '9'],
  prior: ['1/9', '1/9', '1/9', '1/9', '1/9', '1/9', '1/9', '1/9', '1/9'],
  partitions: [
    [['1', '2', '3'], ['4', '5', '6'], ['7', '8', '9']],
    [['1', '2', '3', '4'], ['5', '6', '7', '8'], ['9']],
  ],
  target: vectorTarget(indicator(['1', '2', '3', '4', '5', '6', '7', '8', '9'], ['3', '4'])),
  true_world: '1',
}

// common knowledge can get sharper than the public set: this announcement
// removes the worlds linking {1,2} to {5,6}, so {5,6} stays on the table but
// is no longer commonly thought possible
export const EXAMPLE_COMMON_KNOWLEDGE: ModelInput = {
  worlds: ['1', '2', '3', '4', '5', '6'],
  prior: ['1/6', '1/6', '1/6', '1/6', '1/6', '1/6'],
  partitions: [
    [['1', '2'], ['3', '4'], ['5', '6']],
    [['1'], ['2', '3'], ['4', '5'], ['6']],
  ],
  target: vectorTarget(indicator(['1', '2', '3', '4', '5', '6'], ['1', '3', '4', '5'])),
  true_world: '1',
}

// a third agent with a trivial partition: no private information, so it learns
// only from what the others announce
export const EXAMPLE_TRIVIAL_AGENT: ModelInput = {
  worlds: ['1', '2', '3', '4'],
  prior: ['1/2', '1/8', '1/4', '1/8'],
  partitions: [
    [['1', '2'], ['3', '4']],
    [['1', '4'], ['2', '3']],
    [['1', '2', '3', '4']],
  ],
  target: vectorTarget(indicator(['1', '2', '3', '4'], ['1', '3'])),
  true_world: '1',
}

// three irregular partitions: the messy case
export const EXAMPLE_IRREGULAR: ModelInput = {
  worlds: ['1', '2', '3', '4', '5', '6', '7', '8', '9'],
  prior: ['1/9', '1/9', '1/9', '1/9', '1/9', '1/9', '1/9', '1/9', '1/9'],
  partitions: [
    [
      ['1', '4', '7'],
      ['2', '5', '8'],
      ['3', '6', '9'],
    ],
    [
      ['1', '4', '6', '9'],
      ['2', '3', '5', '7', '8'],
    ],
    [
      ['1', '3', '8'],
      ['2', '4', '6', '9'],
      ['5', '7'],
    ],
  ],
  target: vectorTarget(indicator(['1', '2', '3', '4', '5', '6', '7', '8', '9'], ['2', '3', '6', '7'])),
  true_world: '1',
}

// four agents case: at ω* only agent 1 is unsure ({1,2}); the others already
// hold singletons, so one announcement does most of the ruling-out
export const EXAMPLE_FOUR_AGENTS: ModelInput = {
  worlds: ['1', '2', '3', '4', '5'],
  prior: ['1/5', '1/5', '1/5', '1/5', '1/5'],
  partitions: [
    [['1', '2'], ['3'], ['4'], ['5']],
    [['1'], ['2', '3'], ['4'], ['5']],
    [['1'], ['2'], ['3', '4'], ['5']],
    [['1'], ['2'], ['3'], ['4', '5']],
  ],
  target: vectorTarget(indicator(['1', '2', '3', '4', '5'], ['1', '3', '5'])),
  true_world: '1',
}

// a single agent: the degenerate case, with no one to disagree with
export const EXAMPLE_SINGLE_AGENT: ModelInput = {
  worlds: ['1', '2', '3', '4'],
  prior: ['1/4', '1/4', '1/4', '1/4'],
  partitions: [[['1', '2'], ['3', '4']]],
  target: vectorTarget(indicator(['1', '2', '3', '4'], ['1', '2'])),
  true_world: '1',
}

// a non-binary target: f ∈ {2, 5, 8}, so the announced number is an
// expectation, not a probability
export const EXAMPLE_THREE_VALUES: ModelInput = {
  worlds: ['1', '2', '3', '4', '5', '6', '7', '8', '9'],
  prior: ['1/9', '1/9', '1/9', '1/9', '1/9', '1/9', '1/9', '1/9', '1/9'],
  partitions: [
    [['1', '2', '3'], ['4', '5', '6'], ['7', '8', '9']],
    [['1', '2', '3', '4'], ['5', '6', '7', '8'], ['9']],
  ],
  target: vectorTarget(['2', '2', '5', '2', '8', '8', '5', '5', '8']),
  true_world: '1',
}

// a signed payoff: f ∈ {−1, 0, +1}, so the announced number is an expected
// gain/loss. the run settles at a negative consensus (−2/3)
export const EXAMPLE_SIGNED: ModelInput = {
  worlds: ['1', '2', '3', '4', '5', '6', '7', '8', '9'],
  prior: ['1/9', '1/9', '1/9', '1/9', '1/9', '1/9', '1/9', '1/9', '1/9'],
  partitions: [
    [['1', '2', '3'], ['4', '5', '6'], ['7', '8', '9']],
    [['1', '2', '3', '4'], ['5', '6', '7', '8'], ['9']],
  ],
  target: vectorTarget(['-1', '-1', '0', '0', '-1', '-1', '1', '1', '0']),
  true_world: '1',
}

// a graded safety score: f takes several levels across [0, 1], not just {0, 1},
// so the announced number is an expected safety level, not the probability of
// an event. reuses example d's worlds and partitions, so only f changes. the
// true world ω* scores f = 1 (fully safe), yet the agents settle at 1/2: the
// agreed value is expected safety given shared information — the level you'd
// compare against a threshold, not the true world's own score
export const EXAMPLE_SAFETY: ModelInput = {
  worlds: ['1', '2', '3', '4', '5', '6', '7', '8', '9'],
  prior: ['1/9', '1/9', '1/9', '1/9', '1/9', '1/9', '1/9', '1/9', '1/9'],
  partitions: [
    [['1', '2', '3'], ['4', '5', '6'], ['7', '8', '9']],
    [['1', '2', '3', '4'], ['5', '6', '7', '8'], ['9']],
  ],
  target: vectorTarget(['1', '1/2', '0', '3/4', '1/2', '1/4', '0', '0', '0']),
  true_world: '1',
}

// a vector target with two graded safety coordinates f = (f₁, f₂), both in
// [0, 1]: two questions about the same worlds converging together, coupled
// through one shared Sₜ. overlapping-window partitions over nine worlds with
// ω* = 5 keep the three agents genuinely spread for two rounds — Sₜ shrinks
// 9 → {4, 5, 6} → {4, 5} → {5} — before both coordinates reach Aumann's equal
// posteriors at once, settling at ⟨1/2, 1/2⟩
export const EXAMPLE_VECTOR: ModelInput = {
  worlds: ['1', '2', '3', '4', '5', '6', '7', '8', '9'],
  prior: ['1/9', '1/9', '1/9', '1/9', '1/9', '1/9', '1/9', '1/9', '1/9'],
  partitions: [
    [['1', '2', '3'], ['4', '5', '6'], ['7', '8', '9']],
    [['1', '2'], ['3', '4', '5'], ['6', '7', '8'], ['9']],
    [['1'], ['2', '3', '4'], ['5', '6', '7'], ['8', '9']],
  ],
  target: vectorTarget(
    ['0', '1/8', '1/4', '3/8', '1/2', '5/8', '3/4', '7/8', '1'],
    ['1', '3/4', '1/2', '1/4', '1/2', '3/4', '1/4', '0', '1/2'],
  ),
  true_world: '5',
}

// a three-coordinate target f = (f₁, f₂, f₃): two graded safety scores in
// [0, 1] and an event indicator f₃ = 1_A, the three questions sharing one Sₜ.
// the same nine worlds, overlapping windows and ω* = 5 as example m, so the
// agents stay spread as Sₜ shrinks 9 → {4, 5, 6} → {4, 5} → {5}, converging
// together to ⟨1/2, 1/2, 0⟩
export const EXAMPLE_VECTOR_THREE: ModelInput = {
  worlds: ['1', '2', '3', '4', '5', '6', '7', '8', '9'],
  prior: ['1/9', '1/9', '1/9', '1/9', '1/9', '1/9', '1/9', '1/9', '1/9'],
  partitions: [
    [['1', '2', '3'], ['4', '5', '6'], ['7', '8', '9']],
    [['1', '2'], ['3', '4', '5'], ['6', '7', '8'], ['9']],
    [['1'], ['2', '3', '4'], ['5', '6', '7'], ['8', '9']],
  ],
  target: vectorTarget(
    ['0', '1/8', '1/4', '3/8', '1/2', '5/8', '3/4', '7/8', '1'],
    ['1', '3/4', '1/2', '1/4', '1/2', '3/4', '1/4', '0', '1/2'],
    indicator(['1', '2', '3', '4', '5', '6', '7', '8', '9'], ['1', '4', '6', '7', '9']),
  ),
  true_world: '5',
}

// a four-coordinate target f = (f₁, f₂, f₃, f₄): an indicator f₁ = 1_A and
// three graded scores. five worlds, two agents with overlapping windows and
// ω* = 3 converge over Sₜ 5 → {3, 4} → {3}; too many coordinates for a cube, so
// the joint view reads them as parallel coordinates
export const EXAMPLE_VECTOR_FOUR: ModelInput = {
  worlds: ['1', '2', '3', '4', '5'],
  prior: ['1/5', '1/5', '1/5', '1/5', '1/5'],
  partitions: [
    [['1', '2'], ['3', '4'], ['5']],
    [['1'], ['2', '3'], ['4', '5']],
  ],
  target: vectorTarget(
    indicator(['1', '2', '3', '4', '5'], ['1', '3', '5']),
    ['0', '1/4', '1/2', '3/4', '1'],
    ['1', '1/2', '0', '1/2', '1'],
    ['1/4', '1/2', '3/4', '1', '0'],
  ),
  true_world: '3',
}

export interface Example {
  id: string
  name: string
  model: ModelInput
  safety?: boolean
}

const PRESETS: { model: ModelInput; safety?: boolean }[] = [
  { model: EXAMPLE_ONE_ANNOUNCEMENT },
  { model: EXAMPLE_CROSSCUTTING },
  { model: EXAMPLE_ITERATED },
  { model: EXAMPLE_LONG_RUN },
  { model: EXAMPLE_COMMON_KNOWLEDGE },
  { model: EXAMPLE_TRIVIAL_AGENT },
  { model: EXAMPLE_IRREGULAR },
  { model: EXAMPLE_FOUR_AGENTS },
  { model: EXAMPLE_SINGLE_AGENT },
  { model: EXAMPLE_THREE_VALUES },
  { model: EXAMPLE_SIGNED },
  { model: EXAMPLE_SAFETY, safety: true },
  { model: EXAMPLE_VECTOR, safety: true },
  { model: EXAMPLE_VECTOR_THREE, safety: true },
  { model: EXAMPLE_VECTOR_FOUR, safety: true },
]

export const EXAMPLES: Example[] = PRESETS.map(({ model, safety }, i) => {
  const letter = String.fromCharCode('a'.charCodeAt(0) + i)
  return { id: letter, name: `example ${letter}`, model, safety }
})

export const MAX_AGENTS = Math.max(...EXAMPLES.map((e) => e.model.partitions.length))

export function exampleById(id: string | undefined): Example {
  return EXAMPLES.find((e) => e.id === id) ?? EXAMPLES[0]
}

export function clampRound(round: number, count: number): number {
  if (!Number.isFinite(round)) return 0
  return Math.max(0, Math.min(count - 1, round))
}
