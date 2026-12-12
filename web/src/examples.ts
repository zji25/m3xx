// the built-in presets the ui offers. a display name is kept with each model
// because the engine trace does not carry one

import type { ModelInput } from './model'

export const EXAMPLE_A: ModelInput = {
  worlds: ['1', '2', '3', '4'],
  prior: ['1/4', '1/4', '1/4', '1/4'],
  partitions: [
    [['1', '2'], ['3', '4']],
    [['1', '2', '3'], ['4']],
  ],
  event: ['1', '2'],
  true_world: '1',
}

export const EXAMPLE_B: ModelInput = {
  worlds: ['1', '2', '3', '4'],
  prior: ['1/2', '1/8', '1/4', '1/8'],
  partitions: [
    [['1', '2'], ['3', '4']],
    [['1', '2', '3'], ['4']],
  ],
  event: ['1', '2'],
  true_world: '1',
}

export const EXAMPLE_C: ModelInput = {
  worlds: ['1', '2', '3', '4'],
  prior: ['1/4', '1/4', '1/4', '1/4'],
  partitions: [
    [['1', '2'], ['3', '4']],
    [['1', '2', '3'], ['4']],
  ],
  event: ['1', '3'],
  true_world: '1',
}

export const EXAMPLE_D: ModelInput = {
  worlds: ['1', '2', '3', '4', '5', '6', '7', '8', '9'],
  prior: ['1/9', '1/9', '1/9', '1/9', '1/9', '1/9', '1/9', '1/9', '1/9'],
  partitions: [
    [['1', '2', '3'], ['4', '5', '6'], ['7', '8', '9']],
    [['1', '2', '3', '4'], ['5', '6', '7', '8'], ['9']],
  ],
  event: ['3', '4'],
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
  event: ['2', '3', '6', '7'],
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
  event: ['1', '3'],
  true_world: '1',
}

export const EXAMPLE_G: ModelInput = {
  worlds: ['1', '2', '3', '4'],
  prior: ['1/4', '1/4', '1/4', '1/4'],
  partitions: [[['1', '2'], ['3', '4']]],
  event: ['1', '2'],
  true_world: '1',
}

export const EXAMPLE_H: ModelInput = {
  worlds: ['1', '2', '3', '4', '5', '6'],
  prior: ['1/6', '1/6', '1/6', '1/6', '1/6', '1/6'],
  partitions: [
    [['1', '2'], ['3', '4'], ['5', '6']],
    [['1'], ['2', '3'], ['4', '5'], ['6']],
  ],
  event: ['1', '3', '4', '5'],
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
  event: ['1', '3', '5'],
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
  event: ['1', '2', '5', '6'],
  true_world: '1',
}

export const EXAMPLES: { name: string; model: ModelInput }[] = [
  { name: 'example a', model: EXAMPLE_A },
  { name: 'example b', model: EXAMPLE_B },
  { name: 'example c', model: EXAMPLE_C },
  { name: 'example d', model: EXAMPLE_D },
  { name: 'example e', model: EXAMPLE_E },
  { name: 'example f', model: EXAMPLE_F },
  { name: 'example g', model: EXAMPLE_G },
  { name: 'example h', model: EXAMPLE_H },
  { name: 'example i', model: EXAMPLE_I },
  { name: 'example j', model: EXAMPLE_J },
]
