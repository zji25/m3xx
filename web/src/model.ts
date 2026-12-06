// the model input format (see engine/src/model.rs) and example a, the only
// preset wired up in v1. a display name is kept here because the engine trace
// does not carry one

export interface ModelInput {
  worlds: string[]
  prior: string[]
  // one partition per agent; each partition is a list of cells; each cell is
  // a list of world labels
  partitions: string[][][]
  event: string[]
  true_world: string
}

export const EXAMPLE_A: ModelInput = {
  worlds: ['1', '2', '3', '4', '5', '6', '7', '8', '9'],
  prior: ['1/9', '1/9', '1/9', '1/9', '1/9', '1/9', '1/9', '1/9', '1/9'],
  partitions: [
    [['1', '2', '3'], ['4', '5', '6'], ['7', '8', '9']],
    [['1', '2', '3', '4'], ['5', '6', '7', '8'], ['9']],
  ],
  event: ['3', '4'],
  true_world: '1',
}

// a three-agent model. it is example a (same first two agents, event {3,4},
// true world 1) with a third agent added, so the staircase runs one step
// longer: all three agents announce and they converge on 0. the engine
// supports any number of agents >= 2; this exercises that path
export const EXAMPLE_D: ModelInput = {
  worlds: ['1', '2', '3', '4', '5', '6', '7', '8', '9'],
  prior: ['1/9', '1/9', '1/9', '1/9', '1/9', '1/9', '1/9', '1/9', '1/9'],
  partitions: [
    [['1', '2', '3'], ['4', '5', '6'], ['7', '8', '9']],
    [['1', '2', '3', '4'], ['5', '6', '7', '8'], ['9']],
    [['1', '2'], ['3', '4', '5'], ['6', '7', '8', '9']],
  ],
  event: ['3', '4'],
  true_world: '1',
}

// a simpler three-agent model: 4 worlds, uniform prior, event {1,3}, true
// world 1. the three agents have different partitions yet all read 1/2 from
// the start, so they agree immediately and no announcement removes anything
// (the instant-agreement case, with three agents)
export const EXAMPLE_E: ModelInput = {
  worlds: ['1', '2', '3', '4'],
  prior: ['1/4', '1/4', '1/4', '1/4'],
  partitions: [
    [['1', '2'], ['3', '4']],
    [['1', '4'], ['2', '3']],
    [['1', '2', '3', '4']],
  ],
  event: ['1', '3'],
  true_world: '1',
}

// the presets the ui offers. the first is the default
export const EXAMPLES: { name: string; model: ModelInput }[] = [
  { name: 'example a', model: EXAMPLE_A },
  { name: 'example d', model: EXAMPLE_D },
  { name: 'example e', model: EXAMPLE_E },
]

// the cell of `agent`'s partition that contains `label`, ignoring
// announcements. every world is in exactly one cell, so this always hits
export function cellOf(model: ModelInput, agent: number, label: string): string[] {
  return model.partitions[agent].find((cell) => cell.includes(label)) ?? []
}

// render a set of labels as {a, b, c}
export function asSet(labels: string[]): string {
  return `{${labels.join(', ')}}`
}
