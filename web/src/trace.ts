// typescript mirror of the engine's json output (see engine/src/trace.rs).

// an exact rational serialized as a string, e.g. "1/3" or "0"
export type Q = string

export interface Announcement {
  agent: number
  value: Q
  removed: string[]
}

export interface Round {
  round: number
  announcement: Announcement | null
  public_set: string[]
  // one per agent, at the true world
  posteriors: Q[]
  // per agent, per cell (partition order): that agent's posterior for A on
  // the cell restricted to Sₜ, or null when the cell is empty in Sₜ
  cell_posteriors: (Q | null)[][]
  common_knowledge: string[]
  stable: boolean
  // one per agent: what it would announce next and what that removes
  previews: Announcement[]
}

export interface Trace {
  rounds: Round[]
  agreed: boolean
}

// "a/b" -> a/b, "n" -> n. only for the chart; display uses the string as is
export function parseQ(q: Q): number {
  const [n, d] = q.split('/')
  return d === undefined ? Number(n) : Number(n) / Number(d)
}
