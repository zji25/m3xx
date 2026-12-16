// the built-in presets the ui offers
// presets are ordered by increasing complexity

import type { ModelInput } from './model'

// a binary target f = 1_A:
// f(ω) = 1 if ω ∈ A, else 0
export function indicator(worlds: string[], members: string[]): string[] {
  return worlds.map((w) => (members.includes(w) ? '1' : '0'))
}

// one announcement reveals A: agent 1's cell is exactly A, so the first
// announcement rules out the rest and both agree at once
export const EXAMPLE_A: ModelInput = {
  worlds: ['1', '2', '3', '4'],
  prior: ['1/4', '1/4', '1/4', '1/4'],
  partitions: [
    [['1', '2'], ['3', '4']],
    [['1', '2', '3'], ['4']],
  ],
  target: indicator(['1', '2', '3', '4'], ['1', '2']),
  true_world: '1',
}

// crosscutting partitions: both posteriors are 1/2 and already common
// knowledge, so they agree with no world ruled out (the static point)
export const EXAMPLE_B: ModelInput = {
  worlds: ['1', '2', '3', '4'],
  prior: ['1/4', '1/4', '1/4', '1/4'],
  partitions: [
    [['1', '2'], ['3', '4']],
    [['1', '3'], ['2', '4']],
  ],
  target: indicator(['1', '2', '3', '4'], ['1', '4']),
  true_world: '1',
}

// posteriors start unequal (1/2 and 2/3) and not common knowledge, so static
// theorem gives nothing on its own; agreement is only reached by iterating
// announcements.
// each announcement conditions the agents to shrink public set Sₜ, so agent
// 1's posterior moves although its partition never changes, until both settle
// at 1/2
export const EXAMPLE_C: ModelInput = {
  worlds: ['1', '2', '3', '4'],
  prior: ['1/4', '1/4', '1/4', '1/4'],
  partitions: [
    [['1', '2'], ['3', '4']],
    [['1', '2', '3'], ['4']],
  ],
  target: indicator(['1', '2', '3', '4'], ['1', '3']),
  true_world: '1',
}

// a longer run: Sₜ shrinks 9 → 6 → 4 → 3 before agreement
export const EXAMPLE_D: ModelInput = {
  worlds: ['1', '2', '3', '4', '5', '6', '7', '8', '9'],
  prior: ['1/9', '1/9', '1/9', '1/9', '1/9', '1/9', '1/9', '1/9', '1/9'],
  partitions: [
    [['1', '2', '3'], ['4', '5', '6'], ['7', '8', '9']],
    [['1', '2', '3', '4'], ['5', '6', '7', '8'], ['9']],
  ],
  target: indicator(['1', '2', '3', '4', '5', '6', '7', '8', '9'], ['3', '4']),
  true_world: '1',
}

// common knowledge can get sharper than the public set: this announcement
// removes the worlds linking {1,2} to {5,6}, so {5,6} stays on the table but
// is no longer commonly thought possible
export const EXAMPLE_E: ModelInput = {
  worlds: ['1', '2', '3', '4', '5', '6'],
  prior: ['1/6', '1/6', '1/6', '1/6', '1/6', '1/6'],
  partitions: [
    [['1', '2'], ['3', '4'], ['5', '6']],
    [['1'], ['2', '3'], ['4', '5'], ['6']],
  ],
  target: indicator(['1', '2', '3', '4', '5', '6'], ['1', '3', '4', '5']),
  true_world: '1',
}

// a third agent with a trivial partition: no private information, so it learns
// only from what the others announce
export const EXAMPLE_F: ModelInput = {
  worlds: ['1', '2', '3', '4'],
  prior: ['1/2', '1/8', '1/4', '1/8'],
  partitions: [
    [['1', '2'], ['3', '4']],
    [['1', '4'], ['2', '3']],
    [['1', '2', '3', '4']],
  ],
  target: indicator(['1', '2', '3', '4'], ['1', '3']),
  true_world: '1',
}

// three irregular partitions: the messy case
export const EXAMPLE_G: ModelInput = {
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
  target: indicator(['1', '2', '3', '4', '5', '6', '7', '8', '9'], ['2', '3', '6', '7']),
  true_world: '1',
}

// four agents case: at ω* only agent 1 is unsure ({1,2}); the others already
// hold singletons, so one announcement does most of the ruling-out
export const EXAMPLE_H: ModelInput = {
  worlds: ['1', '2', '3', '4', '5'],
  prior: ['1/5', '1/5', '1/5', '1/5', '1/5'],
  partitions: [
    [['1', '2'], ['3'], ['4'], ['5']],
    [['1'], ['2', '3'], ['4'], ['5']],
    [['1'], ['2'], ['3', '4'], ['5']],
    [['1'], ['2'], ['3'], ['4', '5']],
  ],
  target: indicator(['1', '2', '3', '4', '5'], ['1', '3', '5']),
  true_world: '1',
}

// a single agent: the degenerate case, with no one to disagree with
export const EXAMPLE_I: ModelInput = {
  worlds: ['1', '2', '3', '4'],
  prior: ['1/4', '1/4', '1/4', '1/4'],
  partitions: [[['1', '2'], ['3', '4']]],
  target: indicator(['1', '2', '3', '4'], ['1', '2']),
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
  target: ['2', '2', '5', '2', '8', '8', '5', '5', '8'],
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
  target: ['-1', '-1', '0', '0', '-1', '-1', '1', '1', '0'],
  true_world: '1',
}

export interface Example {
  id: string
  name: string
  model: ModelInput
}

export const EXAMPLES: Example[] = [
  { id: 'a', name: 'example a', model: EXAMPLE_A },
  { id: 'b', name: 'example b', model: EXAMPLE_B },
  { id: 'c', name: 'example c', model: EXAMPLE_C },
  { id: 'd', name: 'example d', model: EXAMPLE_D },
  { id: 'e', name: 'example e', model: EXAMPLE_E },
  { id: 'f', name: 'example f', model: EXAMPLE_F },
  { id: 'g', name: 'example g', model: EXAMPLE_G },
  { id: 'h', name: 'example h', model: EXAMPLE_H },
  { id: 'i', name: 'example i', model: EXAMPLE_I },
  { id: 'j', name: 'example j', model: EXAMPLE_THREE_VALUES },
  { id: 'k', name: 'example k', model: EXAMPLE_SIGNED },
]

export const MAX_AGENTS = Math.max(...EXAMPLES.map((e) => e.model.partitions.length))

export function exampleById(id: string | undefined): Example {
  return EXAMPLES.find((e) => e.id === id) ?? EXAMPLES[0]
}

export function clampRound(round: number, count: number): number {
  if (!Number.isFinite(round)) return 0
  return Math.max(0, Math.min(count - 1, round))
}
