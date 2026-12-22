import { Fragment, useState } from 'react'

import { event, ink, inkMuted, line, surface } from '../../../theme/colors'
import { heldAxioms } from '../../../model/frame'
import { type ModelInput } from '../../../model/model'
import { sub, type FrameInfo, type Round } from '../../../model/trace'
import { FONT } from '../../../theme/styles'
import { AgentSwatch } from '../../../ui/AgentSwatch'
import { CoordButton } from '../../../ui/CoordButton'
import { SteadyLabel } from '../../../ui/SteadyLabel'
import { ownedBy, povOf } from '../../../lens/pov'
import { Reserve } from '../../../lens/Reserve'
import { absGlyph, colW, gap, leftW, omegaX, priorGlyphX, rowGap, type Layout } from './layout'

// the agent's frame class; hovering lists the axioms it holds
function FrameTag({ frame }: { frame: FrameInfo }) {
  const [open, setOpen] = useState(false)
  const held = heldAxioms(frame)
  return (
    <div
      style={{ position: 'relative', fontSize: `${FONT.tiny}px`, color: inkMuted, lineHeight: 1.1, marginTop: 1 }}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <span style={{ cursor: 'help' }}>{frame.class}</span>
      {open && held.length > 0 && (
        <div
          style={{
            position: 'absolute',
            left: '50%',
            top: '100%',
            transform: 'translateX(-50%)',
            marginTop: 2,
            zIndex: 10,
            whiteSpace: 'nowrap',
            textAlign: 'left',
            background: surface,
            border: `1px solid ${line}`,
            borderRadius: 3,
            padding: '3px 6px',
            color: ink,
            pointerEvents: 'none',
          }}
        >
          {held.map((axiom) => (
            <div key={axiom}>{axiom}</div>
          ))}
        </div>
      )}
    </div>
  )
}

// the grid header: the qᵢ,ₜ definition, the p(ω)/ω/f(ω) glyphs over the left
// region and gutters, and each agent's name over its posterior qᵢ. focusing an
// agent hides the other agents' posteriors qⱼ — unannounced, so out of its
// reach — while each keeps its slot so nothing reflows
export function AgentHeader(props: {
  model: ModelInput
  frames: FrameInfo[]
  round: Round
  coord: number
  focus: number | null
  layout: Layout
  onSelectCoord: (c: number) => void
}) {
  const { model, frames, round, coord, focus, layout, onSelectCoord } = props
  const numAgents = model.partitions.length
  const agents = model.partitions.map((_, a) => a)
  const pov = povOf(focus)
  const f = <span style={{ color: event }}>f</span>
  const sigma = (
    <>
      Σ<span style={{ fontSize: '0.75em', verticalAlign: 'sub' }}>ω'∈Pᵢ(ω)∩Sₜ</span>
    </>
  )

  return (
    <>
    <div style={{ marginTop: 6, display: 'flex', justifyContent: 'flex-start' }}>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'auto auto auto',
          columnGap: 4,
          alignItems: 'center',
          fontSize: `${FONT.tiny}px`,
          color: inkMuted,
          whiteSpace: 'nowrap',
        }}
      >
        <span style={{ textAlign: 'right' }}>qᵢ,ₜ(ω)</span>
        <span>=</span>
        <span style={{ textAlign: 'left' }}>E[{f}(ω) | Pᵢ(ω) ∩ Sₜ]</span>
        <span />
        <span>=</span>
        <span
          style={{ display: 'inline-flex', flexDirection: 'column', alignItems: 'stretch' }}
        >
          <span style={{ textAlign: 'center', padding: '0 4px' }}>
            {sigma} p(ω')·{f}(ω')
          </span>
          <span style={{ borderTop: '1px solid currentColor', margin: '1px 0' }} />
          <span style={{ textAlign: 'center', padding: '0 4px' }}>{sigma} p(ω')</span>
        </span>
      </div>
    </div>
    <div style={{ position: 'relative', marginTop: rowGap / 2 }}>
      <div
        style={{
          marginLeft: leftW,
          display: 'grid',
          gridTemplateColumns: `repeat(${numAgents}, ${colW}px)`,
          columnGap: gap,
          alignItems: 'end',
        }}
      >
        {agents.map((a) => (
          <div key={a} style={{ textAlign: 'center' }}>
            <div
              style={{
                fontSize: `${FONT.label}px`,
                fontWeight: focus === a ? 'bold' : 'normal',
                color: focus === null || focus === a ? ink : inkMuted,
              }}
            >
              <AgentSwatch agent={a} numAgents={numAgents} />
              <SteadyLabel>agent {a + 1}</SteadyLabel>
            </div>
            <FrameTag frame={frames[a]} />
            <Reserve pov={pov} seenBy={ownedBy(a)}>
              <div style={{ fontSize: `${FONT.label}px` }}>
                {/* one focused agent needs no index to tell its q apart */}
                q{focus === null && sub(a + 1)} = {round.posteriors[a][coord]}
              </div>
            </Reserve>
          </div>
        ))}
      </div>
      {/* p(ω) over the prior gutter */}
      {absGlyph(priorGlyphX, <>p(&omega;)</>)}
      {/* ω over the left label column; f(ω) over its gutter, or each fⱼ of a
          vector over its own */}
      {absGlyph(omegaX, <>&omega;</>)}
      {layout.arity === 1
        ? absGlyph(layout.fX, <span style={{ color: event }}>f(&omega;)</span>)
        : Array.from({ length: layout.arity }, (_, c) => (
            <Fragment key={c}>
              {absGlyph(
                layout.fColCenter(c),
                <CoordButton coord={c} selected={c === coord} onSelect={onSelectCoord} />,
              )}
            </Fragment>
          ))}
    </div>
    </>
  )
}
