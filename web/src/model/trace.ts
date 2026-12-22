// typescript mirror of the engine's json output (see engine/src/trace.rs).

// an exact rational serialized as a string, e.g. "1/3" or "0"
export type Q = string

export interface Announcement {
  agent: number
  // the speaker's whole vector posterior at ω*, one coordinate per fⱼ
  value: Q[]
  removed: string[]
}

export interface Round {
  round: number
  announcement: Announcement | null
  public_set: string[]
  // one vector per agent, at the true world (one coordinate per fⱼ); empty for
  // an agent with no posterior there (Rᵢ(ω*) ∩ Sₜ empty)
  posteriors: Q[][]
  // per agent, per cell (partition order): that agent's conditional
  // expectation vector of f on the cell restricted to Sₜ, or null when the
  // cell is empty in Sₜ. a coordinate fⱼ = 1_A is the posterior for that A
  cell_posteriors: (Q[] | null)[][]
  // per agent, per world (model order): E[f | Rᵢ(ω) ∩ Sₜ], or null when the
  // world is out of Sₜ or Rᵢ(ω) ∩ Sₜ is empty. cell_posteriors is empty for an
  // agent given a relation
  world_posteriors: (Q[] | null)[][]
  common_knowledge: string[]
  // one per agent: Pi(ω*) ∩ Sₜ, the worlds agent i still considers possible
  info_cells: string[][]
  // belief_cells[i][j]: the distinct cells of j (within Sₜ) that agent i
  // considers possible at ω*. the diagonal i == j is i's own cell
  belief_cells: string[][][][]
  // knowledge_depths[i][w]: the depth at which world w (model order) enters
  // agent i's knowledge regress at ω*, or null when never. the reached worlds
  // are common_knowledge, off S5 minus ω* when no chain leads back to it
  knowledge_depths: (number | null)[][]
  stable: boolean
  // one per agent: what it would announce next and what that removes
  previews: Announcement[]
}

export type FrameClass = 'S5' | 'S4' | 'KD45' | 'K'

// an agent's relation Rᵢ: its properties and the relation itself, Rᵢ(ω) per
// world in model order. a partition is S5 and its successor sets are its
// cells; off S5 agreement is not guaranteed
export interface FrameInfo {
  class: FrameClass
  reflexive: boolean
  symmetric: boolean
  transitive: boolean
  euclidean: boolean
  serial: boolean
  successors: string[][]
}

export interface Trace {
  rounds: Round[]
  agreed: boolean
  frames: FrameInfo[] // one per agent
}

// the slice of a round needed to resume from it
export interface StateInput {
  round: number
  public_set: string[]
}

// "a/b" -> a/b, "n" -> n. only for the chart; display uses the string as is
export function parseQ(q: Q): number {
  const [n, d] = q.split('/')
  return d === undefined ? Number(n) : Number(n) / Number(d)
}

// a posterior or announcement vector as a readable value: the bare scalar when
// k = 1, else the tuple ⟨a, b, c⟩. empty is a silent agent: "—"
export function formatVector(v: Q[]): string {
  if (v.length === 0) return '—'
  return v.length === 1 ? v[0] : `⟨${v.join(', ')}⟩`
}

// vector equality on exact rationals: the engine prints each coordinate in
// canonical form, so a coordinate-wise string match decides it
export function sameVector(a: Q[], b: Q[]): boolean {
  return a.length === b.length && a.every((x, i) => x === b[i])
}

// digits to subscripts and superscripts
export const sub = (n: number) => String(n).replace(/\d/g, (d) => '₀₁₂₃₄₅₆₇₈₉'[+d])
export const sup = (n: number) => String(n).replace(/\d/g, (d) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[+d])

// where agent a's knowledge regress at ω* closes into Mₜ: any deeper depth is
// the same view
export function maxDepthOf(round: Round, agent: number): number {
  return Math.max(1, ...round.knowledge_depths[agent].map((d) => d ?? 0))
}
