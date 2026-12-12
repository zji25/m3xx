import { agentColor, ink } from '../../../colors'
import { type ModelInput } from '../../../model'
import { type Round } from '../../../trace'
import { KeyHint } from '../../KeyHint'
import { colStyle, labelW, leftGlyph, priorW, rowGap, sub } from './layout'

// the agent's-view header: the ω glyph over the left region, then a focus
// button per agent sitting over its posterior qᵢ. the active agent's button is
// bold with a ▸ marker
export function AgentHeader(props: {
  model: ModelInput
  round: Round
  focus: number | null
  onToggle: (a: number) => void
}) {
  const { model, round, focus, onToggle } = props
  const numAgents = model.partitions.length
  const agents = model.partitions.map((_, a) => a)

  return (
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
              style={{ position: 'absolute', bottom: '100%', left: 0, right: 0 }}
            >
              {a + 1}
            </KeyHint>
            <button
              onClick={() => onToggle(a)}
              style={{
                fontWeight: focus === a ? 'bold' : 'normal',
                color: ink,
                background: agentColor(a, numAgents),
                border: `1px solid ${ink}`,
                borderRadius: '3px',
                padding: '2px 8px',
              }}
            >
              {focus === a ? '\u25b8 ' : ''}agent {a + 1}
            </button>
          </div>
          <div style={{ fontSize: '15px' }}>
            q{sub(a + 1)} = {round.posteriors[a]}
          </div>
        </div>
      ))}
    </div>
  )
}
