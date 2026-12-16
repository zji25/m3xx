import type { FRange } from '../../model'
import type { Round } from '../../trace'
import { PosteriorChart } from './PosteriorChart'

// each agent's posterior at ω* by round: the bare posterior chart, with no
// disagreement overlay
export function Timeline(props: {
  rounds: Round[]
  roundIndex: number
  segmentStarts: number[]
  range: FRange
  tint?: (v: number) => string
}) {
  return <PosteriorChart {...props} caption="posterior qᵢ,ₜ(ω*)" />
}
