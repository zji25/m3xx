import { type ModelInput } from '../../../model/model'
import { type FocusRegress } from '../../../model/regress'
import { type TargetProfile } from '../../../model/target'
import { type FrameInfo, type Round } from '../../../model/trace'
import { buildLayout } from './layout'
import { AgentHeader } from './AgentHeader'
import { WorldGrid } from './WorldGrid'

// the world view: the header (AgentHeader) over the grid (WorldGrid). with no
// agent focused the grid is the omniscient view; under the lens it reads the
// cells by common knowledge Mₜ and rides the focused agent's knowledge regress
// in the gutter. a vector target names each coordinate fⱼ over its gutter in
// the header; clicking one picks the coordinate the grid shows in depth
export function WorldView(props: {
  model: ModelInput
  frames: FrameInfo[]
  round: Round
  targetProfile: TargetProfile
  coord: number
  focus: number | null
  regress: FocusRegress | null
  onSelectCoord: (c: number) => void
}) {
  const { model, frames, round, targetProfile, coord, focus, regress, onSelectCoord } = props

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
        onSelectCoord={onSelectCoord}
      />
      <WorldGrid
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
