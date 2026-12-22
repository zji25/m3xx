import type { ModelInput } from '../../model/model'
import type { CoordDecl, TargetProfile } from '../../model/target'
import type { Segment } from '../../model/shift'
import type { FrameInfo, Round } from '../../model/trace'
import { panelInset } from '../../theme/styles'
import { AgentHeader } from './AgentHeader'
import { Conversation } from './Conversation'
import { speakerColumnsWidth } from './columns'

// where the agents stand at one round, over the conversation that led to it
export function RunLog(props: {
  segments: Segment[]
  segmentIndex: number
  model: ModelInput
  frames: FrameInfo[]
  targetProfile: TargetProfile
  coords: CoordDecl[]
  round: Round
  currentIndex: number
  focus: number | null
  coord: number
}) {
  const { segments, segmentIndex, model, frames, targetProfile, coords } = props
  const { round, currentIndex, focus, coord } = props

  return (
    <div style={{ minWidth: speakerColumnsWidth(model.partitions.length) + 2 * panelInset }}>
      <div style={{ padding: `0 ${panelInset}px 8px` }}>
        <AgentHeader
          model={model}
          frames={frames}
          round={round}
          targetProfile={targetProfile}
          coord={coord}
          focus={focus}
        />
      </div>
      <Conversation
        segments={segments}
        segmentIndex={segmentIndex}
        currentIndex={currentIndex}
        coords={coords}
        focus={focus}
      />
    </div>
  )
}
