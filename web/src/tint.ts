import { event, eventLoss, withAlpha } from './lib/colors'
import type { FRange } from './model/model'

// how strongly |v| tints, in [0, 1]: |v| against the range's largest, zero
// transparent and either extreme full
export function tintWeight(range: FRange, v: number): number {
  const scale = Math.max(Math.abs(range.lo), Math.abs(range.hi))
  return scale === 0 ? 0 : Math.abs(v) / scale
}

// the sign picks the hue: a loss below zero, the event above
export const tintHue = (v: number): string => (v < 0 ? eventLoss : event)

// a value → colour tint shared by the f(ω) column and the charts: the sign
// picks the hue, |v| the alpha
export function valueTint(range: FRange): (v: number) => string {
  return (v) => withAlpha(tintHue(v), tintWeight(range, v))
}
