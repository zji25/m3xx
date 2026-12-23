import { useState } from 'react'

import { ink, inkDim, inkMuted, line, surface } from '../../theme/colors'
import { heldAxioms } from '../../model/frame'
import { type ModelInput } from '../../model/model'
import type { TargetProfile } from '../../model/target'
import { sub, type FrameInfo, type Round } from '../../model/trace'
import { FONT } from '../../theme/styles'
import { valueInk } from '../../theme/tint'
import { AgentTag } from '../../ui/AgentTag'
import { SteadyLabel } from '../../ui/SteadyLabel'
import { ownedBy, povOf } from '../../lens/pov'
import { Reserve } from '../../lens/Reserve'
import { speakerColumns } from './columns'

// the agent's frame class; hovering lists the axioms it holds
function FrameTag({ frame }: { frame: FrameInfo }) {
  const [open, setOpen] = useState(false)
  const held = heldAxioms(frame)
  return (
    <div
      style={{ position: 'relative', fontSize: `${FONT.tiny}px`, color: inkMuted, lineHeight: 1.1, marginTop: 1 }}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <span style={{ cursor: 'help' }}>{frame.class}</span>
      {open && held.length > 0 && (
        <div
          style={{
            position: 'absolute',
            left: '50%',
            top: '100%',
            transform: 'translateX(-50%)',
            marginTop: 2,
            zIndex: 10,
            whiteSpace: 'nowrap',
            textAlign: 'left',
            background: surface,
            border: `1px solid ${line}`,
            borderRadius: 3,
            padding: '3px 6px',
            color: ink,
            pointerEvents: 'none',
          }}
        >
          {held.map((axiom) => (
            <div key={axiom}>{axiom}</div>
          ))}
        </div>
      )}
    </div>
  )
}

// the heads over the conversation: each agent's name and frame class over its
// posterior qᵢ. focusing an agent hides the other agents' posteriors qⱼ —
// unannounced, so out of its reach — while each keeps its slot so nothing
// reflows
export function AgentHeader(props: {
  model: ModelInput
  frames: FrameInfo[]
  round: Round
  targetProfile: TargetProfile
  coord: number
  focus: number | null
}) {
  const { model, frames, round, targetProfile, coord, focus } = props
  const inkOf = valueInk(targetProfile.coords[coord])
  const numAgents = model.partitions.length
  const agents = model.partitions.map((_, a) => a)
  const pov = povOf(focus)

  return (
    <div style={speakerColumns(numAgents)}>
      {agents.map((a) => {
        const q = round.posteriors[a][coord]
        return (
          <div key={a} style={{ textAlign: 'center' }}>
            <div
              style={{
                fontSize: `${FONT.label}px`,
                fontWeight: focus === a ? 'bold' : 'normal',
                color: focus === null || focus === a ? ink : inkDim,
              }}
            >
              <AgentTag agent={a} numAgents={numAgents}>
                <SteadyLabel>agent {a + 1}</SteadyLabel>
              </AgentTag>
            </div>
            <FrameTag frame={frames[a]} />
            <Reserve pov={pov} seenBy={ownedBy(a)}>
              <div style={{ fontSize: `${FONT.label}px` }}>
                {/* one focused agent needs no index to tell its q apart */}
                q{focus === null && sub(a + 1)} ={' '}
                {q === undefined ? '—' : <span style={{ color: inkOf(q) }}>{q}</span>}
              </div>
            </Reserve>
          </div>
        )
      })}
    </div>
  )
}
