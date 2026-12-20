// the target f: Ω → ℚᵏ: how a preset declares each coordinate, how the values
// are built, and how the coordinate reads on screen. each coordinate declares
// its kind through a builder here; the reading turns that declaration, with the
// values f actually takes, into what each surface draws. a declared reading
// still has to agree with the model it labels

import {
  asSet,
  coordColumn,
  distinctFValues,
  fRange,
  membersOfA,
  type FRange,
  type ModelInput,
} from './model'
import { parseQ, sub, sup } from './trace'

// a coordinate's reading. invented names, marked at each case
export type FReading =
  // values ⊆ {0, 1}: a probability of the event A
  | { kind: 'indicator'; A: string[] }
  // values within [0, 1]: a graded level in [0, 1]
  | { kind: 'unit' }
  // values straddle 0: an expected gain/loss about 0
  | { kind: 'signed' }
  // values within [0, hi], hi > 1: a nonnegative quantity
  | { kind: 'magnitude' }
  // anything else: an expectation of f's values
  | { kind: 'general' }

// the bare reading kind, without an indicator's event A: what a kind declares
export type ReadingKind = FReading['kind']

// how a value picks its hue, shared by the funnel wash and the f(ω) gutter; the
// wash intensity still climbs with |v|
export type HueScheme =
  // always the event hue: a probability of the event A
  | 'event'
  // the event hue above zero, the loss hue below: a signed gain / loss
  | 'signed'
  // a green → red ramp across the range: a safety level, red the dangerous
  // high end
  | 'safety'
  // an amber → teal ramp across the range: a score, teal the strong high end
  | 'score'
  // one violet hue deepening with the amount: a nonnegative quantity
  | 'quantity'

// how one coordinate of f reads and colours on screen, carried from its kind
export interface CoordDecl {
  reading: ReadingKind
  hue: HueScheme
  noun: string
}

// one coordinate of f before the worlds are fixed: a builder for its values
// over the world list, plus the declaration it reads and colours by. every
// kind fixes its reading and hue and gives a default noun; the noun is the one
// adjustable caption, except an indicator, which is always a probability
export interface CoordSpec extends CoordDecl {
  build: (worlds: string[]) => string[]
}

function frac(num: number, den: number): string {
  if (num === 0) return '0'
  const g = gcd(Math.abs(num), Math.abs(den))
  const p = num / g
  const q = den / g
  return q === 1 ? `${p}` : `${p}/${q}`
}

function gcd(a: number, b: number): number {
  return b === 0 ? a : gcd(b, a % b)
}

// a binary coordinate f = 1_A: 1 on the members of A, 0 off them
export function indicator(members: string[]): CoordSpec {
  return {
    reading: 'indicator',
    hue: 'event',
    noun: 'probability',
    build: (worlds) => worlds.map((w) => (members.includes(w) ? '1' : '0')),
  }
}

// an even ramp f(ωᵢ) = i/(n−1), 0 to 1 across the n worlds
export function linear(noun = 'level'): CoordSpec {
  return {
    reading: 'unit',
    hue: 'safety',
    noun,
    build: (worlds) => {
      const den = worlds.length - 1
      return worlds.map((_, i) => (den === 0 ? '0' : frac(i, den)))
    },
  }
}

// an exponential-decay score f(ωᵢ) = 1/2ⁱ: 1, 1/2, 1/4, …
export function exponential(noun = 'score'): CoordSpec {
  return {
    reading: 'unit',
    hue: 'score',
    noun,
    build: (worlds) => worlds.map((_, i) => (i === 0 ? '1' : `1/${2 ** i}`)),
  }
}

// explicit values straddling 0: an expected gain / loss about zero
export function signed(values: string[], noun = 'gain / loss'): CoordSpec {
  return { reading: 'signed', hue: 'signed', noun, build: () => values }
}

// explicit values within [0, 1]: a graded level
export function graded(values: string[], noun = 'level'): CoordSpec {
  return { reading: 'unit', hue: 'safety', noun, build: () => values }
}

// explicit nonnegative values reaching past 1: a quantity
export function magnitude(values: string[], noun = 'quantity'): CoordSpec {
  return { reading: 'magnitude', hue: 'quantity', noun, build: () => values }
}

// the target f = (f₁, …, fₖ) from its coordinate specs: the value matrix for
// ModelInput, one vector per world, and the per-coordinate declarations
export function target(
  worlds: string[],
  ...specs: CoordSpec[]
): { values: string[][]; coords: CoordDecl[] } {
  const columns = specs.map((s) => s.build(worlds))
  const values = worlds.map((_, i) => columns.map((column) => column[i]))
  const coords = specs.map(({ reading, hue, noun }) => ({ reading, hue, noun }))
  return { values, coords }
}

