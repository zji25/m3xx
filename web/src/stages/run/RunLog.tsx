import type { CoordDecl } from '../../model/target'
import type { Segment } from '../../model/shift'
import { surfaceRaised } from '../../theme/colors'
import { panelInset, topSpace } from '../../theme/styles'
import { AgentHeader } from './AgentHeader'
import { Conversation } from './Conversation'
import { LogFormulas } from './LogFormulas'
import { logColumnsWidth, logHeadHeight } from './columns'

// the conversation up to one round, under the heads of its columns
export function RunLog(props: {
  segments: Segment[]
  segmentIndex: number
  currentIndex: number
  coords: CoordDecl[]
  coord: number
  focus: number | null
}) {
  const { segments, segmentIndex, currentIndex, coords, coord, focus } = props
  const { frames } = segments[segmentIndex]

  return (
    <div style={{ minWidth: logColumnsWidth(frames.length) + 2 * panelInset }}>
      {/* the heads stay in place as the conversation scrolls, along with the
          space above them, so no row shows over them */}
      <div
        style={{
          position: 'sticky',
          top: -topSpace,
          zIndex: 2,
          boxSizing: 'border-box',
          height: topSpace + logHeadHeight,
          marginTop: -topSpace,
          padding: `${topSpace}px ${panelInset}px 0`,
          background: surfaceRaised,
        }}
      >
        <AgentHeader frames={frames} focus={focus} />
      </div>
      <Conversation
        segments={segments}
        segmentIndex={segmentIndex}
        currentIndex={currentIndex}
        coords={coords}
        coord={coord}
        focus={focus}
      />
      <LogFormulas numAgents={frames.length} />
    </div>
  )
}
