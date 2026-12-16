import { agentColor, event, ink, inkMuted } from '../../../colors'
import { type ModelInput, type TargetProfile } from '../../../model'
import { type Round } from '../../../trace'
import { FONT, selectedControl } from '../../../styles'
import { KeyHint } from '../../KeyHint'
import { absGlyph, colW, gap, leftW, omegaX, rowGap, sub, type Layout } from './layout'

// the agent's-view header: the qᵢ,ₜ definition, then the ω glyph over the left
// region and a focus button per agent sitting over its posterior qᵢ
export function AgentHeader(props: {
  model: ModelInput
  round: Round
  targetProfile: TargetProfile
  focus: number | null
  layout: Layout
  onToggle: (a: number) => void
}) {
  const { model, round, targetProfile, focus, layout, onToggle } = props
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
        <span style={{ textAlign: 'left' }}>E[{f} | Pᵢ(ω) ∩ Sₜ]</span>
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
              q{sub(a + 1)} = {round.posteriors[a]}
            </div>
          </div>
        ))}
      </div>
      {/* ω over the left region's label column, f(ω) over its gutter past the
          columns */}
      {absGlyph(omegaX, <>&omega;</>)}
      {targetProfile.display.kind !== 'indicator' &&
        absGlyph(layout.fX, <span style={{ color: event }}>f(&omega;)</span>)}
    </div>
    </>
  )
}
