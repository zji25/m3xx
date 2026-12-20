import type { ModelInput } from '../../model/model'
import type { CoordDecl, TargetProfile } from '../../model/target'
import type { Segment } from '../../model/shift'
import type { FrameInfo, Round } from '../../model/trace'
import { framesToEdges } from '../../model/frame'
import { FrameView } from './FrameView'
import { WorldView } from './world-view/WorldView'
import { leftW } from './world-view/layout'
import { Conversation } from './Conversation'

// the scene, top to bottom: the Kripke frame, the stage, then the conversation
// log
export function Scene(props: {
  frameWidth: number
  segments: Segment[]
  segmentIndex: number
  model: ModelInput
  frames: FrameInfo[]
  targetProfile: TargetProfile
  coords: CoordDecl[]
  round: Round
  currentIndex: number
  focus: number | null
  depth: number
  coord: number
  onToggleFocus: (a: number) => void
  onSetDepth: (d: number) => void
  onSelectCoord: (c: number) => void
  onResetShiftsFrom: (seg: number) => void
  onRevertAll: () => void
}) {
  const { frameWidth, segments, segmentIndex, model, frames, targetProfile, coords } = props
  const { round, currentIndex, focus, depth, coord } = props
  const { onToggleFocus, onSetDepth, onSelectCoord, onResetShiftsFrom, onRevertAll } = props

  return (
    <div style={{ width: frameWidth }}>
      <FrameView
        model={model}
        frames={frames}
        edges={framesToEdges(frames, model.worlds)}
        round={round}
        targetProfile={targetProfile}
        coord={coord}
        focus={focus}
        depth={depth}
        width={frameWidth}
      />

      <WorldView
        model={model}
        frames={frames}
        round={round}
        targetProfile={targetProfile}
        coord={coord}
        focus={focus}
        depth={depth}
        onToggleFocus={onToggleFocus}
        onSetDepth={onSetDepth}
        onSelectCoord={onSelectCoord}
      />

      <div style={{ marginTop: '16px' }}>
        <Conversation
          segments={segments}
          segmentIndex={segmentIndex}
          currentIndex={currentIndex}
          coords={coords}
          // the prior/ω gutter width, so each announcement sits under its
          // column in the stage above
          columnInset={leftW - 5}
          focus={focus}
          onResetShiftsFrom={onResetShiftsFrom}
          onRevertAll={onRevertAll}
        />
      </div>
    </div>
  )
}
