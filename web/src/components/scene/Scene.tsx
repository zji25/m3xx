import type { ModelInput } from '../../model/model'
import type { CoordDecl, TargetProfile } from '../../model/target'
import type { Segment } from '../../model/shift'
import type { Round } from '../../model/trace'
import { partitionToFrame } from '../../model/frame'
import { godOnly, povOf } from '../../pov'
import { Reserve } from '../Reserve'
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
  const { frameWidth, segments, segmentIndex, model, targetProfile, coords, round, currentIndex } =
    props
  const { focus, depth, coord } = props
  const { onToggleFocus, onSetDepth, onSelectCoord, onResetShiftsFrom, onRevertAll } = props

  const pov = povOf(focus)

  return (
    <div style={{ width: frameWidth }}>
      <Reserve pov={pov} seenBy={godOnly}>
        <FrameView
          model={model}
          edges={partitionToFrame(model)}
          round={round}
          targetProfile={targetProfile}
          coord={coord}
          width={frameWidth}
        />
      </Reserve>

      <WorldView
        model={model}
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
