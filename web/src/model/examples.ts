// the built-in presets the ui offers
// presets are ordered by increasing complexity

import type { ModelInput } from './model'
import {
  exponential,
  graded,
  indicator,
  linear,
  magnitude,
  signed,
  target,
  type CoordDecl,
  type CoordSpec,
} from './target'

interface ExampleDef {
  model: ModelInput
  coords: CoordDecl[]
}

function def(spec: {
  worlds: string[]
  prior: string[]
  partitions: string[][][]
  relations?: ([string, string][] | null)[] // present only for the off-S5 presets
  f: CoordSpec[]
  true_world: string
}): ExampleDef {
  const { values, coords } = target(spec.worlds, ...spec.f)
  return {
    model: {
      worlds: spec.worlds,
      prior: spec.prior,
      partitions: spec.partitions,
      ...(spec.relations ? { relations: spec.relations } : {}),
      target: values,
      true_world: spec.true_world,
    },
    coords,
  }
}

// one announcement reveals A: agent 1's cell is exactly A, so the first
// announcement rules out the rest and both agree at once
export const EXAMPLE_ONE_ANNOUNCEMENT = def({
  worlds: ['1', '2', '3', '4'],
  prior: ['1/4', '1/4', '1/4', '1/4'],
  partitions: [
    [['1', '2'], ['3', '4']],
    [['1', '2', '3'], ['4']],
  ],
  f: [indicator(['1', '2'])],
  true_world: '1',
})

// crosscutting partitions: both posteriors are 1/2 and already common
// knowledge, so they agree with no world ruled out (the static point)
export const EXAMPLE_CROSSCUTTING = def({
  worlds: ['1', '2', '3', '4'],
  prior: ['1/4', '1/4', '1/4', '1/4'],
  partitions: [
    [['1', '2'], ['3', '4']],
    [['1', '3'], ['2', '4']],
  ],
  f: [indicator(['1', '4'])],
  true_world: '1',
})

// posteriors start unequal (1/2 and 2/3) and not common knowledge, so static
// theorem gives nothing on its own; agreement is only reached by iterating
// announcements.
// each announcement conditions the agents to shrink public set Sₜ, so agent
// 1's posterior moves although its partition never changes, until both settle
// at 1/2
export const EXAMPLE_ITERATED = def({
  worlds: ['1', '2', '3', '4'],
  prior: ['1/4', '1/4', '1/4', '1/4'],
  partitions: [
    [['1', '2'], ['3', '4']],
    [['1', '2', '3'], ['4']],
  ],
  f: [indicator(['1', '3'])],
  true_world: '1',
})

// a longer run: Sₜ shrinks 9 → 6 → 4 → 3 before agreement
export const EXAMPLE_LONG_RUN = def({
  worlds: ['1', '2', '3', '4', '5', '6', '7', '8', '9'],
  prior: ['1/9', '1/9', '1/9', '1/9', '1/9', '1/9', '1/9', '1/9', '1/9'],
  partitions: [
    [['1', '2', '3'], ['4', '5', '6'], ['7', '8', '9']],
    [['1', '2', '3', '4'], ['5', '6', '7', '8'], ['9']],
  ],
  f: [indicator(['3', '4'])],
  true_world: '1',
})

// common knowledge can get sharper than the public set: this announcement
// removes the worlds linking {1,2} to {5,6}, so {5,6} stays on the table but
// is no longer commonly thought possible
export const EXAMPLE_COMMON_KNOWLEDGE = def({
  worlds: ['1', '2', '3', '4', '5', '6'],
  prior: ['1/6', '1/6', '1/6', '1/6', '1/6', '1/6'],
  partitions: [
    [['1', '2'], ['3', '4'], ['5', '6']],
    [['1'], ['2', '3'], ['4', '5'], ['6']],
  ],
  f: [indicator(['1', '3', '4', '5'])],
  true_world: '1',
})

// a third agent with a trivial partition: no private information, so it learns
// only from what the others announce
export const EXAMPLE_TRIVIAL_AGENT = def({
  worlds: ['1', '2', '3', '4'],
  prior: ['1/2', '1/8', '1/4', '1/8'],
  partitions: [
    [['1', '2'], ['3', '4']],
    [['1', '4'], ['2', '3']],
    [['1', '2', '3', '4']],
  ],
  f: [indicator(['1', '3'])],
  true_world: '1',
})

// three irregular partitions: the messy case
export const EXAMPLE_IRREGULAR = def({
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
  f: [indicator(['2', '3', '6', '7'])],
  true_world: '1',
})

