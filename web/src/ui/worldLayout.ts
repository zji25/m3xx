import { cellsOfFrame, framesToEdges } from '../model/frame'
import type { FrameInfo } from '../model/trace'
import { groupedLayout } from '../lib/graph-layout'

// the worlds' layout at scale 1. a cell's region reaches a little past its
// worlds
export const worldGeometry = {
  nodeR: 12,
  outlineR: 19,
  colGap: 72,
  rowGap: 48,
  padX: 28,
  padY: 30,
}

const layouts = new Map<string, ReturnType<typeof groupedLayout>>()

// the worlds placed so that each agent's cells lie apart, for every agent at
// once. it reads the relations over Ω alone, never ω* or Sₜ, so the worlds stay
// put through a run and their places give nothing away under the lens. every
// view of the worlds shares it, so a world sits in the same place in each
export function worldLayout(frames: FrameInfo[], worlds: string[]) {
  const key = JSON.stringify([worlds, frames.map((f) => [f.class === 'S5', f.successors])])
  const known = layouts.get(key)
  if (known) return known
  const layout = groupedLayout(
    worlds,
    frames.filter((f) => f.class === 'S5').map(cellsOfFrame),
    framesToEdges(frames, worlds),
    worldGeometry,
  )
  layouts.set(key, layout)
  return layout
}
