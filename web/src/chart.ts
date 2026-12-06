import type { Round } from './trace'

// shared geometry for the posterior charts
export function chartGeom(rounds: Round[]) {
  const w = 380
  const h = 160
  const pad = 28
  const maxRound = rounds.length - 1
  const xFor = (i: number) =>
    maxRound === 0 ? pad : pad + (i * (w - 2 * pad)) / maxRound
  const yFor = (v: number) => h - pad - v * (h - 2 * pad)
  return { w, h, pad, numAgents: rounds[0].posteriors.length, xFor, yFor }
}
