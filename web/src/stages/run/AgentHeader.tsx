import { useState } from 'react'

import { ink, inkDim, inkMuted, line, surface } from '../../theme/colors'
import { heldAxioms } from '../../model/frame'
import type { FrameInfo } from '../../model/trace'
import { FONT } from '../../theme/styles'
import { AgentTag } from '../../ui/AgentTag'
import { SteadyLabel } from '../../ui/SteadyLabel'
import { logColumns } from './columns'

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

// the heads over the conversation: each agent's name and frame class, then the
// public set Sₜ
export function AgentHeader({ frames, focus }: { frames: FrameInfo[]; focus: number | null }) {
  const numAgents = frames.length

  return (
    <div style={logColumns(numAgents)}>
      {frames.map((frame, a) => (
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
          <FrameTag frame={frame} />
        </div>
      ))}
      <div style={{ textAlign: 'center', fontSize: `${FONT.label}px`, color: ink }}>Sₜ</div>
    </div>
  )
}
