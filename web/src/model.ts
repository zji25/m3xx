// the model input format (see engine/src/model.rs) and helpers over it

export interface ModelInput {
  worlds: string[]
  prior: string[]
  // one partition per agent; each partition is a list of cells; each cell is
  // a list of world labels
  partitions: string[][][]
  // the target f, one value per world in `worlds` order. agents announce
  // E[f | Pᵢ(ω) ∩ Sₜ]; the event A is the case f = 1_A
  target: string[]
  true_world: string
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

// the {f = 1} set, i.e. A when f = 1_A
export function membersOfA(model: ModelInput): string[] {
  return model.worlds.filter((_, i) => model.target[i] === '1')
}
