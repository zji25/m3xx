// the accessibility relation behind each agent's information, read as a Kripke
// frame. ω Rᵢ ω′ means "at ω, agent i considers ω′ possible". a partition Pᵢ is
// the S5 special case — reflexive, symmetric and transitive — and the engine
// hands every agent's relation as successor sets Rᵢ(ω), so a view draws worlds
// and the links between them off one source whether the agent is a partition
// or a general relation (one-way links, worlds missing their own reflexive
// link)

import { type FrameInfo, type Q, type Round } from './trace'

// a property of Rᵢ, the frame condition of one modal axiom. Rᵢ has it when the
// axiom's formula, with K short for Kᵢ, holds for every statement φ
export interface Axiom {
  property: 'reflexive' | 'symmetric' | 'transitive' | 'euclidean' | 'serial'
  condition: string
  letter: string
  formula: string
  gives: string
  reads: string
}

export const AXIOMS: Axiom[] = [
  {
    property: 'reflexive',
    condition: 'ω Rᵢ ω, for every ω',
    letter: 'T',
    formula: 'Kφ → φ',
    gives: 'what i knows is true',
    reads: 'if i know something, it is true',
  },
  {
    property: 'symmetric',
    condition: 'if ω Rᵢ ω′, then ω′ Rᵢ ω',
    letter: 'B',
    formula: 'φ → K¬K¬φ',
    gives: 'the link graph is undirected',
    reads: "if it's true, i know i consider it possible",
  },
  {
    property: 'transitive',
    condition: 'if ω Rᵢ ω′ and ω′ Rᵢ ω″, then ω Rᵢ ω″',
    letter: '4',
    formula: 'Kφ → KKφ',
    gives: 'positive introspection',
    reads: 'if i know something, i know that i know it',
  },
  {
    property: 'euclidean',
    condition: 'if ω Rᵢ ω′ and ω Rᵢ ω″, then ω′ Rᵢ ω″',
    letter: '5',
    formula: '¬Kφ → K¬Kφ',
    gives: 'negative introspection',
    reads: "if i don't know something, i know that i don't",
  },
  {
    property: 'serial',
    condition: 'every ω has some ω′ with ω Rᵢ ω′',
    letter: 'D',
    formula: 'Kφ → ¬K¬φ',
    gives: 'beliefs are consistent',
    reads: 'what i know never contradicts itself',
  },
]

// the axioms an agent's relation satisfies, in words
export function heldAxioms(frame: FrameInfo): string[] {
  return AXIOMS.filter(({ property }) => frame[property]).map(
    ({ property, letter, gives }) => `[${letter}] ${property}: ${gives}`,
  )
}

// one edge of an agent's relation Rᵢ: "at `from`, agent `agent` considers `to`
// possible". `directed` is false for a symmetric pair, where the reverse link
// holds too and the view draws one plain line; a one-way link sets it true
export interface FrameEdge {
  from: string
  to: string
  agent: number
  directed: boolean
}

// the engine's successor sets as edges: one edge per pair ω Rᵢ ω′ with ω ≠ ω′,
// `directed` unless the reverse pair ω′ Rᵢ ω also holds (then one plain line
// emitted once in world order), and a self-link only where ω Rᵢ ω is listed.
// an S5 relation yields symmetric pairs and every world self-looping
export function framesToEdges(frames: FrameInfo[], worlds: string[]): FrameEdge[] {
  const order = new Map(worlds.map((w, i) => [w, i]))
  const edges: FrameEdge[] = []
  frames.forEach((frame, agent) => {
    const holds = frame.successors.map((targets) => new Set(targets))
    frame.successors.forEach((targets, i) => {
      const from = worlds[i]
      for (const to of targets) {
        if (from === to) {
          edges.push({ from, to, agent, directed: false })
          continue
        }
        const toIndex = order.get(to)
        if (toIndex === undefined) continue
        const reverse = holds[toIndex].has(from)
        if (reverse && toIndex < i) continue
        edges.push({ from, to, agent, directed: !reverse })
      }
    })
  })
  return edges
}

// Rᵢ(ω): the worlds agent i considers possible at ω, the engine's successor
// set. for a partition this is exactly the cell Pᵢ(ω)
export function successorsOf(
  frames: FrameInfo[],
  worlds: string[],
  agent: number,
  world: string,
): string[] {
  return frames[agent].successors[worlds.indexOf(world)] ?? []
}

// the distinct sets Rᵢ(ω) in world order. on an S5 frame these are the cells of
// Pᵢ
export function cellsOfFrame(frame: FrameInfo): string[][] {
  return [...new Map(frame.successors.map((cell) => [cell.join('\u0000'), cell])).values()]
}

// one piece of an agent's information: a cell of Pᵢ, or off S5 the set Rᵢ(ω) at
// the world `at`
export interface InfoPart {
  at: string | null
  cell: string[]
}

export function infoParts(frame: FrameInfo, worlds: string[]): InfoPart[] {
  return frame.class === 'S5'
    ? cellsOfFrame(frame).map((cell) => ({ at: null, cell }))
    : frame.successors.map((cell, i) => ({ at: worlds[i], cell }))
}

// the worlds at which the agent holds this piece of information
export const heldAt = ({ at, cell }: InfoPart) => (at === null ? cell : [at])

// the agent's posterior on this piece of information, or null where it has
// none. a cell has one posterior, so any of its worlds left in Sₜ gives it
export function posteriorOn(
  part: InfoPart,
  agent: number,
  round: Round,
  worlds: string[],
): Q[] | null {
  const w = heldAt(part).find((v) => round.public_set.includes(v))
  return w === undefined ? null : round.world_posteriors[agent][worlds.indexOf(w)]
}