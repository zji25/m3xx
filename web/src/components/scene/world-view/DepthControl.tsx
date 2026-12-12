import { agentColor } from '../../../colors'
import { type Round } from '../../../trace'
import { FONT } from '../../../styles'
import { leftW, sub } from './layout'
import { depthGloss, type FocusRegress } from './regress'

// depth control: step through the focused agent's nested knowledge. one chip
// per depth 1..maxDepth from depthGloss's "knows that" clauses, filled while
// within the lens depth k, accented on the left by that step's agent hue, or
// the everyone band for the ownerless levels (depth ≥ 2 when n ≥ 3) and the ∞
// chip. with no agent focused it prompts to focus one
export function DepthControl(props: {
  focus: number | null
  depth: number
  setDepth: (d: number) => void
  numAgents: number
  round: Round
  regress: FocusRegress | null
}) {
  const { focus, setDepth, numAgents, round, regress } = props
  const agents = Array.from({ length: numAgents }, (_, a) => a)

  // the "everyone knows" chip treatment (ownerless levels: depth ≥ 2 when
  // n ≥ 3, and the ∞ chip)
  // width of one hue band in the stripe
  const stripeW = 4.5
  // width of the vivid left edge strip
  const edgeW = 4
  // thin diagonal stripes cycling every agent hue, one band each
  const everyoneStripe = `repeating-linear-gradient(135deg, ${agents
    .map((a, i) => `${agentColor(a, numAgents)} ${i * stripeW}px ${(i + 1) * stripeW}px`)
    .join(', ')})`
  // keeps the stripe vivid in the edge strip, faded across the body, so it
  // continues inward from the edge
  const everyoneMask = `linear-gradient(to right, #000 ${edgeW}px, #0000004d ${edgeW}px)`

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'flex-start',
        gap: '4px',
        minHeight: '24px',
        fontSize: `${FONT.small}px`,
      }}
    >
      <div style={{ width: leftW }} />
      {focus === null || regress === null ? (
        <span style={{ color: '#999' }}>
          focus an agent to step through its knowledge depths
        </span>
      ) : (
        <>
          {(() => {
            const { maxDepth, k, linkersByDepth } = regress
            const clauses = depthGloss(maxDepth, focus, numAgents).split(' that ')
            // hue for step i, mirroring depthGloss's alternation; null is
            // "everyone" (no single hue)
            const stepAgent = (i: number): number | null =>
              numAgents >= 3
                ? i === 0
                  ? focus
                  : null
                : i % 2 === 0
                  ? focus
                  : numAgents === 1
                    ? focus
                    : 1 - focus
            return Array.from({ length: maxDepth }, (_, i) => {
              const n = i + 1
              const isInf = n === maxDepth
              // ∞ (deepest level) is active once k reaches maxDepth
              const active = isInf ? k === maxDepth : k === n
              const filled = n <= k
              const agent = isInf ? null : stepAgent(i)
              // a null agent is an ownerless level: the everyone stripes
              // (painted below), else a single-hue edge + faded hue body
              const everyone = agent === null
              const hue = everyone ? '' : agentColor(agent, numAgents)
              // the agents that link worlds in at this depth (everyone chips)
              const linkers = [...(linkersByDepth.get(n) ?? [])].sort((a, b) => a - b)
              return (
                <div
                  key={n}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                  }}
                >
                  <button
                    onClick={() => setDepth(isInf ? Infinity : n)}
                    style={{
                      position: 'relative',
                      overflow: 'hidden',
                      fontWeight: active ? 'bold' : 'normal',
                      color: 'black',
                      opacity: filled ? 1 : 0.4,
                      backgroundImage: everyone
                        ? undefined
                        : `linear-gradient(${hue}, ${hue})`,
                      backgroundSize: everyone ? undefined : '3px 100%',
                      backgroundPosition: everyone ? undefined : 'left center',
                      backgroundRepeat: 'no-repeat',
                      backgroundColor:
                        !everyone && filled
                          ? `${hue}${active ? '40' : '1f'}`
                          : 'white',
                      border: '1px solid #ddd',
                      borderRadius: '3px',
                      padding: '0 6px 0 9px',
                      cursor: 'pointer',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {/* everyone: the stripe layer, faded past the edge */}
                    {everyone && (
                      <span
                        aria-hidden
                        style={{
                          position: 'absolute',
                          inset: 0,
                          backgroundImage: everyoneStripe,
                          WebkitMaskImage: everyoneMask,
                          maskImage: everyoneMask,
                          pointerEvents: 'none',
                        }}
                      />
                    )}
                    <span style={{ position: 'relative' }}>
                      {isInf ? '\u221e common knowledge' : clauses[i]}
                    </span>
                  </button>
                  {everyone && linkers.length > 0 && (
                    <span
                      style={{
                        fontSize: `${FONT.tiny}px`,
                        color: '#aaa',
                        marginTop: '1px',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      via {linkers.map((a) => a + 1).join(' & ')}
                    </span>
                  )}
                </div>
              )
            })
          })()}
          <span style={{ color: '#999' }}>
            &infin; = M{sub(round.round)}, reached at depth {regress.maxDepth}
          </span>
        </>
      )}
    </div>
  )
}
