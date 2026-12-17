// the model input format (see engine/src/model.rs) and helpers over it

import { event, eventLoss, withAlpha } from './colors'
import { parseQ, sub, sup } from './trace'

export interface ModelInput {
  worlds: string[]
  prior: string[]
  // one partition per agent; each partition is a list of cells; each cell is
  // a list of world labels
  partitions: string[][][]
  // the target f: Ω → ℚᵏ, one vector per world in `worlds` order, every vector
  // the same length k ≥ 1 (k = 1 is the scalar f: Ω → ℚ). agents announce
  // E[fⱼ | Pᵢ(ω) ∩ Sₜ] coordinate by coordinate; a coordinate fⱼ = 1_A is the
  // case fⱼ = 1
  target: string[][]
  true_world: string
}

// the number of coordinates k of f: Ω → ℚᵏ
export function arity(model: ModelInput): number {
  return model.target[0]?.length ?? 0
}

// coordinate j of f across the worlds, in `worlds` order
function coordColumn(model: ModelInput, coord: number): string[] {
  return model.target.map((vector) => vector[coord])
}

// the cell of `agent`'s partition that contains `label`, ignoring
// announcements. every world is in exactly one cell, so this always hits
export function cellOf(model: ModelInput, agent: number, label: string): string[] {
  return model.partitions[agent].find((cell) => cell.includes(label)) ?? []
}

// render a set of labels as {a, b, c}
export function asSet(labels: string[]): string {
  return `{${labels.join(', ')}}`
}

// the {fⱼ = 1} set, i.e. A when a coordinate reads fⱼ = 1_A
function membersOfA(model: ModelInput, coord: number): string[] {
  return model.worlds.filter((_, i) => model.target[i][coord] === '1')
}

// the distinct values a coordinate takes, in ascending order, as their exact
// strings
function distinctFValues(column: string[]): string[] {
  const seen = new Map<number, string>()
  column.forEach((v) => {
    if (!seen.has(parseQ(v))) seen.set(parseQ(v), v)
  })
  return [...seen.entries()].sort((a, b) => a[0] - b[0]).map(([, v]) => v)
}

// f's span as [low, high]: the numeric extremes with their exact strings,
// labelling the axis. the posterior E[f | ·] lives inside this range, so the
// charts and tints scale to it. for an indicator it is [0, 1]
export interface FRange {
  lo: number
  hi: number
  loLabel: string
  hiLabel: string
}

function fRange(column: string[]): FRange {
  let lo = column[0]
  let hi = column[0]
  for (const v of column) {
    if (parseQ(v) < parseQ(lo)) lo = v
    if (parseQ(v) > parseQ(hi)) hi = v
  }
  return { lo: parseQ(lo), hi: parseQ(hi), loLabel: lo, hiLabel: hi }
}

export type TargetDisplay =
  // f = 1_A: the event A describes f, read as a probability
  | { kind: 'indicator'; A: string[] }
  // a richer f in [0, 1], read as a degree of safety; tinted by value (beyond
  // 1976/1982)
  | { kind: 'safety' }
  // a richer f whose range crosses zero, read as a gain/loss
  | { kind: 'signed' }
  // any other richer f, read as an expectation of its values f(ω)
  | { kind: 'valued' }

// the safety reading is honoured only when a coordinate's values really sit in
// [0, 1]
function classifyDisplay(
  model: ModelInput,
  coord: number,
  values: string[],
  range: FRange,
  opts: { safety?: boolean },
): TargetDisplay {
  if (values.every((v) => v === '0' || v === '1'))
    return { kind: 'indicator', A: membersOfA(model, coord) }
  if (opts.safety && range.lo >= 0 && range.hi <= 1) return { kind: 'safety' }
  if (range.lo < 0 && range.hi > 0) return { kind: 'signed' }
  return { kind: 'valued' }
}

// how strongly |v| tints, in [0, 1]: |v| against the range's largest, zero
// transparent and either extreme full
export function tintWeight(range: FRange, v: number): number {
  const scale = Math.max(Math.abs(range.lo), Math.abs(range.hi))
  return scale === 0 ? 0 : Math.abs(v) / scale
}

export const tintHue = (v: number): string => (v < 0 ? eventLoss : event)

// a value → colour tint shared by the f(ω) column and the charts: the sign
// picks the hue, |v| the alpha
export function valueTint(range: FRange): (v: number) => string {
  return (v) => withAlpha(tintHue(v), tintWeight(range, v))
}

// one coordinate's descriptor: how fⱼ reads on screen, built once and read,
// never recomputed, by every surface that shows that coordinate
export interface CoordProfile {
  range: FRange
  values: string[]
  display: TargetDisplay
  // fⱼ's base hue; a signed f tints its negative side in the loss hue
  hue: string
  // the posterior wash: |v| sets the alpha, the sign the hue
  tint: (v: number) => string
}

// the descriptor of the whole target f: Ω → ℚᵏ, one CoordProfile per
// coordinate
export interface TargetProfile {
  coords: CoordProfile[]
}

function buildCoordProfile(
  model: ModelInput,
  coord: number,
  opts: { safety?: boolean },
): CoordProfile {
  const column = coordColumn(model, coord)
  const values = distinctFValues(column)
  const range = fRange(column)
  const display = classifyDisplay(model, coord, values, range, opts)
  // one base hue for every reading, for now
  const hue = event
  const tint = valueTint(range)
  return { range, values, display, hue, tint }
}

export function buildTargetProfile(
  model: ModelInput,
  opts: { safety?: boolean } = {},
): TargetProfile {
  const coords = Array.from({ length: arity(model) }, (_, j) =>
    buildCoordProfile(model, j, opts),
  )
  return { coords }
}

// one coordinate's codomain: [0, 1] for a safety score, {0, 1} for an
// indicator, ℚ otherwise
function coordCodomain(c: CoordProfile): string {
  switch (c.display.kind) {
    case 'indicator':
      return '{0, 1}'
    case 'safety':
      return '[0, 1]'
    case 'signed':
    case 'valued':
      return 'ℚ'
  }
}

// a vector coordinate's clause: its event A, its interval, or its value set. a
// safety score is continuous, so it shows the interval with no value list
function coordClause(c: CoordProfile): string {
  switch (c.display.kind) {
    case 'indicator':
      return `= 1_A, A = ${asSet(c.display.A)}`
    case 'safety':
      return '∈ [0, 1]'
    case 'signed':
    case 'valued':
      return `∈ ${asSet(c.values)}`
  }
}

// a scalar target's clause: f whole, not a subscripted fⱼ. a safety score is
// wholly its codomain, so its clause is empty
function scalarClause(c: CoordProfile): string {
  switch (c.display.kind) {
    case 'indicator':
      return `f = 1_A, A = ${asSet(c.display.A)}`
    case 'safety':
      return ''
    case 'signed':
    case 'valued':
      return `f(ω) ∈ ${asSet(c.values)}`
  }
}

// the target on two lines: a signature giving f's codomain, and a coordinate
// line naming each fⱼ's event or value set. `coords` is empty when the
// signature says it all
export interface TargetSummary {
  signature: string
  coords: string
}

export function targetSummary(targetProfile: TargetProfile): TargetSummary {
  const { coords } = targetProfile
  if (coords.length === 1) {
    const c = coords[0]
    return { signature: `: Ω → ${coordCodomain(c)}`, coords: scalarClause(c) }
  }
  const k = coords.length
  const parts = coords.map((c, i) => `f${sub(i + 1)} ${coordClause(c)}`)
  return { signature: `: Ω → ℚ${sup(k)}`, coords: parts.join('; ') }
}
