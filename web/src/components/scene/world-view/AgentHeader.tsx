import { Fragment, useState } from 'react'

import { accent, agentColor, event, ink, inkMuted, line, surface } from '../../../lib/colors'
import { type ModelInput } from '../../../model/model'
import { sub, type FrameInfo, type Round } from '../../../model/trace'
import { FONT, selectedControl } from '../../../styles'
import { KeyHint } from '../../KeyHint'
import { ownedBy, povOf } from '../../../pov'
import { Reserve } from '../../Reserve'
import { absGlyph, colW, gap, leftW, omegaX, priorGlyphX, rowGap, type Layout } from './layout'

// the properties of Rᵢ, each the frame condition of one modal axiom
const PROPERTIES: { key: keyof FrameInfo; axiom: string }[] = [
  { key: 'reflexive', axiom: '[T] reflexive: what i knows is true' },
  { key: 'symmetric', axiom: '[B] symmetric: the link graph is undirected' },
  { key: 'transitive', axiom: '[4] transitive: positive introspection' },
  { key: 'euclidean', axiom: '[5] euclidean: negative introspection' },
  { key: 'serial', axiom: '[D] serial: beliefs are consistent' },
]

// the agent's frame class, keyed by the agent colour
// hovering lists the axioms it holds
function FrameTag({ frame }: { frame: FrameInfo }) {
  const [open, setOpen] = useState(false)
  const held = PROPERTIES.filter(({ key }) => frame[key]).map(({ axiom }) => axiom)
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

// the stage header: the qᵢ,ₜ definition, the p(ω)/ω/f(ω) glyphs over the left
// region and gutters, and a focus button per agent sitting over its posterior
// qᵢ. focusing an agent hides the other agents' posteriors qⱼ — unannounced,
// so out of its reach — while each keeps its slot so nothing reflows
export function AgentHeader(props: {
  model: ModelInput
  frames: FrameInfo[]
  round: Round
  coord: number
  focus: number | null
  layout: Layout
  onToggle: (a: number) => void
  onSelectCoord: (c: number) => void
}) {
  const { model, frames, round, coord, focus, layout, onToggle, onSelectCoord } = props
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
      {/* a focus button per agent over its qᵢ */}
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
            <div style={{ position: 'relative' }}>
              {/* number key a+1 focuses this agent */}
              <KeyHint
                style={{ position: 'absolute', bottom: '100%', left: 0, right: 0, fontSize: 8 }}
              >
                {a + 1}
              </KeyHint>
              <button
                onClick={() => onToggle(a)}
                style={{
                  color: ink,
                  background: agentColor(a, numAgents),
                  border: `1px solid ${ink}`,
                  borderRadius: '3px',
                  padding: '2px 8px',
                  cursor: 'pointer',
                  ...(focus === a ? selectedControl('center') : null),
                }}
              >
                agent {a + 1}
              </button>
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
      {/* ω over the left label column; f(ω) over its gutter — a scalar centres
          one f(ω), a vector gives each fⱼ an accent button selecting the
          coordinate shown in depth */}
      {absGlyph(omegaX, <>&omega;</>)}
      {layout.arity === 1
        ? absGlyph(layout.fX, <span style={{ color: event }}>f(&omega;)</span>)
        : Array.from({ length: layout.arity }, (_, c) => (
            <Fragment key={c}>
              {absGlyph(
                layout.fColCenter(c),
                <button
                  type="button"
                  onClick={() => onSelectCoord(c)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    padding: '1px 3px',
                    lineHeight: 1,
                    cursor: 'pointer',
                    fontFamily: 'inherit',
                    fontSize: 'inherit',
                    fontWeight: c === coord ? 'bold' : 'normal',
                    border: `1px solid ${accent}`,
                    borderRadius: 4,
                    background: c === coord ? accent : 'transparent',
                    color: c === coord ? surface : accent,
                    opacity: c === coord ? 1 : 0.7,
                  }}
                >
                  f{sub(c + 1)}
                </button>,
              )}
            </Fragment>
          ))}
    </div>
    </>
  )
}
