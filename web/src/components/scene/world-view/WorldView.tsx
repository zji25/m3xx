import { type ModelInput } from '../../../model/model'
import { type TargetProfile } from '../../../model/target'
import { type FrameInfo, type Round } from '../../../model/trace'
import { useNumberKeys } from '../../../lib/useKeys'
import { buildLayout } from './layout'
import { focusRegress } from './regress'
import { AgentHeader } from './AgentHeader'
import { WorldStage } from './WorldStage'
import { DepthControl } from './DepthControl'

// the world view: the header (AgentHeader) over the stage (WorldStage), the
// depth control below. with no agent focused the stage is the omniscient view;
// focusing an agent (its header button) turns on the perspective lens, which
// reads the cells by common knowledge Mₜ and rides its knowledge regress in the
// gutter. a vector target names each coordinate fⱼ over its gutter in the
// header; clicking one picks the coordinate the stage shows in depth
export function WorldView(props: {
  model: ModelInput
  frames: FrameInfo[]
  round: Round
  targetProfile: TargetProfile
  coord: number
  // the focused agent and the lens depth live above, so a reload or shared
  // link restores the same view
  focus: number | null
  depth: number
  onToggleFocus: (a: number) => void
  onSetDepth: (d: number) => void
  onSelectCoord: (c: number) => void
}) {
  const { model, frames, round, targetProfile, coord, focus, depth } = props
  const { onToggleFocus, onSetDepth, onSelectCoord } = props
  const numAgents = model.partitions.length

  // number keys 1..n focus an agent, toggling off when it is already focused
  useNumberKeys(numAgents, onToggleFocus)

  const layout = buildLayout(model, frames, round, targetProfile, coord)
  const regress = focus === null ? null : focusRegress(model, frames, round, focus, depth)

  return (
    <div style={{ width: layout.totalW }}>
      <AgentHeader
        model={model}
        frames={frames}
        round={round}
        coord={coord}
        focus={focus}
        layout={layout}
        onToggle={onToggleFocus}
        onSelectCoord={onSelectCoord}
      />
      <WorldStage
        model={model}
        frames={frames}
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