// one coordinate's descriptor: how fⱼ reads on screen, built once and read,
// never recomputed, by every surface that shows that coordinate
export interface CoordProfile {
  range: FRange
  values: string[]
  reading: FReading
  hue: HueScheme
  noun: string
}

// the descriptor of the whole target f: Ω → ℚᵏ, one CoordProfile per coordinate
export interface TargetProfile {
  coords: CoordProfile[]
}

// a declared reading kind as a full FReading; an indicator carries its event A,
// recomputed from the current model so it tracks worlds dropped or added
function readingOfKind(model: ModelInput, coord: number, kind: ReadingKind): FReading {
  return kind === 'indicator' ? { kind, A: membersOfA(model, coord) } : { kind }
}

function buildCoordProfile(model: ModelInput, coord: number, decl: CoordDecl): CoordProfile {
  const column = coordColumn(model, coord)
  const values = distinctFValues(column)
  const range = fRange(column)
  const reading = readingOfKind(model, coord, decl.reading)
  return { range, values, reading, hue: decl.hue, noun: decl.noun }
}

export function buildTargetProfile(model: ModelInput, coords: CoordDecl[]): TargetProfile {
  return { coords: coords.map((decl, j) => buildCoordProfile(model, j, decl)) }
}

// one coordinate's codomain: {0, 1} for an indicator, [0, 1] for a unit level,
// ℚ otherwise
function coordCodomain(c: CoordProfile): string {
  switch (c.reading.kind) {
    case 'indicator':
      return '{0, 1}'
    case 'unit':
      return '[0, 1]'
    case 'signed':
    case 'magnitude':
    case 'general':
      return 'ℚ'
  }
}

// past a handful a written-out value set stops reading as a set
const MAX_LISTED_VALUES = 5

// a short-valued f shows its values, a longer one its interval
function valueClause(c: CoordProfile): string {
  if (c.values.length > MAX_LISTED_VALUES)
    return `∈ [${c.range.loLabel}, ${c.range.hiLabel}]`
  return `∈ ${asSet(c.values)}`
}

// one coordinate's label: fⱼ with its clause, naming its event or values
export function coordLabel(c: CoordProfile, index: number): string {
  return `f${sub(index + 1)} ${coordClause(c)}`
}

// a vector coordinate's clause: its event A, its unit interval, or its values
function coordClause(c: CoordProfile): string {
  switch (c.reading.kind) {
    case 'indicator':
      return `= 1_A, A = ${asSet(c.reading.A)}`
    case 'unit':
      return '∈ [0, 1]'
    case 'signed':
    case 'magnitude':
    case 'general':
      return valueClause(c)
  }
}

// a scalar target's clause: f whole, not a subscripted fⱼ. a unit level is
// wholly its codomain, so its clause is empty
function scalarClause(c: CoordProfile): string {
  switch (c.reading.kind) {
    case 'indicator':
      return `f = 1_A, A = ${asSet(c.reading.A)}`
    case 'unit':
      return ''
    case 'signed':
    case 'magnitude':
    case 'general':
      return `f(ω) ${valueClause(c)}`
  }
}

// the target on two lines: a signature giving f's codomain, and a coordinate
// line naming each fⱼ's event or values. `coords` is empty when the signature
// says it all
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
  const parts = coords.map((c, i) => coordLabel(c, i))
  return { signature: `: Ω → ℚ${sup(k)}`, coords: parts.join('; ') }
}

// f in one line for the transcript footer, in the coordinate-clause form the
// coordinate labels use: a scalar reads as plain f with its clause, a vector
// lists each fⱼ. names what f is — the event A or value set a ground shift can
// change — and leaves its codomain to the header
export function targetClause(targetProfile: TargetProfile): string {
  const { coords } = targetProfile
  if (coords.length === 1) return `f ${coordClause(coords[0])}`
  return coords.map((c, i) => coordLabel(c, i)).join('; ')
}

// past a dozen the comb crowds into a solid edge, no longer reading as ticks
const MAX_TICKED_VALUES = 12

// values to tick on a coordinate's axis, telling the readings apart: an
// indicator reads from its two ends alone, a short-valued f ticks each value,
// a finely-graded f stays a smooth band under the wash
export function axisTicks(c: CoordProfile): number[] {
  if (c.reading.kind === 'indicator') return []
  if (c.values.length <= MAX_TICKED_VALUES) return c.values.map(parseQ)
  return []
}
