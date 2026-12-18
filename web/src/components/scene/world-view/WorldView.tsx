import { type ModelInput, type TargetProfile } from '../../../model/model'
import { type Round } from '../../../model/trace'
import { useNumberKeys } from '../../../lib/useKeys'
import { buildLayout } from './layout'
import { focusRegress } from './regress'
import { GodView, type DropRail, type GodViewShiftEdit } from './GodView'
import { AgentHeader } from './AgentHeader'
import { AgentView } from './AgentView'
import { DepthControl } from './DepthControl'

// the stage stacks the god's view (GodView) over the agent's view (AgentView),
// focusing an agent (AgentHeader, between the views) turns on the perspective 
// lens, which reads the cells by common knowledge Mₜ. a vector target names
// each coordinate fⱼ over its gutter in the header; clicking one picks the
// coordinate the stage shows in depth
export function WorldView(props: {
  model: ModelInput
  round: Round
  targetProfile: TargetProfile
  coord: number
  // the focused agent and the lens depth live above, so a reload or shared
  // link restores the same view
  focus: number | null
  depth: number
  shiftEdit?: GodViewShiftEdit
  dropRail?: DropRail
  onToggleFocus: (a: number) => void
  onSetDepth: (d: number) => void
  onSelectCoord: (c: number) => void
}) {
  const { model, round, targetProfile, coord, focus, depth } = props
  const { shiftEdit = null, dropRail = null } = props
  const { onToggleFocus, onSetDepth, onSelectCoord } = props
  const numAgents = model.partitions.length

  // number keys 1..n focus an agent, toggling off when it is already focused
  useNumberKeys(numAgents, onToggleFocus)

  const layout = buildLayout(model, round, targetProfile, coord)
  const regress = focus === null ? null : focusRegress(model, round, focus, depth)

  return (
    <div style={{ width: layout.totalW }}>
      <GodView model={model} layout={layout} shiftEdit={shiftEdit} dropRail={dropRail} />
      <AgentHeader
        model={model}
        round={round}
        coord={coord}
        focus={focus}
        layout={layout}
        onToggle={onToggleFocus}
        onSelectCoord={onSelectCoord}
      />
      <AgentView
        model={model}
        round={round}
        targetProfile={targetProfile}
        focus={focus}
        layout={layout}
        regress={regress}
      />
      <DepthControl
        focus={focus}
        setDepth={onSetDepth}
        numAgents={numAgents}
        round={round}
        regress={regress}
      />
    </div>
  )
}