// four agents case: at ω* only agent 1 is unsure ({1,2}); the others already
// hold singletons, so one announcement does most of the ruling-out
export const EXAMPLE_FOUR_AGENTS = def({
  worlds: ['1', '2', '3', '4', '5'],
  prior: ['1/5', '1/5', '1/5', '1/5', '1/5'],
  partitions: [
    [['1', '2'], ['3'], ['4'], ['5']],
    [['1'], ['2', '3'], ['4'], ['5']],
    [['1'], ['2'], ['3', '4'], ['5']],
    [['1'], ['2'], ['3'], ['4', '5']],
  ],
  f: [indicator(['1', '3', '5'])],
  true_world: '1',
})

// a single agent: the degenerate case, with no one to disagree with
export const EXAMPLE_SINGLE_AGENT = def({
  worlds: ['1', '2', '3', '4'],
  prior: ['1/4', '1/4', '1/4', '1/4'],
  partitions: [[['1', '2'], ['3', '4']]],
  f: [indicator(['1', '2'])],
  true_world: '1',
})

// a non-binary target: f ∈ {2, 5, 8}, so the announced number is an
// expectation, not a probability
export const EXAMPLE_THREE_VALUES = def({
  worlds: ['1', '2', '3', '4', '5', '6', '7', '8', '9'],
  prior: ['1/9', '1/9', '1/9', '1/9', '1/9', '1/9', '1/9', '1/9', '1/9'],
  partitions: [
    [['1', '2', '3'], ['4', '5', '6'], ['7', '8', '9']],
    [['1', '2', '3', '4'], ['5', '6', '7', '8'], ['9']],
  ],
  f: [magnitude(['2', '2', '5', '2', '8', '8', '5', '5', '8'])],
  true_world: '1',
})

// a signed payoff: f ∈ {−1, 0, +1}, so the announced number is an expected
// gain/loss. the run settles at a negative consensus (−2/3)
export const EXAMPLE_SIGNED = def({
  worlds: ['1', '2', '3', '4', '5', '6', '7', '8', '9'],
  prior: ['1/9', '1/9', '1/9', '1/9', '1/9', '1/9', '1/9', '1/9', '1/9'],
  partitions: [
    [['1', '2', '3'], ['4', '5', '6'], ['7', '8', '9']],
    [['1', '2', '3', '4'], ['5', '6', '7', '8'], ['9']],
  ],
  f: [signed(['-1', '-1', '0', '0', '-1', '-1', '1', '1', '0'])],
  true_world: '1',
})

// an exponential-decay score: f halves from world to world, 1, 1/2, 1/4, …,
// 1/256, so every value is distinct and all sit in [0, 1] — the announced
// number is an expected level, not the probability of an event. the agreed
// value is the level averaged over the worlds shared information leaves open,
// not the true world's own (the agents agree at 7/12 on {1, 2, 3}, though
// ω* = 1 scores f = 1)
export const EXAMPLE_EXPONENTIAL = def({
  worlds: ['1', '2', '3', '4', '5', '6', '7', '8', '9'],
  prior: ['1/9', '1/9', '1/9', '1/9', '1/9', '1/9', '1/9', '1/9', '1/9'],
  partitions: [
    [['1', '2', '3'], ['4', '5', '6'], ['7', '8', '9']],
    [['1', '2', '3', '4'], ['5', '6', '7', '8'], ['9']],
  ],
  f: [exponential()],
  true_world: '1',
})

// a vector target with two graded safety coordinates f = (f₁, f₂), both in
// [0, 1]: two questions about the same worlds converging together, coupled
// through one shared Sₜ. overlapping-window partitions over nine worlds with
// ω* = 5 keep the three agents genuinely spread for two rounds — Sₜ shrinks
// 9 → {4, 5, 6} → {4, 5} → {5} — before both coordinates reach Aumann's equal
// posteriors at once, settling at ⟨1/2, 1/2⟩
export const EXAMPLE_VECTOR = def({
  worlds: ['1', '2', '3', '4', '5', '6', '7', '8', '9'],
  prior: ['1/9', '1/9', '1/9', '1/9', '1/9', '1/9', '1/9', '1/9', '1/9'],
  partitions: [
    [['1', '2', '3'], ['4', '5', '6'], ['7', '8', '9']],
    [['1', '2'], ['3', '4', '5'], ['6', '7', '8'], ['9']],
    [['1'], ['2', '3', '4'], ['5', '6', '7'], ['8', '9']],
  ],
  f: [
    linear('safety'),
    graded(['1', '3/4', '1/2', '1/4', '1/2', '3/4', '1/4', '0', '1/2'], 'safety'),
  ],
  true_world: '5',
})

