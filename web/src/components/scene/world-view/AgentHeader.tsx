import { Fragment } from 'react'

import { accent, agentColor, event, ink, inkMuted, surface } from '../../../lib/colors'
import { type ModelInput } from '../../../model/model'
import { sub, type Round } from '../../../model/trace'
import { FONT, selectedControl } from '../../../styles'
import { KeyHint } from '../../KeyHint'
import { absGlyph, colW, gap, leftW, omegaX, rowGap, type Layout } from './layout'

// the agent's-view header: the qᵢ,ₜ definition, then the ω glyph over the left
// region and a focus button per agent sitting over its posterior qᵢ
export function AgentHeader(props: {
  model: ModelInput
  round: Round
  coord: number
  focus: number | null
  layout: Layout
  onToggle: (a: number) => void
  onSelectCoord: (c: number) => void
}) {
  const { model, round, coord, focus, layout, onToggle, onSelectCoord } = props
  const numAgents = model.partitions.length
  const agents = model.partitions.map((_, a) => a)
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
            <div style={{ fontSize: '15px' }}>
              q{sub(a + 1)} = {round.posteriors[a][coord]}
            </div>
          </div>
        ))}
      </div>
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
