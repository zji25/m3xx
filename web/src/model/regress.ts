import { type ModelInput } from './model'
import { successorsOf } from './frame'
import { maxDepthOf, sub, type FrameInfo, type Round } from './trace'

// the agents that link worlds into the focused agent's regress at each depth. a
// depth-1 world is a root, in the agent's own info cell Pᵢ(ω*) ∩ Sₜ, and has no
// linker. a deeper one hangs off a world a single depth less whose Rⱼ reaches
// it. where several agents do, the first counts
function linkersOf(
  model: ModelInput,
  frames: FrameInfo[],
  inS: Set<string>,
  depths: (number | null)[],
): Map<number, Set<number>> {
  const linkers = new Map<number, Set<number>>()
  model.worlds.forEach((w, i) => {
    const d = depths[i] ?? null
    if (d === null || d === 1) return
    const agent = frames.findIndex((_, j) =>
      model.worlds.some(
        (v, vi) =>
          inS.has(v) &&
          depths[vi] === d - 1 &&
          successorsOf(frames, model.worlds, j, v).includes(w),
      ),
    )
    if (agent !== -1) linkers.set(d, (linkers.get(d) ?? new Set<number>()).add(agent))
  })
  return linkers
}

// the worlds the regress reaches by depth k: depth ≤ k, skipping the null
// depths (outside Mₜ). depths is in model-world order, so `worlds` gives the
// labels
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

// the focused agent's regress, bundled for the views that read it (the agent's
// view and the depth control). computed once per focus/depth so both stay in
// step. only built when an agent is focused:
//   - depths:        depth at which each world (in model-world order) enters
//                    the regress, or null outside Mₜ. depth 1 is
//                    the info cell
//   - depthOf:       the same, keyed by world
//   - maxDepth:      where the regress closes into Mₜ; any deeper k is the same
//   - k:             the live lens depth, clamped to maxDepth
//   - linkersByDepth: the distinct linking agents at each depth (the "via …"
//                    note under the everyone chips)
//   - reached:       the worlds lit at the current lens depth k
//   - cellDepthOf:   the depth at which an agent's cell is opened, so a graph
//                    view lights its links only once the regress steps in
export type FocusRegress = ReturnType<typeof focusRegress>

export function focusRegress(
  model: ModelInput,
  frames: FrameInfo[],
  round: Round,
  focus: number,
  depth: number,
) {
  const depths = round.knowledge_depths[focus]
  const depthOf = (w: string) => depths[model.worlds.indexOf(w)] ?? null
  const maxDepth = maxDepthOf(round, focus)
  const k = Math.min(depth, maxDepth)

  const inS = new Set(round.public_set)
  const linkersByDepth = linkersOf(model, frames, inS, depths)
  const reached = reachedAt(model.worlds, depths, k)

  // the depth at which agent `agent`'s outgoing links at `world` first belong
  // in the lens. an S5 cell opens one past its shallowest reached world, with
  // the focused agent's own info cell Pᵢ(ω*) ∩ Sₜ at depth 1, so another
  // agent's links across it light at depth 2 ("j knows"). a general relation Rᵢ
  // is one-way, so `world` opens its links only once the regress reaches it;
  // the focus still seeds its info cell from ω*, and a world off the cone never
  // opens
  const cellDepthOf = (agent: number, world: string): number => {
    if (frames[agent].class === 'S5') {
      let min = Infinity
      for (const v of successorsOf(frames, model.worlds, agent, world)) {
        const d = depthOf(v)
        if (d !== null && d < min) min = d
      }
      if (min === Infinity) return Infinity
      return agent === focus && min === 1 ? 1 : min + 1
    }
    if (agent === focus && world === model.true_world) return 1
    const d = depthOf(world)
    return d === null ? Infinity : d + 1
  }

  return { depths, depthOf, maxDepth, k, linkersByDepth, reached, cellDepthOf }
}

// one depth's piece of the nested-knowledge sentence, so the view can sit each
// piece under the depth chip it expands. `connector` is the word that precedes
// the piece when the sentence is read left to right (empty at depth 1)
export type GlossFragment = {
  depth: number
  connector: '' | 'that'
  text: string
}

// the focused agent's nested knowledge sentence, split one fragment per depth.
// it is the agent-specific expansion of the depth chips, which fold every owner
// past depth 1 into a uniform "everyone knows"; here each deeper depth names
// the agents whose cells link its worlds in, so a 2-agent regress reads "1
// knows that 2 knows that 1 knows …" where the chips just say "everyone knows".
// the fragments are the full sentence, independent of the lens depth k: which
// fragments are reached is a presentation choice (k ≤ depth) left to the view,
// so stepping k never reshapes the text. the deepest level (depth maxDepth) is
// Mₜ itself, so it closes the sentence
export function depthClauses(
  regress: FocusRegress,
  focus: number,
  numAgents: number,
  round: Round,
): GlossFragment[] {
  const { maxDepth, linkersByDepth } = regress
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
  const closing = `M${sub(round.round)}`
  const fragments: GlossFragment[] = []
  for (let d = 1; d <= maxDepth - 1; d++) {
    fragments.push({ depth: d, connector: d === 1 ? '' : 'that', text: clause(d) })
  }
  // the deepest level is the final linking step and the meet at once: its own
  // "knows" clause closing into Mₜ
  fragments.push({
    depth: maxDepth,
    connector: maxDepth === 1 ? '' : 'that',
    text: `${clause(maxDepth)} → ${closing}`,
  })
  return fragments
}
