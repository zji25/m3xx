import type { Q } from './trace'

// a statement about whole runs in the engine's json form, with the operators
// the preset questions use
export type Formula =
  | { equal: [Term, Term] }
  | { silent: number }
  | { not: Formula }
  | { and: Formula[] }
  | { knows: [number, Formula] }
  | { always: Formula }
  | { eventually: Formula }

type Term = { posterior: { agent: number; coord: number } } | { value: Q }

export const not = (f: Formula): Formula => ({ not: f })
export const and = (...all: Formula[]): Formula => ({ and: all })
export const or = (...some: Formula[]): Formula => not(and(...some.map(not)))
export const knows = (agent: number, f: Formula): Formula => ({ knows: [agent, f] })

// FG q = v: the run settles with these posteriors, one vector per agent and
// empty for one that ends silent
export function endsAt(posteriors: Q[][]): Formula {
  const each = posteriors.flatMap((vector, agent): Formula[] =>
    vector.length === 0
      ? [{ silent: agent }]
      : vector.map((value, coord) => ({ equal: [{ posterior: { agent, coord } }, { value }] })),
  )
  return { eventually: { always: and(...each) } }
}
