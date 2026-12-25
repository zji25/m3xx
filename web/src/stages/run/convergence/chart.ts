import { scaleLinear } from '@visx/scale'

import { shiftAccent } from '../../../theme/colors'
import type { Round } from '../../../model/trace'

// the dashed rule marking a segment boundary — a ground shift
export const segmentRule = { stroke: shiftAccent, strokeDasharray: '2 2' } as const

// the fixed width of one posterior chart
export const chartWidth = 110

// the round axis the rail, the charts and the tree share: a row per round,
// round 0 at the bottom, so a later round sits higher
export function rowGeom(rowCount: number) {
  const h = 230
  const pad = 26
  const lastRow = rowCount - 1
  const yFor =
    lastRow === 0
      ? () => h - pad
      : scaleLinear({ domain: [0, lastRow], range: [h - pad, pad] })
  return { h, pad, lastRow, yFor }
}

// the geometry of a posterior chart: thin and vertical, with the posterior
// across the x axis, scaled to f's range [lo, hi]
export function chartGeom(rounds: Round[], range: { lo: number; hi: number } = { lo: 0, hi: 1 }) {
  const w = chartWidth
  const { h, pad, lastRow: maxRound, yFor } = rowGeom(rounds.length)
  const { lo, hi } = range
  const xFor = scaleLinear({
    domain: [lo, hi === lo ? lo + 1 : hi],
    range: [pad, w - pad],
  })
  return { w, h, pad, maxRound, lo, hi, numAgents: rounds[0].posteriors.length, xFor, yFor }
}

// the y of a segment boundary: the row between a segment's last round s-1 and
// the next segment's first round s
export const segmentBoundaryY = (yFor: (row: number) => number, s: number) =>
  (yFor(s - 1) + yFor(s)) / 2
