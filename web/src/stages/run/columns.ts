import type { CSSProperties } from 'react'

// fits an agent's name and its longest posterior
const minWidth = 120
const maxWidth = 184
// the posterior's formula runs under the agents, so a lone one has to fit it
const loneMinWidth = 176
const agentMinWidth = (numAgents: number) => (numAgents === 1 ? loneMinWidth : minWidth)
// fits Sₜ written out over a handful of worlds
const setMinWidth = 140
const setMaxWidth = 220
const gap = 12

// one column per agent, then one for Sₜ, shared by the heads and the
// conversation under them, so each announcement sits below its speaker. the
// widths ignore the content, or the two would drift apart
export const logColumns = (numAgents: number): CSSProperties => ({
  display: 'grid',
  gridTemplateColumns:
    `repeat(${numAgents}, minmax(${agentMinWidth(numAgents)}px, ${maxWidth}px)) ` +
    `minmax(${setMinWidth}px, ${setMaxWidth}px)`,
  columnGap: gap,
})

// fits an agent's name over its frame class, and the space below. fixed, so the
// current state can stay in place right under the heads
export const logHeadHeight = 36

// the grid column holding Sₜ
export const setColumn = (numAgents: number) => numAgents + 1

// the least width that holds every column
export const logColumnsWidth = (numAgents: number) =>
  numAgents * agentMinWidth(numAgents) + setMinWidth + numAgents * gap
