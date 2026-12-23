// generic graph geometry: place nodes so that groups of them stay apart,
// independent of what the nodes or groups mean

import { hullGap, segmentDistance, type Point } from './hull'

// spacing for a grouped layout: node radius, how far a group's outline reaches
// past its nodes' centres, the lattice the nodes sit on, and the box padding
export interface GroupedGeometry {
  nodeR: number
  outlineR: number
  colGap: number
  rowGap: number
  padX: number
  padY: number
}

export interface LayoutLink {
  from: string
  to: string
  directed: boolean
}

// what makes a layout worse. an overlap outweighs everything else together, so
// a layout with fewer of them always wins
const COST = {
  overlap: 10_000,
  // a link running over a node it does not join. a one-way link there reads as
  // two links
  directedOverNode: 100,
  linkOverNode: 12,
  // loops sit on top of the nodes, where they would hide the arrowhead of a
  // one-way link in the same column
  directedUpright: 5,
  // per row gap of link length, and of the box's size
  linkLength: 1,
  box: 3,
  // per pair of nodes out of reading order
  disorder: 0.4,
}

// the box's preferred width over its height
const ASPECT = 1.5

// the least space left between two outlines
const OUTLINE_GAP = 8

// the search: independent starts, the moves each one tries, and how much worse
// a move may make things at first
const STARTS = 4
const MOVES = 8000
const SLACK = 30

// nodes placed so that, within each grouping, no group's outline (the hull of
// its nodes) meets another's, or with the fewest overlaps found when that
// fails. the same input always gives the same layout. the search is slow
// enough to be worth caching
export function groupedLayout(
  ids: string[],
  groupings: string[][][],
  links: LayoutLink[],
  geom: GroupedGeometry,
): { pos: Map<string, Point>; width: number; height: number } {
  const { nodeR, outlineR, colGap, rowGap, padX, padY } = geom
  const n = ids.length
  const index = new Map(ids.map((id, i) => [id, i]))
  const at = (id: string) => index.get(id)!

  // every two groups that have to stay apart
  const rivals = groupings.flatMap((groups) => {
    const members = groups.map((group) => group.map(at))
    return members.flatMap((a, i) => members.slice(i + 1).map((b) => [a, b]))
  })

  // several links over one pair count once
  const byPair = new Map<string, { a: number; b: number; directed: boolean }>()
  for (const { from, to, directed } of links) {
    if (from === to) continue
    const [a, b] = [at(from), at(to)].sort((x, y) => x - y)
    const key = `${a} ${b}`
    byPair.set(key, { a, b, directed: directed || (byPair.get(key)?.directed ?? false) })
  }
  const pairs = [...byPair.values()]

  const side = Math.ceil(Math.sqrt(n))
  const cols = Math.max(5, 2 * side + 1)
  const rows = Math.max(4, side + 2)
  const spots: Point[] = Array.from({ length: cols * rows }, (_, s) => ({
    x: Math.floor(s / rows) * colGap,
    y: (s % rows) * rowGap,
  }))

  const boxOf = (points: Point[]) => {
    let [left, right, top, bottom] = [Infinity, -Infinity, Infinity, -Infinity]
    for (const { x, y } of points) {
      left = Math.min(left, x)
      right = Math.max(right, x)
      top = Math.min(top, y)
      bottom = Math.max(bottom, y)
    }
    return {
      left,
      top,
      width: right - left + 2 * (padX + nodeR),
      height: bottom - top + 2 * (padY + nodeR),
    }
  }

  // infinite once it reaches `limit`, so a hopeless move is dropped early
  const costOf = (placed: number[], limit: number): number => {
    const p = placed.map((s) => spots[s])
    const { width, height } = boxOf(p)
    let cost = (COST.box * Math.max(width / ASPECT, height)) / rowGap
    for (let i = 0; i < n; i++) {
      // spots are numbered down each column, then across
      for (let j = i + 1; j < n; j++) if (placed[i] > placed[j]) cost += COST.disorder
    }
    for (const { a, b, directed } of pairs) {
      if (directed && p[a].x === p[b].x) cost += COST.directedUpright
      cost += (COST.linkLength * Math.hypot(p[a].x - p[b].x, p[a].y - p[b].y)) / rowGap
    }
    if (cost >= limit) return Infinity
    for (const [a, b] of rivals) {
      const missing =
        2 * outlineR + OUTLINE_GAP - hullGap(a.map((i) => p[i]), b.map((i) => p[i]))
      if (missing > 0) cost += COST.overlap + missing
      if (cost >= limit) return Infinity
    }
    for (const { a, b, directed } of pairs) {
      for (let i = 0; i < n; i++) {
        if (i === a || i === b || segmentDistance(p[i], p[a], p[b]) >= nodeR + 4) continue
        cost += directed ? COST.directedOverNode : COST.linkOverNode
      }
    }
    return cost
  }

  // a fixed pseudo-random sequence, so the search repeats exactly
  let seed = 1
  const random = (below: number) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return Math.floor((seed / 2 ** 32) * below)
  }

  let best = ids.map((_, i) => i)
  let bestCost = costOf(best, Infinity)
  for (let start = 0; start < STARTS; start++) {
    let current = ids.map((_, i) => i)
    let currentCost = costOf(current, Infinity)
    for (let move = 0; move < MOVES; move++) {
      // move one node to a spot, swapping with whoever is there
      const node = random(n)
      const spot = random(spots.length)
      const next = [...current]
      const occupant = current.indexOf(spot)
      if (occupant >= 0) next[occupant] = current[node]
      next[node] = spot
      const slack = SLACK * (1 - move / MOVES) ** 3
      const cost = costOf(next, currentCost + slack)
      if (cost === Infinity) continue
      current = next
      currentCost = cost
      if (cost < bestCost) {
        best = next
        bestCost = cost
      }
    }
  }

  const points = best.map((s) => spots[s])
  const { left, top, width, height } = boxOf(points)
  const pos = new Map(
    ids.map((id, i) => [
      id,
      { x: points[i].x - left + padX + nodeR, y: points[i].y - top + padY + nodeR },
    ]),
  )
  return { pos, width, height }
}
