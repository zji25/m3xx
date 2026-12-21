import type { CSSProperties } from 'react'

import { asSet } from '../../model/model'
import { successorsOf } from '../../model/frame'
import { buildTargetProfile, targetClause, type CoordDecl } from '../../model/target'
import { accent, event, inkMuted, shiftAccent } from '../../lib/colors'
import { describeShifts, type Segment } from '../../model/shift'
import { formatVector, sameVector, type Round } from '../../model/trace'
import { FONT, logDetailSize, panelBox } from '../../styles'
import { ownedBy, povOf } from '../../pov'
import { Reserve } from '../Reserve'
import { colW, gap } from './world-view/layout'

// the ⏮ control that unwinds shifts: a bare green glyph button
const revertButton: CSSProperties = {
  background: 'transparent',
  border: 'none',
  padding: 0,
  fontFamily: 'inherit',
  fontSize: `${FONT.small}px`,
  lineHeight: 1,
  color: accent,
  cursor: 'pointer',
}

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
  // the prior/ω gutter width: announcements shift right by it so each speaker's
  // block sits under its column in the stage, which begins past that gutter
  columnInset: number
  // undo the shift that opened segment and every shift after it
  onResetShiftsFrom: (seg: number) => void
  // drop every shift and rewind segment 0 to its first round
  onRevertAll: () => void
  // the focused agent, or null for god's omniscient view
  focus: number | null
}) {
  const { segments, segmentIndex, currentIndex, columnInset, coords, focus } = props
  const { onResetShiftsFrom, onRevertAll } = props
  const pov = povOf(focus)
  const tiny = { fontSize: `${logDetailSize}px` } as const

  const renderSegment = (seg: Segment, segIdx: number) => {
    const { model, rounds, agreed, shifts } = seg
    const targetProfile = buildTargetProfile(model, coords)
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

    const cellIndexOf = (agent: number, label: string) =>
      model.partitions[agent].findIndex((cell) => cell.includes(label))

    // why an announcement rules its worlds out: in each removed world the
    // speaker's estimate vector differs from what it announced on some
    // coordinate, grouped by that estimate
    const ruleOutReason = (r: Round, prev: Round | undefined): string => {
      const a = r.announcement!
      if (a.removed.length === 0) return 'nothing new — same estimate across Sₜ'
      if (!prev) return `rules out ${asSet(a.removed)}`
      const byValue = new Map<string, string[]>()
      a.removed.forEach((w) => {
        const q = prev.cell_posteriors[a.agent][cellIndexOf(a.agent, w)]
        const key = q ? formatVector(q) : '?'
        byValue.set(key, [...(byValue.get(key) ?? []), w])
      })
      const parts = [...byValue].map(([q, ws]) => `${asSet(ws)} (estimate ${q} there)`)
      return `rules out ${parts.join('; ')}`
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
          from: formatVector(prev.posteriors[j]),
          to: formatVector(r.posteriors[j]),
        }))
    }

    // line each speaker's announcements up under its column in the stage above
    const columnStyle = (agent: number) =>
      ({
        width: colW,
        marginLeft: columnInset + agent * (colW + gap),
        textAlign: 'center',
      } as const)

    return (
      <div key={segIdx} style={segIdx < segmentIndex ? { marginTop: '8px' } : undefined}>
        {atEnd && last?.stable && (
          <div style={{ fontStyle: 'italic' }}>
            <div>
              {numAgents === 1
                ? `stable at ${formatVector(last.posteriors[0])}`
                : agreed
                ? `agents agree on ${formatVector(last.posteriors[0])}`
                : 'stable, but the agents disagree'}
            </div>
            {(numAgents === 1 || agreed) && (
              <div style={tiny}>
                {formatVector(last.posteriors[0])} = E[<span style={{ color: event }}>f</span> | Sₜ]
                on Sₜ = {asSet(last.public_set)}
              </div>
            )}
            {numAgents > 1 && agreed && (
              <div style={tiny}>
                everyone knows {formatVector(last.posteriors[0])}, and knows the others know it —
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
            <div key={r.round} style={{ ...columnStyle(a.agent), marginTop: '6px' }}>
              <div>
                agent {a.agent + 1} announces {formatVector(a.value)}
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
          )
        })}

        <div style={{ fontStyle: 'italic', marginTop: '6px' }}>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: '6px' }}>
            <span style={{ flex: 1 }}>round 0</span>
            {/* revert the whole chain to the start; lives on segment 0 only;
                hidden at the very first state */}
            {segIdx === 0 && !(segmentIndex === 0 && currentIndex === 0) && (
              <button
                type="button"
                onClick={onRevertAll}
                title="revert every shift and return to the start"
                style={revertButton}
              >
                ⏮
              </button>
            )}
          </div>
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
                → estimate {formatVector(round0.posteriors[a])}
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
              display: 'flex',
              alignItems: 'baseline',
              gap: '6px',
            }}
          >
            <div style={{ flex: 1 }}>
              ground shift: {describeShifts(shifts, prevSeg?.rounds.at(-1)?.public_set ?? [])}
            </div>
            <button
              type="button"
              onClick={() => onResetShiftsFrom(segIdx)}
              title="undo this shift and every shift after it"
              style={revertButton}
            >
              ⏮
            </button>
          </div>
        )}
      </div>
    )
  }

  // stack segments newest-first so the latest rounds sit at the top
  const visible = segments.slice(0, segmentIndex + 1)

  return (
    <div style={panelBox}>
      <div style={{ ...tiny, color: inkMuted, fontStyle: 'italic', marginBottom: '6px' }}>
        <div>announcement v = qₛ,ₜ(ω*) keeps in the public set only the worlds that share it:</div>
        <div>{'Sₜ₊₁ = { ω ∈ Sₜ : qₛ,ₜ(ω) = v }'}</div>
      </div>
      {visible
        .map((seg, segIdx) => ({ seg, segIdx }))
        .reverse()
        .map(({ seg, segIdx }) => renderSegment(seg, segIdx))}
    </div>
  )
}
