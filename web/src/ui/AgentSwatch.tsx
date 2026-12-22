import { agentColor } from '../theme/colors'

// a short stroke in an agent's hue, keying its name to its links and cells
export function AgentSwatch(props: { agent: number; numAgents: number }) {
  return (
    <span
      aria-hidden
      style={{
        display: 'inline-block',
        width: '10px',
        height: '2px',
        marginRight: '5px',
        verticalAlign: 'middle',
        background: agentColor(props.agent, props.numAgents),
      }}
    />
  )
}
