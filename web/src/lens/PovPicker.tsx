import { agentColumns } from '../theme/styles'
import { AgentButton } from './AgentButton'

// whose eyes the open stage is seen through: one agent's, or god's while none
// is focused. it rests on the head's lower edge, so in setup each button heads
// its agent's column of the axiom matrix
export function PovPicker(props: {
  numAgents: number
  focus: number | null
  onToggleFocus: (a: number) => void
}) {
  const { numAgents, focus, onToggleFocus } = props

  return (
    <div
      role="group"
      aria-label="point of view"
      style={{
        height: '100%',
        boxSizing: 'border-box',
        paddingBottom: '8px',
        display: 'grid',
        ...agentColumns(numAgents),
        alignItems: 'end',
        justifyItems: 'center',
        whiteSpace: 'nowrap',
      }}
    >
      {Array.from({ length: numAgents }, (_, a) => (
        <AgentButton
          key={a}
          agent={a}
          numAgents={numAgents}
          focused={focus === a}
          onToggle={onToggleFocus}
        />
      ))}
    </div>
  )
}
