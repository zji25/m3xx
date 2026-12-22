import { ink, inkMuted } from '../../theme/colors'
import { AXIOMS } from '../../model/frame'
import type { FrameInfo } from '../../model/trace'
import { ownedBy, povOf } from '../../lens/pov'
import { FONT, agentColumns, tableLead } from '../../theme/styles'
import { Reserve } from '../../lens/Reserve'

// the axiom matrix: which axioms each agent's relation Rᵢ holds and which it
// drops, under the frame class they add up to. the agent buttons in the head
// above name its columns
export function AxiomMatrix(props: { frames: FrameInfo[]; focus: number | null }) {
  const { frames, focus } = props
  const pov = povOf(focus)
  // an axiom's name dims when no agent in view holds it
  const inView = focus === null ? frames : [frames[focus]]

  return (
    <div
      style={{
        ...tableLead,
        fontSize: `${FONT.small}px`,
        display: 'grid',
        alignContent: 'start',
        ...agentColumns(frames.length),
        rowGap: '10px',
        alignItems: 'baseline',
      }}
    >
      {frames.map((frame, a) => (
        <Reserve key={a} pov={pov} seenBy={ownedBy(a)}>
          <div
            role="img"
            aria-label={`agent ${a + 1}: ${frame.class}`}
            style={{ textAlign: 'center', fontSize: `${FONT.label}px`, color: ink }}
          >
            {frame.class}
          </div>
        </Reserve>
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
