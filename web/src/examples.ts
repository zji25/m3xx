// the built-in presets the ui offers. a display name is kept with each model
// because the engine trace does not carry one

import type { ModelInput } from './model'

// a binary target f = 1_A, in worlds order: 1 on members of A, 0 elsewhere
export function indicator(worlds: string[], members: string[]): string[] {
  return worlds.map((w) => (members.includes(w) ? '1' : '0'))
}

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

export const EXAMPLE_B: ModelInput = {
  worlds: ['1', '2', '3', '4'],
  prior: ['1/2', '1/8', '1/4', '1/8'],
  partitions: [
    [['1', '2'], ['3', '4']],
    [['1', '2', '3'], ['4']],
  ],
  target: indicator(['1', '2', '3', '4'], ['1', '2']),
  true_world: '1',
}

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

export const EXAMPLE_E: ModelInput = {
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

export const EXAMPLE_G: ModelInput = {
  worlds: ['1', '2', '3', '4'],
  prior: ['1/4', '1/4', '1/4', '1/4'],
  partitions: [[['1', '2'], ['3', '4']]],
  target: indicator(['1', '2', '3', '4'], ['1', '2']),
  true_world: '1',
}

export const EXAMPLE_H: ModelInput = {
  worlds: ['1', '2', '3', '4', '5', '6'],
  prior: ['1/6', '1/6', '1/6', '1/6', '1/6', '1/6'],
  partitions: [
    [['1', '2'], ['3', '4'], ['5', '6']],
    [['1'], ['2', '3'], ['4', '5'], ['6']],
  ],
  target: indicator(['1', '2', '3', '4', '5', '6'], ['1', '3', '4', '5']),
  true_world: '1',
}

export const EXAMPLE_I: ModelInput = {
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

export const EXAMPLE_J: ModelInput = {
  worlds: ['1', '2', '3', '4', '5', '6'],
  prior: ['1/6', '1/6', '1/6', '1/6', '1/6', '1/6'],
  partitions: [
    [['1', '2', '3'], ['4', '5', '6']],
    [['1', '4'], ['2', '5'], ['3', '6']],
    [['1', '2'], ['3', '4'], ['5', '6']],
  ],
  target: indicator(['1', '2', '3', '4', '5', '6'], ['1', '2', '5', '6']),
  true_world: '1',
}

export const EXAMPLE_K: ModelInput = {
  worlds: ['1', '2', '3', '4'],
  prior: ['1/4', '1/4', '1/4', '1/4'],
  partitions: [
    [['1', '2'], ['3', '4']],
    [['1', '3'], ['2', '4']],
  ],
  target: indicator(['1', '2', '3', '4'], ['1', '4']),
  true_world: '1',
}

export const EXAMPLE_L: ModelInput = {
  worlds: ['1', '2', '3', '4', '5'],
  prior: ['1/5', '1/5', '1/5', '1/5', '1/5'],
  partitions: [
    [['1', '2', '3'], ['4', '5']],
    [['1', '2'], ['3', '4'], ['5']],
  ],
  target: indicator(['1', '2', '3', '4', '5'], ['1', '4']),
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
  { id: 'j', name: 'example j', model: EXAMPLE_J },
  { id: 'k', name: 'example k', model: EXAMPLE_K },
  { id: 'l', name: 'example l', model: EXAMPLE_L },
]

// the most agents any preset shows
export const MAX_AGENTS = Math.max(...EXAMPLES.map((e) => e.model.partitions.length))

// the preset for an id, or the first when unknown
export function exampleById(id: string | undefined): Example {
  return EXAMPLES.find((e) => e.id === id) ?? EXAMPLES[0]
}

// a round index held within the trace's range
export function clampRound(round: number, count: number): number {
  if (!Number.isFinite(round)) return 0
  return Math.max(0, Math.min(count - 1, round))
}
