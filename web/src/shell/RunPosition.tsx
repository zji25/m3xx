import { ink, inkDim, line } from '../theme/colors'
import { KEY, useArrowKeys } from '../lib/useKeys'
import { fragileEqualityAt, outcomeAt, type Segment } from '../model/shift'
import type { CoordProfile } from '../model/target'
import { formatVector } from '../model/trace'
import { FONT } from '../theme/styles'
import { PairHint } from '../ui/KeyHint'
import { Posterior } from '../ui/Posterior'
import { topBarPad } from './TopBar'

// a rule the full height of the bar
const Divider = () => (
  <span
    aria-hidden
    style={{
      alignSelf: 'stretch',
      flexShrink: 0,
      margin: `${-topBarPad}px 0`,
      borderLeft: `1px solid ${line}`,
    }}
  />
)

// where the run stands, the same on every stage: the segment once a ground
// shift has made a second one, the round and, at a stable end, the outcome.
// before that, the place of the outcome says when the posteriors only happen to
// be equal. a text too long for the bar is cut, never wrapped
export function RunPosition(props: {
  segments: Segment[]
  seg: number
  round: number
  coords: CoordProfile[]
  focus: number | null
  // moves along the rounds of every segment; null where the round is fixed
  onStep: ((delta: number) => void) | null
}) {
  const { segments, seg, round, coords, focus, onStep } = props
  const segment = segments[seg]
  const last = segment.rounds.length - 1
  // a focused agent can't see that the others hold the same value, and saying
  // so could give ω* away
  const outcome =
    outcomeAt(segment, round) ?? (focus === null ? fragileEqualityAt(segment, round) : null)

  useArrowKeys(onStep ? { onUp: () => onStep(1), onDown: () => onStep(-1) } : {})

  return (
    <div
      role="status"
      style={{
        flex: '1 1 0',
        minWidth: 0,
        alignSelf: 'stretch',
        display: 'flex',
        alignItems: 'center',
        gap: '12px',
        whiteSpace: 'nowrap',
        fontSize: `${FONT.small}px`,
        color: inkDim,
      }}
    >
      <Divider />
      <span style={{ flexShrink: 0 }}>
        {segments.length > 1 && `segment ${seg} `}
        round {round}/{last}
        {/* keeps its space where the round is fixed, so the outcome stays put */}
        <PairHint
          dir="v"
          a={KEY.up}
          b={KEY.down}
          style={{ marginLeft: '10px', visibility: onStep ? undefined : 'hidden' }}
        />
      </span>
      <Divider />
      {outcome && (
        <span
          title={`${outcome.before}${outcome.value ? formatVector(outcome.value) : ''}${outcome.after}`}
          style={{ color: ink, overflow: 'hidden', textOverflow: 'ellipsis' }}
        >
          {outcome.before}
          {outcome.value && <Posterior value={outcome.value} coords={coords} />}
          {outcome.after}
        </span>
      )}
    </div>
  )
}
