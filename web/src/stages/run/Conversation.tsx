import { Fragment } from 'react'

import { asSet } from '../../model/model'
import {
  buildTargetProfile,
  targetClause,
  type CoordDecl,
  type CoordProfile,
} from '../../model/target'
import { agentColor, inkDim, inkMuted, line, shiftAccent, surfaceState } from '../../theme/colors'
import { describeShifts, outcomeAt, type Segment } from '../../model/shift'
import {
  formatVector,
  sameVector,
  sub,
  type Announcement,
  type Q,
  type Round,
} from '../../model/trace'
import { logDetailSize, panelBox, panelPad, struck } from '../../theme/styles'
import { ownedBy, povOf, type Pov } from '../../lens/pov'
import { Reserve } from '../../lens/Reserve'
import { Posterior } from '../../ui/Posterior'
import { logColumns, logHeadHeight, setColumn } from './columns'

const tiny = { fontSize: `${logDetailSize}px` } as const

// the faded dashed rule framing a ground-shift block
const shiftRule = `1px dashed ${shiftAccent}`

// space between rounds, wider than any gap inside one, so a revision reads with
// the announcement below it
const roundGap = '12px'

// what is said of a whole segment, not of one round: its outcome and the ground
// shift that opened it. larger and brighter than a round's mark
const segmentNote = {
  textAlign: 'center',
  textWrap: 'balance',
  fontSize: '10.5px',
  color: inkDim,
} as const

// the time mark a round grows up from, set into the rule that parts it from the
// earlier one below
function RoundMark({ round }: { round: number }) {
  const rule = <span style={{ flex: 1, borderTop: `1px solid ${line}` }} />
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: '8px',
        // closer to the round it names than to the one below
        marginTop: '6px',
        ...tiny,
        color: inkMuted,
      }}
    >
      {rule}
      <span>round {round}</span>
      {rule}
    </div>
  )
}

// the outline marking a value as announced, heard by everyone. a posterior an
// agent only holds privately goes without one
const bubble = {
  display: 'inline-block',
  maxWidth: '100%',
  boxSizing: 'border-box',
  padding: '1px 6px',
  borderRadius: 5,
} as const

const cell = (column: number, row: number) =>
  ({ gridColumn: column, gridRow: row, textAlign: 'center', overflowWrap: 'anywhere' }) as const

// where the run stands between announcements: each agent's private posterior at
// ω*, and the public set Sₜ. the tint sets a state apart from the rounds that
// move it
function StateRow(props: {
  round: Round
  // the state the run stands in, which stays under the heads as the log scrolls
  now?: boolean
  worlds: string[]
  coords: CoordProfile[]
  coord: number
  pov: Pov
}) {
  const { round, now, worlds, coords, coord, pov } = props
  const numAgents = round.posteriors.length
  return (
    <div
      style={{
        ...logColumns(numAgents),
        // edge to edge in the panel, its content still on the columns
        margin: `0 -${panelPad}px`,
        padding: `5px ${panelPad}px`,
        background: surfaceState,
        ...(now && { position: 'sticky', top: logHeadHeight, zIndex: 1 }),
      }}
    >
      {round.posteriors.map((q, j) => (
        <div key={j} style={cell(j + 1, 1)}>
          <Reserve pov={pov} seenBy={ownedBy(j)}>
            <Posterior value={q} coords={coords} selected={coord} />
          </Reserve>
        </div>
      ))}
      <div style={{ ...cell(setColumn(numAgents), 1), textWrap: 'balance' }}>
        S{sub(round.round)} = {round.public_set.length === worlds.length && 'Ω = '}
        {asSet(round.public_set)}
      </div>
    </div>
  )
}

// Sₜ₋₁ with this round's removed worlds struck through, so the unstruck ones
// are Sₜ
function StruckSet({ before, removed }: { before: string[]; removed: string[] }) {
  return (
    <>
      {'{'}
      {before.map((w, i) => (
        <Fragment key={w}>
          {i > 0 && ', '}
          {removed.includes(w) ? (
            <span style={{ ...struck(false), color: inkMuted }}>{w}</span>
          ) : (
            w
          )}
        </Fragment>
      ))}
      {'}'}
    </>
  )
}

// why an announcement rules its worlds out: in each removed world the speaker's
// posterior differs from what it announced, or is undefined there. one line per
// distinct posterior
function RuleOutReason(props: {
  announcement: Announcement
  prev: Round
  worlds: string[]
  coords: CoordProfile[]
}) {
  const { announcement, prev, worlds, coords } = props
  const { agent, removed } = announcement
  if (removed.length === 0) return 'rules out nothing'
  const q = `q${sub(agent + 1)}`
  const byValue = new Map<string, { value: Q[] | null; at: string[] }>()
  removed.forEach((w) => {
    const value = prev.world_posteriors[agent][worlds.indexOf(w)]
    const key = formatVector(value ?? [])
    byValue.set(key, { value, at: [...(byValue.get(key)?.at ?? []), w] })
  })
  return [...byValue].map(([key, { value, at }]) => (
    <div key={key}>
      on {asSet(at)} {q}
      {value ? <> = <Posterior value={value} coords={coords} /></> : ' undefined'}
    </div>
  ))
}

