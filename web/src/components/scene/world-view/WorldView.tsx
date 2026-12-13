import { type ModelInput } from '../../../model'
import { type Round } from '../../../trace'
import { useNumberKeys } from '../../../useKeys'
import { buildLayout } from './layout'
import { focusRegress } from './regress'
import { GodView, type DropRail, type GodViewShiftEdit } from './GodView'
import { AgentHeader } from './AgentHeader'
import { AgentView } from './AgentView'
import { DepthControl } from './DepthControl'

// the stage stacks the god's view (GodView) over the agent's view (AgentView),
// focusing an agent (AgentHeader, between the views) turns on the perspective 
// lens, which reads the cells by common knowledge Mₜ
export function WorldView(props: {
  model: ModelInput
  round: Round
  // the focused agent and the lens depth live above, so a reload or shared
  // link restores the same view
  focus: number | null
  depth: number
  shiftEdit?: GodViewShiftEdit
  dropRail?: DropRail
  onToggleFocus: (a: number) => void
  onSetDepth: (d: number) => void
}) {
  const { model, round, focus, depth, shiftEdit = null, dropRail = null } = props
  const { onToggleFocus, onSetDepth } = props
  const numAgents = model.partitions.length

  // number keys 1..n focus an agent, toggling off when it is already focused
  useNumberKeys(numAgents, onToggleFocus)

  const layout = buildLayout(model, round)
  const regress = focus === null ? null : focusRegress(model, round, focus, depth)

  return (
    <div style={{ width: layout.totalW }}>
      <GodView model={model} layout={layout} shiftEdit={shiftEdit} dropRail={dropRail} />
      <AgentHeader
        model={model}
        round={round}
        focus={focus}
        onToggle={onToggleFocus}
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
        setDepth={onSetDepth}
        numAgents={numAgents}
        round={round}
        regress={regress}
      />
    </div>
  )
}
