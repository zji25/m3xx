import type { ModelInput, TargetProfile } from '../../model/model'
import type { Segment } from '../../model/shift'
import type { Round } from '../../model/trace'
import { WorldView } from './world-view/WorldView'
import type { GodViewShiftEdit } from './world-view/GodView'
import { leftW } from './world-view/layout'
import { Conversation } from './Conversation'

// the scene, top to bottom: the stage, then the conversation log
export function Scene(props: {
  frameWidth: number
  segments: Segment[]
  segmentIndex: number
  model: ModelInput
  targetProfile: TargetProfile
  // read a [0, 1]-valued f as a degree of safety
  safety?: boolean
  round: Round
  currentIndex: number
  focus: number | null
  depth: number
  coord: number
  shiftEdit: GodViewShiftEdit
  onToggleFocus: (a: number) => void
  onSetDepth: (d: number) => void
  onSelectCoord: (c: number) => void
  onResetShiftsFrom: (seg: number) => void
  onRevertAll: () => void
}) {
  const { frameWidth, segments, segmentIndex, model, targetProfile, safety, round, currentIndex } =
    props
  const { focus, depth, coord, shiftEdit } = props
  const { onToggleFocus, onSetDepth, onSelectCoord, onResetShiftsFrom, onRevertAll } = props

  return (
    <div style={{ width: frameWidth }}>
      <WorldView
        model={model}
        round={round}
        targetProfile={targetProfile}
        coord={coord}
        focus={focus}
        depth={depth}
        shiftEdit={shiftEdit}
        onToggleFocus={onToggleFocus}
        onSetDepth={onSetDepth}
        onSelectCoord={onSelectCoord}
      />

      <div style={{ marginTop: '16px' }}>
        <Conversation
          segments={segments}
          segmentIndex={segmentIndex}
          currentIndex={currentIndex}
          safety={safety}
          // the prior/ω gutter width, so each announcement sits under its
          // column in the stage above
          columnInset={leftW - 5}
          onResetShiftsFrom={onResetShiftsFrom}
          onRevertAll={onRevertAll}
        />
      </div>
    </div>
  )
}
