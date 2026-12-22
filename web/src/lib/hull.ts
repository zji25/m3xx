// generic geometry: the outline that encloses a set of points, and the gaps
// between such outlines

export interface Point {
  x: number
  y: number
}

// > 0 when o → a → b turns toward increasing angle
const turn = (o: Point, a: Point, b: Point) =>
  (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x)

// the convex hull's corners, by increasing angle
function convexHull(points: Point[]): Point[] {
  const sorted = [...points].sort((a, b) => a.x - b.x || a.y - b.y)
  if (sorted.length < 3) return sorted
  const chain = (ps: Point[]) => {
    const out: Point[] = []
    for (const p of ps) {
      while (out.length >= 2 && turn(out[out.length - 2], out[out.length - 1], p) <= 1e-6) out.pop()
      out.push(p)
    }
    return out.slice(0, -1)
  }
  return [...chain(sorted), ...chain(sorted.reverse())]
}

// an svg path around the points' convex hull, `r` outside it with round corners
export function roundedHull(points: Point[], r: number): string {
  const hull = convexHull(points)
  if (hull.length === 1) {
    const [{ x, y }] = hull
    return `M ${x - r} ${y} A ${r} ${r} 0 1 1 ${x + r} ${y} A ${r} ${r} 0 1 1 ${x - r} ${y} Z`
  }
  const sides = hull.map((a, i) => {
    const b = hull[(i + 1) % hull.length]
    const len = Math.hypot(b.x - a.x, b.y - a.y)
    const nx = ((b.y - a.y) / len) * r
    const ny = (-(b.x - a.x) / len) * r
    return { from: { x: a.x + nx, y: a.y + ny }, to: { x: b.x + nx, y: b.y + ny } }
  })
  const path = sides.map(({ from, to }, i) => {
    const next = sides[(i + 1) % sides.length].from
    return `${i === 0 ? `M ${from.x} ${from.y} ` : ''}L ${to.x} ${to.y} A ${r} ${r} 0 0 1 ${next.x} ${next.y}`
  })
  return `${path.join(' ')} Z`
}

// the gap between two point sets' convex hulls, negative where they overlap
export function hullGap(a: Point[], b: Point[]): number {
  let widest = -Infinity
  const measureAlong = (dx: number, dy: number) => {
    const len = Math.hypot(dx, dy)
    if (len === 0) return
    let [aLo, aHi, bLo, bHi] = [Infinity, -Infinity, Infinity, -Infinity]
    for (const p of a) {
      const t = p.x * dx + p.y * dy
      aLo = Math.min(aLo, t)
      aHi = Math.max(aHi, t)
    }
    for (const p of b) {
      const t = p.x * dx + p.y * dy
      bLo = Math.min(bLo, t)
      bHi = Math.max(bHi, t)
    }
    widest = Math.max(widest, (bLo - aHi) / len, (aLo - bHi) / len)
  }
  // the widest gap lies across a side of one hull or between two corners
  for (const points of [a, b]) {
    points.forEach((p, i) => {
      for (let j = i + 1; j < points.length; j++) measureAlong(p.y - points[j].y, points[j].x - p.x)
    })
  }
  for (const p of a) for (const q of b) measureAlong(q.x - p.x, q.y - p.y)
  return widest
}

// how far a point lies from the segment between two others
export function segmentDistance(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const along = ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy)
  const t = Math.max(0, Math.min(1, along))
  return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy)
}
