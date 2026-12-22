import { ink, inkMuted } from '../../lib/colors'
import { useNumberKeys } from '../../lib/useKeys'
import { AXIOMS } from '../../model/frame'
import type { FrameInfo } from '../../model/trace'
import { FONT, panelBox } from '../../styles'
import { AgentButton } from '../AgentButton'

// the axiom matrix: which axioms each agent's relation Rᵢ holds and which it
// drops, under the frame class they add up to
export function FramePanel(props: {
  frames: FrameInfo[]
  focus: number | null
  onToggleFocus: (a: number) => void
}) {
  const { frames, focus, onToggleFocus } = props
  useNumberKeys(frames.length, onToggleFocus)

  return (
    <div
      style={{
        ...panelBox,
        boxSizing: 'border-box',
        width: 'fit-content',
        minWidth: 'min-content',
        maxWidth: '100%',
        padding: '18px 10px 10px',
        display: 'grid',
        gridTemplateColumns: `minmax(180px, max-content) repeat(${frames.length}, auto)`,
        columnGap: '6px',
        rowGap: '10px',
        alignItems: 'baseline',
      }}
    >
      <span />
      {frames.map((frame, a) => (
        <div key={a} style={{ textAlign: 'center', whiteSpace: 'nowrap' }}>
          <AgentButton
            agent={a}
            numAgents={frames.length}
            focused={focus === a}
            onToggle={onToggleFocus}
          />
          <div style={{ fontSize: `${FONT.label}px`, color: ink, marginTop: '4px' }}>
            {frame.class}
          </div>
        </div>
      ))}
      {AXIOMS.map(({ property, letter, reads }) => (
        <div key={property} style={{ display: 'contents' }}>
          <div style={{ color: ink, paddingRight: '10px' }}>
            <span style={{ color: inkMuted }}>[{letter}]</span> {property}
            <div style={{ color: inkMuted }}>{reads}</div>
          </div>
          {frames.map((frame, a) => (
            <span
              key={a}
              role="img"
              aria-label={`agent ${a + 1}: ${frame[property] ? 'held' : 'dropped'}`}
              style={{
                textAlign: 'center',
                fontSize: `${FONT.label}px`,
                color: frame[property] ? inkMuted : ink,
              }}
            >
              {frame[property] ? '✓' : '✗'}
            </span>
          ))}
        </div>
      ))}
    </div>
  )
}
