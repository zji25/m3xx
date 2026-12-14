import { shiftAccent } from './colors'
import type { Round } from './trace'

// the dashed rule marking a segment boundary — a ground shift
export const segmentRule = { stroke: shiftAccent, strokeDasharray: '2 2' } as const

// shared geometry for the posterior charts: thin and vertical, with the round
// up the y axis (round 0 at the bottom, so a later round sits higher) and the
// posterior 0 → 1 across the x axis
export function chartGeom(rounds: Round[]) {
  const w = 130
  const h = 300
  const pad = 26
  const maxRound = rounds.length - 1
  const xFor = (v: number) => pad + v * (w - 2 * pad)
  const yFor = (r: number) =>
    maxRound === 0 ? h - pad : h - pad - (r * (h - 2 * pad)) / maxRound
  return { w, h, pad, maxRound, numAgents: rounds[0].posteriors.length, xFor, yFor }
}

// the derived geometry a chart draws off
export type ChartGeom = ReturnType<typeof chartGeom>

// the y of a segment boundary: the row between a segment's last round s-1 and
// the next segment's first round s
export const segmentBoundaryY = (yFor: ChartGeom['yFor'], s: number) =>
  (yFor(s - 1) + yFor(s)) / 2
