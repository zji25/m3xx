import { ink, inkMuted } from '../../lib/colors'
import { useNumberKeys } from '../../lib/useKeys'
import { AXIOMS } from '../../model/frame'
import type { FrameInfo } from '../../model/trace'
import { ownedBy, povOf } from '../../pov'
import { FONT, panelBox } from '../../styles'
import { AgentButton } from '../AgentButton'
import { Reserve } from '../Reserve'

// the axiom matrix: which axioms each agent's relation Rᵢ holds and which it
// drops, under the frame class they add up to
export function FramePanel(props: {
  frames: FrameInfo[]
  focus: number | null
  onToggleFocus: (a: number) => void
}) {
  const { frames, focus, onToggleFocus } = props
  useNumberKeys(frames.length, onToggleFocus)
  const pov = povOf(focus)
  // an axiom's name dims when no agent in view holds it
  const inView = focus === null ? frames : [frames[focus]]

  return (
    <div
      style={{
        ...panelBox,
        boxSizing: 'border-box',
        minWidth: 'min-content',
        padding: '18px 10px 10px',
        display: 'grid',
        gridTemplateColumns: `repeat(${frames.length}, auto) minmax(180px, 1fr)`,
        columnGap: '6px',
        rowGap: '10px',
        alignItems: 'baseline',
      }}
    >
      {frames.map((frame, a) => (
        <div key={a} style={{ textAlign: 'center', whiteSpace: 'nowrap' }}>
          <AgentButton
            agent={a}
            numAgents={frames.length}
            focused={focus === a}
            onToggle={onToggleFocus}
          />
          <Reserve pov={pov} seenBy={ownedBy(a)}>
            <div style={{ fontSize: `${FONT.label}px`, color: ink, marginTop: '4px' }}>
              {frame.class}
            </div>
          </Reserve>
        </div>
      ))}
      <span />
      {AXIOMS.map(({ property, letter, reads }) => (
        <div key={property} style={{ display: 'contents' }}>
          {frames.map((frame, a) => (
            <Reserve key={a} pov={pov} seenBy={ownedBy(a)}>
              <div
                role="img"
                aria-label={`agent ${a + 1}: ${property} ${frame[property] ? 'held' : 'dropped'}`}
                style={{
                  textAlign: 'center',
                  fontSize: `${FONT.label}px`,
                  color: frame[property] ? ink : inkMuted,
                }}
              >
                {frame[property] ? '✓' : '✗'}
              </div>
            </Reserve>
          ))}
          <div style={{ color: inkMuted, paddingLeft: '10px' }}>
            [{letter}]{' '}
            <span style={{ color: inView.some((frame) => frame[property]) ? ink : inkMuted }}>
              {property}
            </span>
            <div>{reads}</div>
          </div>
        </div>
      ))}
    </div>
  )
}
