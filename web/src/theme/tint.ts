import {
  danger,
  event,
  eventLoss,
  mix,
  quantity,
  safe,
  scoreHigh,
  scoreLow,
  surfaceRaised,
  withAlpha,
} from './colors'
import type { FRange } from '../model/model'
import type { HueScheme } from '../model/target'
import { parseQ, type Q } from '../model/trace'

// how strongly |v| tints, in [0, 1]: |v| against the range's largest, zero
// transparent and either extreme full
function tintWeight(range: FRange, v: number): number {
  const scale = Math.max(Math.abs(range.lo), Math.abs(range.hi))
  return scale === 0 ? 0 : Math.abs(v) / scale
}

// v's position across the range, in [0, 1]: the low end 0, the high end 1
function position(range: FRange, v: number): number {
  const span = range.hi - range.lo
  if (span === 0) return 0
  return Math.max(0, Math.min(1, (v - range.lo) / span))
}

// the sign picks the hue: a loss below zero, the event above
const signedHue = (v: number): string => (v < 0 ? eventLoss : event)

// the safety ramp across the range
const safetyHue = (range: FRange, v: number): string =>
  mix(safe, danger, position(range, v))

// the score ramp across the range
const scoreHue = (range: FRange, v: number): string =>
  mix(scoreLow, scoreHigh, position(range, v))

// the share of a ramp wash that is colour; the rest lets the lines read through
const rampWash = 0.5

// the funnel wash for one coordinate: a value → stop colour. the fade schemes
// grade one hue by |v|, zero transparent; the ramp schemes run across the range
// at a constant wash strength
export function washTint(scheme: HueScheme, range: FRange): (v: number) => string {
  if (scheme === 'safety') return (v) => withAlpha(safetyHue(range, v), rampWash)
  if (scheme === 'score') return (v) => withAlpha(scoreHue(range, v), rampWash)
  if (scheme === 'quantity') return (v) => withAlpha(quantity, tintWeight(range, v))
  return (v) => withAlpha(signedHue(v), tintWeight(range, v))
}

// quantity lays its wash in flat bands at f's values, not a fade
export function washStepped(scheme: HueScheme): boolean {
  return scheme === 'quantity'
}

// the colour of f(ω) for one coordinate, opaque over `bg`: the fade schemes
// blend from bg by |v|, a zero already `floor` of the way; the ramp schemes
// show their value's colour
export function fTint(
  scheme: HueScheme,
  range: FRange,
  bg: string,
  floor = 0,
): (v: number) => string {
  const weight = (v: number) => floor + (1 - floor) * tintWeight(range, v)
  if (scheme === 'safety') return (v) => safetyHue(range, v)
  if (scheme === 'score') return (v) => scoreHue(range, v)
  if (scheme === 'quantity') return (v) => mix(bg, quantity, weight(v))
  return (v) => mix(bg, signedHue(v), weight(v))
}

// the strength a written 0 is inked at, so it stays readable
const inkFloor = 0.6

// the ink a value of one coordinate is written in, in the hue a graph node of
// that value is filled with. a posterior averages f, so it lies in f's range
// and reads on the same scale as f(ω)
export function valueInk({ hue, range }: { hue: HueScheme; range: FRange }): (q: Q) => string {
  const tint = fTint(hue, range, surfaceRaised, inkFloor)
  return (q) => tint(parseQ(q))
}
