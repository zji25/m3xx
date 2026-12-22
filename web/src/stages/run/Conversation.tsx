import { Fragment, type ReactNode } from 'react'

import { asSet } from '../../model/model'
import { successorsOf } from '../../model/frame'
import { buildTargetProfile, targetClause, type CoordDecl } from '../../model/target'
import { event, inkMuted, shiftAccent } from '../../theme/colors'
import { describeShifts, outcomeOf, type Segment } from '../../model/shift'
import { formatVector, sameVector, sub, type Q, type Round } from '../../model/trace'
import { logDetailSize, panelBox } from '../../theme/styles'
import { ownedBy, povOf } from '../../lens/pov'
import { Reserve } from '../../lens/Reserve'
import { AgentSwatch } from '../../ui/AgentSwatch'
import { Posterior } from '../../ui/Posterior'
import { PosteriorFormula } from './PosteriorFormula'
import { speakerColumns } from './columns'

// the faded dashed rule framing a ground-shift block
const shiftRule = `1px dashed ${shiftAccent}`

// the conversation log: the announce-and-revise dynamics read as a transcript
// that grows upward — the newest block sits on top, round 0 at the bottom.
// across ground shifts, segments stack newest-first with an italic shift block
// between them
export function Conversation(props: {
  segments: Segment[]
  segmentIndex: number
  currentIndex: number
  coords: CoordDecl[]
  // the focused agent, or null for god's omniscient view
  focus: number | null
}) {
  const { segments, segmentIndex, currentIndex, coords, focus } = props
  const pov = povOf(focus)
  const tiny = { fontSize: `${logDetailSize}px` } as const

  const renderSegment = (seg: Segment, segIdx: number) => {
    const { model, rounds, agreed, shifts } = seg
    const targetProfile = buildTargetProfile(model, coords)
    const posterior = (q: Q[]) => <Posterior value={q} coords={targetProfile.coords} />
    // a ground shift can reshape f (a drop or add changes its event A or value
    // set); a reprice leaves it as it was. show f's clause when it differs from
    // the previous segment's, and just note it unchanged otherwise
    const clause = targetClause(targetProfile)
    const prevSeg = segments[segIdx - 1]
    const targetUnchanged =
      prevSeg !== undefined && targetClause(buildTargetProfile(prevSeg.model, coords)) === clause
    const isCurrent = segIdx === segmentIndex
    const shown = isCurrent ? rounds.slice(0, currentIndex + 1) : rounds
    const round0 = rounds[0]
    const numAgents = model.partitions.length
    const atEnd = !isCurrent || currentIndex === rounds.length - 1
    const last = shown[shown.length - 1]

    // why an announcement rules its worlds out: in each removed world the
    // speaker's estimate vector differs from what it announced on some
    // coordinate, grouped by that estimate
    const ruleOutReason = (r: Round, prev: Round | undefined): ReactNode => {
      const a = r.announcement!
      if (a.value.length === 0) return `R${sub(a.agent + 1)}(ω*) ∩ Sₜ is empty: nothing to announce`
      if (a.removed.length === 0) return 'nothing new — same estimate across Sₜ'
      if (!prev) return `rules out ${asSet(a.removed)}`
      const byValue = new Map<string, { q: Q[] | null; ws: string[] }>()
      a.removed.forEach((w) => {
        const q = prev.world_posteriors[a.agent][model.worlds.indexOf(w)]
        const key = formatVector(q ?? [])
        byValue.set(key, { q, ws: [...(byValue.get(key)?.ws ?? []), w] })
      })
      return (
        <>
          rules out{' '}
          {[...byValue].map(([key, { q, ws }], i) => (
            <Fragment key={key}>
              {i > 0 && '; '}
              {asSet(ws)} ({q ? <>estimate {posterior(q)}</> : 'no estimate'} there)
            </Fragment>
          ))}
        </>
      )
    }

    // the listeners who revise after an announcement: each non-speaker whose
    // estimate vector at ω* moves on some coordinate once Sₜ narrows. a
    // listener's move is private to it, so under focus only its own stays
    // visible; the rest keep their slot (see Reserve) so the log holds
    const revisions = (r: Round, prev: Round | undefined) => {
      const speaker = r.announcement!.agent
      if (!prev) return []
      return model.partitions
        .map((_, j) => j)
        .filter((j) => j !== speaker && !sameVector(prev.posteriors[j], r.posteriors[j]))
        .map((j) => ({
          agent: j,
          from: posterior(prev.posteriors[j]),
          to: posterior(r.posteriors[j]),
        }))
    }

    const outcome = outcomeOf(seg)

    return (
      <div key={segIdx} style={segIdx < segmentIndex ? { marginTop: '8px' } : undefined}>
        {atEnd && last?.stable && (
          <div style={{ fontStyle: 'italic' }}>
            <div>
              {outcome.words} {outcome.value && posterior(outcome.value)}
            </div>
            {(numAgents === 1 || agreed) && (
              <div style={tiny}>
                {posterior(last.posteriors[0])} = E[<span style={{ color: event }}>f</span> | Sₜ]
                on Sₜ = {asSet(last.public_set)}
              </div>
            )}
            {numAgents > 1 && agreed && (
              <div style={tiny}>
                everyone knows {posterior(last.posteriors[0])}, and knows the others know it —
                common knowledge
              </div>
            )}
          </div>
        )}

        {[...shown].reverse().map((r) => {
          if (!r.announcement) return null
          const a = r.announcement
          const prev = rounds[r.round - 1]
          return (
            <div key={r.round} style={{ ...speakerColumns(numAgents), marginTop: '6px' }}>
              <div style={{ gridColumn: a.agent + 1, textAlign: 'center', overflowWrap: 'anywhere' }}>
                <div>
                  <AgentSwatch agent={a.agent} numAgents={numAgents} />
                  agent {a.agent + 1}{' '}
                  {a.value.length === 0 ? 'stays silent' : <>announces {posterior(a.value)}</>}
                </div>
                <div style={tiny}>{ruleOutReason(r, prev)}</div>
                {a.removed.length > 0 && <div style={tiny}>Sₜ narrows to {asSet(r.public_set)}</div>}
                {revisions(r, prev).map((rv) => (
                  <Reserve key={rv.agent} pov={pov} seenBy={ownedBy(rv.agent)}>
                    <div style={tiny}>
                      agent {rv.agent + 1} revises {rv.from} → {rv.to}
                    </div>
                  </Reserve>
                ))}
              </div>
            </div>
          )
        })}

        <div style={{ fontStyle: 'italic', marginTop: '6px' }}>
          <div>round 0</div>
          <div style={tiny}>
            {targetUnchanged ? (
              <>
                target <span style={{ color: event }}>f</span> unchanged
              </>
            ) : (
              <>
                target <span style={{ color: event }}>{clause}</span>
              </>
            )}
          </div>
          <div style={tiny}>
            shared prior p over{' '}
            {round0.public_set.length === model.worlds.length ? 'S₀ = Ω =' : 'S₀ ='}{' '}
            {asSet(round0.public_set)}
          </div>
          {model.partitions.map((_, a) => (
            <Reserve key={a} pov={pov} seenBy={ownedBy(a)}>
              <div style={tiny}>
                agent {a + 1} sees {asSet(successorsOf(seg.frames, model.worlds, a, model.true_world))}{' '}
                → estimate {posterior(round0.posteriors[a])}
              </div>
            </Reserve>
          ))}
        </div>

        {shifts.length > 0 && (
          <div
            style={{
              fontStyle: 'italic',
              marginTop: '8px',
              paddingTop: '6px',
              paddingBottom: '6px',
              borderTop: shiftRule,
              borderBottom: shiftRule,
            }}
          >
            ground shift: {describeShifts(shifts, prevSeg?.rounds.at(-1)?.public_set ?? [])}
          </div>
        )}
      </div>
    )
  }

  // stack segments newest-first so the latest rounds sit at the top
  const visible = segments.slice(0, segmentIndex + 1)

  return (
    <div style={panelBox}>
      <div
        style={{
          ...tiny,
          color: inkMuted,
          fontStyle: 'italic',
          marginBottom: '6px',
          display: 'flex',
          flexWrap: 'wrap',
          gap: '6px 24px',
        }}
      >
        <PosteriorFormula />
        <div style={{ flex: '1 1 240px' }}>
          <div>announcement v = qₛ,ₜ(ω*) keeps in the public set only the worlds that share it:</div>
          <div>{'Sₜ₊₁ = { ω ∈ Sₜ : qₛ,ₜ(ω) = v }'}</div>
        </div>
      </div>
      {visible
        .map((seg, segIdx) => ({ seg, segIdx }))
        .reverse()
        .map(({ seg, segIdx }) => renderSegment(seg, segIdx))}
    </div>
  )
}
