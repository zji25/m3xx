import type { ModelInput } from '../../model/model'
import type { FocusRegress } from '../../model/regress'
import type { CoordDecl, TargetProfile } from '../../model/target'
import type { Segment } from '../../model/shift'
import type { FrameInfo, Round } from '../../model/trace'
import type { View } from '../../runState'
import { WorldView } from './grid/WorldView'
import { leftW, gridWidth } from './grid/layout'
import { Conversation } from './Conversation'

// one round of the run over the conversation that led to it
export function RunScene(props: {
  segments: Segment[]
  segmentIndex: number
  model: ModelInput
  frames: FrameInfo[]
  targetProfile: TargetProfile
  coords: CoordDecl[]
  round: Round
  currentIndex: number
  focus: number | null
  regress: FocusRegress | null
  coord: number
  onSelectCoord: (c: number) => void
  view: View
  onSelectView: (view: View) => void
}) {
  const { segments, segmentIndex, model, frames, targetProfile, coords } = props
  const { round, currentIndex, focus, regress, coord, onSelectCoord, view, onSelectView } = props

  return (
    <div style={{ width: gridWidth(model.partitions.length) + leftW }}>
      <WorldView
        model={model}
        frames={frames}
        round={round}
        targetProfile={targetProfile}
        coord={coord}
        focus={focus}
        regress={regress}
        onSelectCoord={onSelectCoord}
        view={view}
        onSelectView={onSelectView}
      />

      <div style={{ marginTop: '22px' }}>
        <Conversation
          segments={segments}
          segmentIndex={segmentIndex}
          currentIndex={currentIndex}
          coords={coords}
          columnInset={leftW - 5}
          focus={focus}
        />
      </div>
    </div>
  )
}
