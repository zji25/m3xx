import type { ModelInput } from '../../model/model'
import type { FocusRegress } from '../../model/regress'
import type { CoordDecl, TargetProfile } from '../../model/target'
import type { Segment } from '../../model/shift'
import type { FrameInfo, Round } from '../../model/trace'
import { panelInset } from '../../theme/styles'
import { FrameView, minPaneHeight } from '../../ui/FrameView'
import { AgentHeader } from './AgentHeader'
import { Conversation } from './Conversation'
import { speakerColumnsWidth } from './columns'

// the graph's share of the window. it ignores the round and the example, so the
// growing conversation below never moves a world
const paneHeight = `max(${minPaneHeight}px, 40vh)`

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
}) {
  const { segments, segmentIndex, model, frames, targetProfile, coords } = props
  const { round, currentIndex, focus, regress, coord } = props

  return (
    <>
      <div style={{ height: paneHeight, display: 'flex', flexDirection: 'column' }}>
        <FrameView
          model={model}
          frames={frames}
          round={round}
          targetProfile={targetProfile}
          coord={coord}
          focus={focus}
          regress={regress}
        />
      </div>

      <div
        style={{
          marginTop: '22px',
          minWidth: speakerColumnsWidth(model.partitions.length) + 2 * panelInset,
        }}
      >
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
    </>
  )
}
