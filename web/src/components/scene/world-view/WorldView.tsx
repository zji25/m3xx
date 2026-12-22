import { type ModelInput } from '../../../model/model'
import { type TargetProfile } from '../../../model/target'
import { type FrameInfo, type Round } from '../../../model/trace'
import { buildLayout } from './layout'
import { type FocusRegress } from './regress'
import { AgentHeader } from './AgentHeader'
import { WorldStage } from './WorldStage'

// the world view: the header (AgentHeader) over the stage (WorldStage). with no
// agent focused the stage is the omniscient view; under the lens it reads the
// cells by common knowledge Mₜ and rides the focused agent's knowledge regress
// in the gutter. a vector target names each coordinate fⱼ over its gutter in
// the header; clicking one picks the coordinate the stage shows in depth
export function WorldView(props: {
  model: ModelInput
  frames: FrameInfo[]
  round: Round
  targetProfile: TargetProfile
  coord: number
  focus: number | null
  regress: FocusRegress | null
  onToggleFocus: (a: number) => void
  onSelectCoord: (c: number) => void
}) {
  const { model, frames, round, targetProfile, coord, focus, regress } = props
  const { onToggleFocus, onSelectCoord } = props

  const layout = buildLayout(model, frames, round, targetProfile, coord)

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
    </div>
  )
}
