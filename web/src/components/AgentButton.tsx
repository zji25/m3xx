import { agentColor } from '../lib/colors'
import { povControl } from '../styles'
import { KeyHint } from './KeyHint'
import { SteadyLabel } from './SteadyLabel'

// focuses an agent, or returns to god's view when it is already focused.
// `hinted` names its number key above it
export function AgentButton(props: {
  agent: number
  numAgents: number
  focused: boolean
  hinted?: boolean
  onToggle: (a: number) => void
}) {
  const { agent, numAgents, focused, hinted, onToggle } = props
  return (
    <div style={{ position: 'relative' }}>
      {hinted && (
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
      )}
      <button
        type="button"
        aria-pressed={focused}
        onClick={() => onToggle(agent)}
        style={povControl(focused, agentColor(agent, numAgents))}
      >
        <SteadyLabel>agent {agent + 1}</SteadyLabel>
      </button>
    </div>
  )
}
