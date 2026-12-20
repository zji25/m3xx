// the accessibility relation behind each agent's information: the partition
// read as a Kripke frame. a partition Pᵢ is the S5 special case of a relation
// Rᵢ ⊆ Ω × Ω — reflexive, symmetric and transitive — where ω Rᵢ ω′ means
// "at ω, agent i considers ω′ possible". this file turns the partitions the
// papers assume into that relation, so a view can draw worlds and the links
// between them. a later model free of the partition assumption (general Kripke
// frames, where Rᵢ may be one-way or miss a world's own reflexive link) would
// supply these edges directly, read by the same view

import { type ModelInput } from './model'

// one edge of an agent's relation Rᵢ: "at `from`, agent `agent` considers `to`
// possible". `directed` is false for a symmetric pair, where the reverse link
// holds too and the view draws one plain line; a one-way link sets it true
export interface FrameEdge {
  from: string
  to: string
  agent: number
  directed: boolean
}

// the partitions as their S5 relation: within each cell every world links to
// itself (reflexive) and every unordered pair links both ways (symmetric, so
// `directed` false); a cell being a clique is transitivity. pairs are emitted
// once in world order, self-links once per world
export function partitionToFrame(model: ModelInput): FrameEdge[] {
  const order = new Map(model.worlds.map((w, i) => [w, i]))
  const edges: FrameEdge[] = []
  model.partitions.forEach((partition, agent) => {
    partition.forEach((cell) => {
      cell.forEach((w) => edges.push({ from: w, to: w, agent, directed: false }))
      const sorted = [...cell].sort((a, b) => order.get(a)! - order.get(b)!)
      for (let i = 0; i < sorted.length; i++) {
        for (let j = i + 1; j < sorted.length; j++) {
          edges.push({ from: sorted[i], to: sorted[j], agent, directed: false })
        }
      }
    })
  })
  return edges
}

// the undirected neighbours of each world under the union relation ⋃ᵢ Rᵢ,
// self-links dropped: who shares a cell with whom, for any agent. this is the
// link graph whose components are the meet; a view lays worlds out by distance
// from ω* along it
export function unionAdjacency(model: ModelInput): Map<string, Set<string>> {
  const adj = new Map(model.worlds.map((w) => [w, new Set<string>()]))
  for (const { from, to } of partitionToFrame(model)) {
    if (from === to) continue
    adj.get(from)!.add(to)
    adj.get(to)!.add(from)
  }
  return adj
}

// each world's distance from ω* along the union relation, as layers out from
// ω* at layer 0. a world no chain of links reaches sits one past the farthest
// reached layer, so the omniscient view still places it. this is the regress
// read over Ω instead of Sₜ, so it is stable across rounds within a segment
export function layersFromTrue(model: ModelInput): Map<string, number> {
  const adj = unionAdjacency(model)
  const layer = new Map<string, number>()
  layer.set(model.true_world, 0)
  const queue = [model.true_world]
  while (queue.length > 0) {
    const w = queue.shift()!
    const next = layer.get(w)! + 1
    for (const v of adj.get(w) ?? []) {
      if (!layer.has(v)) {
        layer.set(v, next)
        queue.push(v)
      }
    }
  }
  const reachedMax = Math.max(0, ...layer.values())
  model.worlds.forEach((w) => {
    if (!layer.has(w)) layer.set(w, reachedMax + 1)
  })
  return layer
}
