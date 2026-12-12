import type { Round } from './trace'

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
