import { ink, inkMuted } from '../../theme/colors'
import { AXIOMS, type Axiom } from '../../model/frame'
import type { FrameInfo } from '../../model/trace'
import { FONT, agentColumns, sentenceText, tableLead, withFormula } from '../../theme/styles'
import { Reserve } from '../../lens/Reserve'

// the axiom matrix: which axioms each agent's relation Rᵢ holds and which it
// drops, under the frame class they add up to. the agent buttons in the head
// above name its columns
export function AxiomMatrix(props: { frames: FrameInfo[]; focus: number | null }) {
  const { frames, focus } = props
  // an axiom's words dim when no agent in view holds it
  const inView = focus === null ? frames : [frames[focus]]
  const wordInk = (property: Axiom['property']) =>
    inView.some((frame) => frame[property]) ? ink : inkMuted

  return (
    <div
      style={{
        ...tableLead,
        fontSize: `${FONT.small}px`,
        display: 'grid',
        alignContent: 'start',
        ...agentColumns(frames.length),
        rowGap: '8px',
        alignItems: 'baseline',
      }}
    >
      {frames.map((frame, a) => (
        <Reserve key={a} focus={focus} owner={a}>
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
      {AXIOMS.map(({ property, letter, formula, condition, reads }) => (
        <div key={property} style={{ display: 'contents' }}>
          {frames.map((frame, a) => (
            <Reserve key={a} focus={focus} owner={a}>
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
          <div
            title={`${property}: ${condition}`}
            style={{ ...sentenceText, paddingLeft: '10px' }}
          >
            <div style={withFormula}>
              <span>
                [{letter}] <span style={{ color: wordInk(property) }}>{property}</span>
              </span>
              <span>{formula}</span>
            </div>
            <div style={{ color: wordInk(property) }}>{reads}</div>
          </div>
        </div>
      ))}
    </div>
  )
}
