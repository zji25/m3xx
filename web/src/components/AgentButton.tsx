import { agentColor, ink } from '../lib/colors'
import { selectedControl } from '../styles'
import { KeyHint } from './KeyHint'

// focuses an agent, or returns to god's view when it is already focused. its
// number key is hinted above
export function AgentButton(props: {
  agent: number
  numAgents: number
  focused: boolean
  onToggle: (a: number) => void
}) {
  const { agent, numAgents, focused, onToggle } = props
  return (
    <div style={{ position: 'relative' }}>
      <KeyHint
        style={{
          position: 'absolute',
          bottom: '100%',
          left: 0,
          right: 0,
          fontSize: 8,
          textAlign: 'center',
        }}
      >
        {agent + 1}
      </KeyHint>
      <button
        type="button"
        onClick={() => onToggle(agent)}
        style={{
          color: ink,
          background: agentColor(agent, numAgents),
          border: `1px solid ${ink}`,
          borderRadius: '3px',
          padding: '2px 8px',
          cursor: 'pointer',
          ...(focused ? selectedControl('center') : null),
        }}
      >
        agent {agent + 1}
      </button>
    </div>
  )
}
