import { useState } from 'react'

import { type ModelInput } from '../../../model'
import { type Round } from '../../../trace'
import { useNumberKeys } from '../../../useKeys'
import { buildLayout } from './layout'
import { focusRegress } from './regress'
import { GodView } from './GodView'
import { AgentHeader } from './AgentHeader'
import { AgentView } from './AgentView'
import { DepthControl } from './DepthControl'
import { BeliefFooter } from './BeliefFooter'

// the stage stacks the god's view (GodView) over the agent's view (AgentView),
// focusing an agent (AgentHeader, between the views) turns on the perspective 
// lens, which reads the cells by common knowledge Mₜ
export function WorldView(props: { model: ModelInput; round: Round }) {
  const { model, round } = props
  const numAgents = model.partitions.length

  // the agent whose perspective is active, or null for the god's view
  const [focus, setFocus] = useState<number | null>(null)
  // number keys 1..n focus an agent, toggling off when it is already focused
  const toggleFocus = (a: number) => setFocus((f) => (f === a ? null : a))
  useNumberKeys(numAgents, toggleFocus)
  // lens depth k, Infinity for ∞. 2 by default: Ki and one step out
  const [depth, setDepth] = useState(2)

  const layout = buildLayout(model, round)
  const regress = focus === null ? null : focusRegress(model, round, focus, depth)

  return (
    <div style={{ width: layout.totalW }}>
      <GodView model={model} layout={layout} />
      <AgentHeader
        model={model}
        round={round}
        focus={focus}
        onToggle={toggleFocus}
      />
      <AgentView
        model={model}
        round={round}
        focus={focus}
        layout={layout}
        regress={regress}
      />
      <DepthControl
        focus={focus}
        depth={depth}
        setDepth={setDepth}
        numAgents={numAgents}
        round={round}
        regress={regress}
      />
      <BeliefFooter model={model} round={round} />
    </div>
  )
}
