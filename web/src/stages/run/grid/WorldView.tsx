import { framesToEdges } from '../../../model/frame'
import { type ModelInput } from '../../../model/model'
import { type FocusRegress } from '../../../model/regress'
import { type TargetProfile } from '../../../model/target'
import { type FrameInfo, type Round } from '../../../model/trace'
import type { View } from '../../../runState'
import { FrameView, minPaneHeight } from '../../../ui/FrameView'
import { buildLayout } from './layout'
import { AgentHeader } from './AgentHeader'
import { GridHeads } from './GridHeads'
import { WorldGrid } from './WorldGrid'

// the world view: the agents' posteriors over the round's worlds, drawn as the
// grid or as the graph. with no agent focused either is the omniscient view;
// under the lens both read the worlds through the focused agent's knowledge
// regress
export function WorldView(props: {
  model: ModelInput
  frames: FrameInfo[]
  round: Round
  targetProfile: TargetProfile
  coord: number
  focus: number | null
  regress: FocusRegress | null
  onSelectCoord: (c: number) => void
  view: View
  onSelectView: (view: View) => void
}) {
  const { model, frames, round, targetProfile, coord, focus, regress, onSelectCoord } = props
  const { view, onSelectView } = props

  const layout = buildLayout(model, frames, round, targetProfile, coord)

  return (
    <div style={{ width: layout.totalW }}>
      <AgentHeader
        model={model}
        frames={frames}
        round={round}
        coord={coord}
        focus={focus}
        view={view}
        onSelectView={onSelectView}
      />
      {/* one box for both, so switching moves nothing around it */}
      <div
        style={{
          width: layout.svgW,
          height: Math.max(minPaneHeight, layout.svgHeight),
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        {view === 'grid' ? (
          <>
            <GridHeads layout={layout} coord={coord} onSelectCoord={onSelectCoord} />
            <WorldGrid
              model={model}
              frames={frames}
              round={round}
              targetProfile={targetProfile}
              focus={focus}
              layout={layout}
              regress={regress}
            />
          </>
        ) : (
          <FrameView
            model={model}
            edges={framesToEdges(frames, model.worlds)}
            round={round}
            targetProfile={targetProfile}
            coord={coord}
            focus={focus}
            regress={regress}
          />
        )}
      </div>
    </div>
  )
}
