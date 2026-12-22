import { type FrameEdge } from './frame'
import { type FocusRegress } from './regress'
import { type Round } from './trace'

// where each world and link of a round stands for whoever is looking: god, or
// the agent whose regress is given
export interface RoundReading {
  inS: (world: string) => boolean
  // Mₜ. under focus it is what the regress reaches: off S5 that misses ω* when
  // no chain leads back to it, and ringing ω* anyway would give it away
  inM: (world: string) => boolean
  // within the lens depth k; for god, who has no depth, all of Sₜ
  reached: (world: string) => boolean
  // for god, a link inside Sₜ. under focus, a link into Mₜ whose source the
  // regress has opened by depth k. off S5 the focused agent's links out of ω*
  // light even when ω* is not in Mₜ, since they are how its info cell is reached
  linkLit: (edge: FrameEdge) => boolean
}

export function readRound(round: Round, regress: FocusRegress | null): RoundReading {
  const publicSet = new Set(round.public_set)
  const inS = (w: string) => publicSet.has(w)

  if (regress === null) {
    const meet = new Set(round.common_knowledge)
    return {
      inS,
      inM: (w) => meet.has(w),
      reached: inS,
      linkLit: (e) => inS(e.from) && inS(e.to),
    }
  }

  const inM = (w: string) => regress.depthOf(w) !== null
  return {
    inS,
    inM,
    reached: (w) => regress.reached.has(w),
    linkLit: (e) => inM(e.to) && regress.cellDepthOf(e.agent, e.from) <= regress.k,
  }
}
