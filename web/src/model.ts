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

export const EXAMPLE_A_NAME = 'example a'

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

// the cell of `agent`'s partition that contains `label`, ignoring
// announcements. every world is in exactly one cell, so this always hits
export function cellOf(model: ModelInput, agent: number, label: string): string[] {
  return model.partitions[agent].find((cell) => cell.includes(label)) ?? []
}

// render a set of labels as {a, b, c}
export function asSet(labels: string[]): string {
  return `{${labels.join(', ')}}`
}
