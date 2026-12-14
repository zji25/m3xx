import { agentColor, event, ink, inkMuted } from '../../../colors'
import { type ModelInput } from '../../../model'
import { type Round } from '../../../trace'
import { FONT, selectedControl } from '../../../styles'
import { KeyHint } from '../../KeyHint'
import { colStyle, labelW, leftGlyph, priorW, rowGap, sub } from './layout'

// the agent's-view header: the qᵢ,ₜ definition, then the ω glyph over the left
// region and a focus button per agent sitting over its posterior qᵢ
export function AgentHeader(props: {
  model: ModelInput
  round: Round
  focus: number | null
  onToggle: (a: number) => void
}) {
  const { model, round, focus, onToggle } = props
  const numAgents = model.partitions.length
  const agents = model.partitions.map((_, a) => a)
  const A = <span style={{ color: event }}>A</span>

  return (
    <>
    <div style={{ marginTop: 6, display: 'flex', justifyContent: 'flex-start' }}>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'auto auto auto',
          columnGap: 4,
          fontSize: `${FONT.tiny}px`,
          color: inkMuted,
          whiteSpace: 'nowrap',
        }}
      >
        <span style={{ textAlign: 'right' }}>qᵢ,ₜ(ω)</span>
        <span>=</span>
        <span style={{ textAlign: 'left' }}>P({A} | Pᵢ(ω) ∩ Sₜ)</span>
        <span />
        <span>=</span>
        <span style={{ textAlign: 'left' }}>p({A} ∩ Pᵢ(ω) ∩ Sₜ) / p(Pᵢ(ω) ∩ Sₜ)</span>
      </div>
    </div>
    <div style={{ display: 'flex', alignItems: 'flex-end', marginTop: rowGap / 2 }}>
      {/* the ω glyph */}
      <div style={{ width: priorW }} />
      {leftGlyph(labelW, <>&omega;</>)}
      {/* a focus button per agent over its qᵢ */}
      {agents.map((a) => (
        <div key={a} style={{ ...colStyle(a), textAlign: 'center' }}>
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
    </>
  )
}