// a three-coordinate target f = (f₁, f₂, f₃): two graded safety scores in
// [0, 1] and an event indicator f₃ = 1_A, the three questions sharing one Sₜ.
// the same nine worlds, overlapping windows and ω* = 5 as example m, so the
// agents stay spread as Sₜ shrinks 9 → {4, 5, 6} → {4, 5} → {5}, converging
// together to ⟨1/2, 1/2, 0⟩
export const EXAMPLE_VECTOR_THREE = def({
  worlds: ['1', '2', '3', '4', '5', '6', '7', '8', '9'],
  prior: ['1/9', '1/9', '1/9', '1/9', '1/9', '1/9', '1/9', '1/9', '1/9'],
  partitions: [
    [['1', '2', '3'], ['4', '5', '6'], ['7', '8', '9']],
    [['1', '2'], ['3', '4', '5'], ['6', '7', '8'], ['9']],
    [['1'], ['2', '3', '4'], ['5', '6', '7'], ['8', '9']],
  ],
  f: [
    linear('safety'),
    graded(['1', '3/4', '1/2', '1/4', '1/2', '3/4', '1/4', '0', '1/2'], 'safety'),
    indicator(['1', '4', '6', '7', '9']),
  ],
  true_world: '5',
})

// a four-coordinate target f = (f₁, f₂, f₃, f₄): an indicator f₁ = 1_A and
// three graded scores. five worlds, two agents with overlapping windows and
// ω* = 3 converge over Sₜ 5 → {3, 4} → {3}
export const EXAMPLE_VECTOR_FOUR = def({
  worlds: ['1', '2', '3', '4', '5'],
  prior: ['1/5', '1/5', '1/5', '1/5', '1/5'],
  partitions: [
    [['1', '2'], ['3', '4'], ['5']],
    [['1'], ['2', '3'], ['4', '5']],
  ],
  f: [
    indicator(['1', '3', '5']),
    linear('safety'),
    graded(['1', '1/2', '0', '1/2', '1'], 'safety'),
    graded(['1/4', '1/2', '3/4', '1', '0'], 'safety'),
  ],
  true_world: '3',
})

// off S5: agent 1's relation Rᵢ (the accessibility relation beneath a
// partition) sends both worlds only to world 1, so agent 1 forever considers
// just f(1) = 1 possible and holds 1, while agent 0 sees {1, 2} and holds 1/2.
// the two never reach Aumann's equal posteriors: persistent disagreement,
// which general K permits and S5 forbids
export const EXAMPLE_PERSISTENT_DISAGREEMENT = def({
  worlds: ['1', '2'],
  prior: ['1/2', '1/2'],
  partitions: [[['1', '2']], []],
  relations: [null, [['1', '1'], ['2', '1']]],
  f: [indicator(['1'])],
  true_world: '1',
})

// off S5: two broken frames. agent 0's relation is the one-way belief chain
// 1 → 2 → 3 — each world sees only the next, no world sees itself, 3 is a dead
// end (frame class K). agent 1's relation is a KD45 cluster: every world points
// into the closed set {2, 3}, consistent belief without knowing it holds. no
// agent is a partition, so the meet is the directed forward cone, not a
// partition, and agreement is not guaranteed
export const EXAMPLE_BELIEF_CHAIN = def({
  worlds: ['1', '2', '3'],
  prior: ['1/3', '1/3', '1/3'],
  partitions: [[], []],
  relations: [
    [['1', '2'], ['2', '3']],
    [['1', '2'], ['1', '3'], ['2', '2'], ['2', '3'], ['3', '2'], ['3', '3']],
  ],
  f: [indicator(['2'])],
  true_world: '1',
})

export interface Example {
  id: string
  name: string
  model: ModelInput
  coords: CoordDecl[]
}

const PRESETS: ExampleDef[] = [
  EXAMPLE_ONE_ANNOUNCEMENT,
  EXAMPLE_CROSSCUTTING,
  EXAMPLE_ITERATED,
  EXAMPLE_LONG_RUN,
  EXAMPLE_COMMON_KNOWLEDGE,
  EXAMPLE_TRIVIAL_AGENT,
  EXAMPLE_IRREGULAR,
  EXAMPLE_FOUR_AGENTS,
  EXAMPLE_SINGLE_AGENT,
  EXAMPLE_THREE_VALUES,
  EXAMPLE_SIGNED,
  EXAMPLE_EXPONENTIAL,
  EXAMPLE_VECTOR,
  EXAMPLE_VECTOR_THREE,
  EXAMPLE_VECTOR_FOUR,
  EXAMPLE_PERSISTENT_DISAGREEMENT,
  EXAMPLE_BELIEF_CHAIN,
]

export const EXAMPLES: Example[] = PRESETS.map(({ model, coords }, i) => {
  const letter = String.fromCharCode('a'.charCodeAt(0) + i)
  return { id: letter, name: `example ${letter}`, model, coords }
})

export const MAX_AGENTS = Math.max(...EXAMPLES.map((e) => e.model.partitions.length))

export function exampleById(id: string | undefined): Example {
  return EXAMPLES.find((e) => e.id === id) ?? EXAMPLES[0]
}

export function clampRound(round: number, count: number): number {
  if (!Number.isFinite(round)) return 0
  return Math.max(0, Math.min(count - 1, round))
}
