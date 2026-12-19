// who is looking: god, the omniscient default under no focus, or a focused
// agent, who reaches only what it can
export type Pov = { kind: 'god' } | { kind: 'agent'; agent: number }

export const povOf = (focus: number | null): Pov =>
  focus === null ? { kind: 'god' } : { kind: 'agent', agent: focus }

// which povs may see a component; a hidden one keeps its space (see Reserve)
export type SeenBy = (pov: Pov) => boolean

// seen only by god
export const godOnly: SeenBy = (pov) => pov.kind === 'god'

// god or agent i: the slot for content that is i's own
export const ownedBy =
  (agent: number): SeenBy =>
  (pov) =>
    pov.kind === 'god' || (pov.kind === 'agent' && pov.agent === agent)

// the agents to draw across the convergence charts: all for god, else the
// focused agent alone
export const agentsSeenBy = (pov: Pov, numAgents: number): number[] =>
  pov.kind === 'god' ? Array.from({ length: numAgents }, (_, a) => a) : [pov.agent]
