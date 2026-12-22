import { Fragment, type ReactNode } from 'react'

import { cellsOfFrame } from '../../model/frame'
import type { ModelInput } from '../../model/model'
import type { TargetProfile } from '../../model/target'
import { sub, type FrameInfo, type Round } from '../../model/trace'
import { struck } from '../../theme/styles'
import { AgentSwatch } from '../../ui/AgentSwatch'
import { TargetTable } from '../../ui/TargetTable'

const separated = (items: ReactNode[], separator: string) =>
  items.map((item, i) => (
    <Fragment key={i}>
      {i > 0 && separator}
      {item}
    </Fragment>
  ))

// the static model written out: the target table, then each agent's
// information. worlds out of Sₜ are struck through
export function ModelSheet(props: {
  model: ModelInput
  frames: FrameInfo[]
  round: Round
  targetProfile: TargetProfile
  coord: number
  focus: number | null
  onSelectCoord: (c: number) => void
}) {
  const { model, frames, round, targetProfile, coord, focus, onSelectCoord } = props
  const inS = new Set(round.public_set)

  const world = (w: string) => <span style={struck(inS.has(w))}>{w}</span>
  const worldSet = (ws: string[]) => <>{'{'}{separated(ws.map(world), ', ')}{'}'}</>

  // Pᵢ as its cells, or Rᵢ as arrows ω→ω′ when it is no partition; ∅ marks a
  // world where the agent considers nothing possible
  const information = (frame: FrameInfo): ReactNode[] =>
    frame.class === 'S5'
      ? cellsOfFrame(frame).map(worldSet)
      : frame.successors.map((targets, i) => (
          <>
            {world(model.worlds[i])}→
            {targets.length === 0 ? '∅' : targets.length === 1 ? world(targets[0]) : worldSet(targets)}
          </>
        ))

  return (
    <TargetTable
      model={model}
      round={round}
      targetProfile={targetProfile}
      coord={coord}
      focus={focus}
      onSelectCoord={onSelectCoord}
    >
      <div
        style={{
          marginTop: '10px',
          display: 'grid',
          gridTemplateColumns: 'auto 1fr',
          columnGap: '10px',
          rowGap: '2px',
        }}
      >
        {frames.map((frame, a) => (
          <Fragment key={a}>
            <span style={{ whiteSpace: 'nowrap' }}>
              <AgentSwatch agent={a} numAgents={frames.length} />
              {frame.class === 'S5' ? 'P' : 'R'}
              {sub(a + 1)}
            </span>
            <span style={{ display: 'flex', flexWrap: 'wrap', columnGap: '8px' }}>
              {information(frame).map((part, i) => (
                <span key={i} style={{ whiteSpace: 'nowrap' }}>{part}</span>
              ))}
            </span>
          </Fragment>
        ))}
      </div>
    </TargetTable>
  )
}
