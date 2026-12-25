import type { ReactNode } from 'react'

import { agentColor, softHue } from '../theme/colors'
import { agentTagPad } from '../theme/styles'

// a name or a value on its agent's soft hue
export function AgentTag(props: { agent: number; numAgents: number; children: ReactNode }) {
  return (
    <span
      style={{
        display: 'inline-block',
        padding: `0 ${agentTagPad}px`,
        borderRadius: '3px',
        background: softHue(agentColor(props.agent, props.numAgents)),
      }}
    >
      {props.children}
    </span>
  )
}
