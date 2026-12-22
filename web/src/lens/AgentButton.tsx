import { agentColor } from '../theme/colors'
import { useKeyDown } from '../lib/useKeys'
import { povControl } from '../theme/styles'
import { KeyHint } from '../ui/KeyHint'
import { SteadyLabel } from '../ui/SteadyLabel'

// focuses an agent, by click or by the number key named above it, or returns to
// god's view when it is already focused
export function AgentButton(props: {
  agent: number
  numAgents: number
  focused: boolean
  onToggle: (a: number) => void
}) {
  const { agent, numAgents, focused, onToggle } = props
  const numberKey = String(agent + 1)

  useKeyDown((e) => {
    if (e.key !== numberKey) return false
    onToggle(agent)
    return true
  })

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
        {numberKey}
      </KeyHint>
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
