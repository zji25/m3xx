import { cellOf, type ModelInput } from '../../../model'
import type { Round } from '../../../trace'
import { sub } from './layout'

// one world in the focused agent's knowledge regress out from ω*
export type RegressStep = {
  world: string
  depth: number
  // the world one depth less this one hangs off, or null for a depth-1 root
  parent: string | null
  // the agent whose cell links world to parent, or null for a root
  viaAgent: number | null
}

// the regress chain: the breadth-first tree of the focused agent's knowledge
// regress out from ω*, derived from the depth labels. worlds with a null
// depth (outside Mₜ) are skipped. a depth-1 world is a root — the focused
// agent's own info cell Pi(ω*) ∩ Sₜ — with no parent. any deeper world hangs
// off one world a single depth less that shares a cell with it under some
// agent, restricted to the public set Sₜ; that agent is viaAgent.
// deterministic: takes the first such parent, scanning agents then worlds in
// order
export function regressChain(
  model: ModelInput,
  inS: Set<string>,
  depths: (number | null)[],
): RegressStep[] {
  const depthAt = new Map(model.worlds.map((w, i) => [w, depths[i] ?? null]))
  const steps: RegressStep[] = []
  model.worlds.forEach((w) => {
    const d = depthAt.get(w) ?? null
    if (d === null) return
    if (d === 1) {
      steps.push({ world: w, depth: d, parent: null, viaAgent: null })
      return
    }
    let parent: string | null = null
    let viaAgent: number | null = null
    for (let j = 0; j < model.partitions.length && parent === null; j++) {
      const linked = cellOf(model, j, w).find(
        (v) => v !== w && inS.has(v) && depthAt.get(v) === d - 1,
      )
      if (linked !== undefined) {
        parent = linked
        viaAgent = j
      }
    }
    steps.push({ world: w, depth: d, parent, viaAgent })
  })
  return steps
}

// the worlds the regress reaches by depth k: depth ≤ k, skipping the null
// depths (outside Mₜ). lights the chain up to the lens depth and fades the
// rest. depths is in model-world order, so `worlds` gives the labels
export function reachedAt(
  worlds: string[],
  depths: (number | null)[],
  k: number,
): Set<string> {
  const reached = new Set<string>()
  worlds.forEach((w, i) => {
    const d = depths[i]
    if (d != null && d <= k) reached.add(w)
  })
  return reached
}

// the worlds grouped by the depth that reaches them, keyed by depth (1 = Ki),
// dropping the null depths (outside Mₜ). the deepest key is where the regress
// closes into Mₜ — the ring row
export function worldsByDepth(
  worlds: string[],
  depths: (number | null)[],
): Map<number, string[]> {
  const byDepth = new Map<number, string[]>()
  worlds.forEach((w, i) => {
    const d = depths[i]
    if (d == null) return
    const bucket = byDepth.get(d) ?? []
    bucket.push(w)
    byDepth.set(d, bucket)
  })
  return byDepth
}

// the linking agent per world of the chain (each step's viaAgent). null marks
// a root: parent and viaAgent are null together, so the view reads a null here
// as a root node too
export function viaAgentOf(chain: RegressStep[]): Map<string, number | null> {
  return new Map(chain.map((s) => [s.world, s.viaAgent]))
}

// the focused agent's regress, bundled for the views that read it (the agent's
// view and the depth control). computed once per focus/depth so both stay in
// step. only built when an agent is focused:
//   - depths:        depth at which each world (in model-world order) enters
//                    the regress, or null outside Mₜ. depth 1 is Ki
//   - depthOf:       the same, keyed by world
//   - maxDepth:      where the regress closes into Mₜ; any deeper k is the same
//   - k:             the live lens depth, clamped to maxDepth
//   - chain:         the regress chain (see regressChain)
//   - viaAgent:      each world's linking agent, null for a root
//   - linkersByDepth: the distinct linking agents at each depth (the "via …"
//                    note under the everyone chips)
//   - reached:       the worlds lit at the current lens depth k
export type FocusRegress = ReturnType<typeof focusRegress>

export function focusRegress(
  model: ModelInput,
  round: Round,
  focus: number,
  depth: number,
) {
  const depths = round.knowledge_depths[focus]
  const depthOf = (w: string) => depths[model.worlds.indexOf(w)] ?? null
  const maxDepth = Math.max(1, ...depths.map((d) => d ?? 0))
  const k = Math.min(depth, maxDepth)

  const inS = new Set(round.public_set)
  const chain = regressChain(model, inS, depths)
  const viaAgent = viaAgentOf(chain)
  const linkersByDepth = chain.reduce((m, s) => {
    if (s.viaAgent === null) return m
    const set = m.get(s.depth) ?? new Set<number>()
    set.add(s.viaAgent)
    return m.set(s.depth, set)
  }, new Map<number, Set<number>>())
  const reached = reachedAt(model.worlds, depths, k)

  return { depths, depthOf, maxDepth, k, chain, viaAgent, linkersByDepth, reached }
}

// the depth control's caption: the focused agent's nested knowledge sentence
// read out to the lens depth k. it is the agent-specific expansion of the
// depth chips, which fold every owner past depth 1 into a uniform "everyone
// knows"; here each deeper depth names the agents whose cells link its worlds
// in, so a 2-agent regress reads "1 knows that 2 knows that 1 knows …" where
// the chips just say "everyone knows". it grows clause by clause with k and,
// once k reaches the deepest level, closes into Mₜ and names the depth it is
// reached at instead of trailing off
export function depthGloss(
  regress: FocusRegress,
  focus: number,
  numAgents: number,
  round: Round,
): string {
  const { k, maxDepth, linkersByDepth } = regress
  // "<who> knows" for one depth: depth 1 is the focused agent alone, a deeper
  // depth names the agents linking its worlds in, reading "everyone" only when
  // they are the whole roster
  const clause = (d: number): string => {
    if (d === 1) return `${focus + 1} knows`
    const owners = [...(linkersByDepth.get(d) ?? [])].sort((a, b) => a - b)
    if (owners.length === 0 || owners.length >= numAgents) return 'everyone knows'
    const names = owners.map((a) => a + 1)
    if (names.length === 1) return `${names[0]} knows`
    return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]} know`
  }
  // the deepest level (depth maxDepth) is Mₜ itself, carried by the tail, so
  // the spoken "knows" clauses run to the lens depth but stop one short of it
  const clauses = Array.from({ length: Math.min(k, maxDepth - 1) }, (_, i) =>
    clause(i + 1),
  )
  const body = clauses.join(' that ')
  // short of the deepest level the sentence trails off; at it the sentence
  // closes into Mₜ, folding in the depth the regress reaches it at
  if (k < maxDepth) return `${body}…`
  const closing = `M${sub(round.round)} (depth ${maxDepth})`
  return body ? `${body} → ${closing}` : `common knowledge at ${closing}`
}
