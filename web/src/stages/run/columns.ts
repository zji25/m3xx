import type { CSSProperties } from 'react'

// fits an agent's name and its longest posterior
const minWidth = 120
const maxWidth = 184
const gap = 12

// one column per agent, shared by the heads and the conversation under them, so
// each announcement sits below its speaker. the widths ignore the content, or
// the two would drift apart
export const speakerColumns = (numAgents: number): CSSProperties => ({
  display: 'grid',
  gridTemplateColumns: `repeat(${numAgents}, minmax(${minWidth}px, ${maxWidth}px))`,
  columnGap: gap,
})

// the least width that holds every column
export const speakerColumnsWidth = (numAgents: number) =>
  numAgents * minWidth + (numAgents - 1) * gap
