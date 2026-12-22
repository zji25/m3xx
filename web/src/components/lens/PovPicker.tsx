import { surface } from '../../lib/colors'
import { useNumberKeys } from '../../lib/useKeys'
import { povControl } from '../../styles'
import { AgentButton } from '../AgentButton'
import { SteadyLabel } from '../SteadyLabel'

// whose eyes the open stage is seen through: god's or one agent's
export function PovPicker(props: {
  numAgents: number
  // the focused agent, or null for god's view
  focus: number | null
  onToggleFocus: (a: number) => void
}) {
  const { numAgents, focus, onToggleFocus } = props
  useNumberKeys(numAgents, onToggleFocus)

  return (
    <div
      role="group"
      aria-label="point of view"
      style={{ display: 'flex', gap: '8px', whiteSpace: 'nowrap' }}
    >
      <button
        type="button"
        aria-pressed={focus === null}
        onClick={() => {
          if (focus !== null) onToggleFocus(focus)
        }}
        style={povControl(focus === null, surface)}
      >
        <SteadyLabel>god</SteadyLabel>
      </button>
      {Array.from({ length: numAgents }, (_, a) => (
        <AgentButton
          key={a}
          agent={a}
          numAgents={numAgents}
          focused={focus === a}
          hinted
          onToggle={onToggleFocus}
        />
      ))}
    </div>
  )
}