// one round, read upward: the announcement and why it rules worlds out, then Sₜ
// narrowing, then the revisions on one row, since all agents revise at once
function RoundRow(props: {
  round: Round
  announcement: Announcement
  prev: Round
  worlds: string[]
  coords: CoordProfile[]
  pov: Pov
}) {
  const { round, announcement, prev, worlds, coords, pov } = props
  const speaker = announcement.agent
  const numAgents = round.posteriors.length
  return (
    <>
      <div style={{ ...logColumns(numAgents), marginTop: roundGap }}>
        {/* whoever's posterior at ω* moves once Sₜ narrows, the speaker
            included */}
        {round.posteriors.map((q, j) => {
          const before = prev.posteriors[j]
          if (sameVector(before, q)) return null
          return (
            <div key={j} style={{ ...cell(j + 1, 1), ...tiny, alignSelf: 'end', marginBottom: '2px' }}>
              <Reserve pov={pov} seenBy={ownedBy(j)}>
                <Posterior value={before} coords={coords} />
                {/* a vector f is too wide for old and new on one line */}
                {coords.length > 1 ? <br /> : ' '}→ <Posterior value={q} coords={coords} />
              </Reserve>
            </div>
          )
        })}
        <div style={{ ...cell(setColumn(numAgents), 2), marginBottom: '2px' }}>
          <StruckSet before={prev.public_set} removed={announcement.removed} />
        </div>
        <div style={{ ...cell(speaker + 1, 3), alignSelf: 'baseline' }}>
          <span style={{ ...bubble, border: `1px solid ${agentColor(speaker, numAgents)}` }}>
            <Posterior value={announcement.value} coords={coords} />
          </span>
        </div>
        <div style={{ ...cell(setColumn(numAgents), 3), ...tiny, alignSelf: 'baseline' }}>
          <RuleOutReason announcement={announcement} prev={prev} worlds={worlds} coords={coords} />
        </div>
      </div>
      <RoundMark round={round.round} />
    </>
  )
}

// one segment up to `lastRound`: its outcome, the state it has reached, its
// rounds, the state it started from, then the ground shift that opened it
function SegmentLog(props: {
  segment: Segment
  // the segment the shift was made from, absent for the opening one
  previous: Segment | undefined
  lastRound: number
  // whether the run stands in this segment; only then does the state it has
  // reached get a row
  current: boolean
  coordDecls: CoordDecl[]
  coord: number
  pov: Pov
}) {
  const { segment, previous, lastRound, current, coordDecls, coord, pov } = props
  const { model, rounds, shifts } = segment
  const { worlds } = model
  const targetProfile = buildTargetProfile(model, coordDecls)
  const { coords } = targetProfile
  const outcome = outcomeAt(segment, lastRound)
  const state = { worlds, coords, coord, pov }
  // a ground shift can reshape f (a drop or add changes its event A or value
  // set); a reprice leaves it as it was. the divider names f only when it
  // changed
  const clause = targetClause(targetProfile)
  const targetChanged =
    previous && targetClause(buildTargetProfile(previous.model, coordDecls)) !== clause

  // no wrapper, so the current state stays in place past its own segment, over
  // the earlier ones too
  return (
    <>
      {outcome && (
        <div style={{ ...segmentNote, padding: '6px 0' }}>
          {outcome.before}
          {outcome.value && <Posterior value={outcome.value} coords={coords} />}
          {outcome.after}
        </div>
      )}

      {current && <StateRow round={rounds[lastRound]} now {...state} />}

      {rounds
        .slice(1, lastRound + 1)
        .map(
          (round, i) =>
            round.announcement && (
              <RoundRow
                key={round.round}
                round={round}
                announcement={round.announcement}
                prev={rounds[i]}
                worlds={worlds}
                coords={coords}
                pov={pov}
              />
            ),
        )
        .reverse()}

      {/* before anyone speaks the current state is the starting one */}
      {!(current && lastRound === 0) && (
        <div style={{ marginTop: lastRound > 0 ? roundGap : undefined }}>
          <StateRow round={rounds[0]} {...state} />
        </div>
      )}

      {previous && (
        <div
          style={{
            ...segmentNote,
            margin: `${roundGap} 0 2px`,
            padding: '6px 0',
            borderTop: shiftRule,
            borderBottom: shiftRule,
          }}
        >
          ground shift: {describeShifts(shifts, previous.rounds[previous.rounds.length - 1].public_set)}
          {targetChanged && ` · target now ${clause}`}
        </div>
      )}
    </>
  )
}

// the conversation log: the announce-and-revise dynamics read as a transcript
// that grows upward — the newest block sits on top, round 0 at the bottom.
// across ground shifts, segments stack newest-first with a shift block
// between them
export function Conversation(props: {
  segments: Segment[]
  segmentIndex: number
  currentIndex: number
  coords: CoordDecl[]
  coord: number
  // the focused agent, or null for god's omniscient view
  focus: number | null
}) {
  const { segments, segmentIndex, currentIndex, coords, coord, focus } = props
  const pov = povOf(focus)

  return (
    <div style={{ ...panelBox, padding: `0 ${panelPad}px` }}>
      {segments
        .slice(0, segmentIndex + 1)
        .map((segment, i) => (
          <SegmentLog
            key={i}
            segment={segment}
            previous={segments[i - 1]}
            lastRound={i === segmentIndex ? currentIndex : segment.rounds.length - 1}
            current={i === segmentIndex}
            coordDecls={coords}
            coord={coord}
            pov={pov}
          />
        ))
        .reverse()}
    </div>
  )
}
