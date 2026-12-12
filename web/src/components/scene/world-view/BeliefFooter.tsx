import { asSet, cellOf, type ModelInput } from '../../../model'
import { type Round } from '../../../trace'
import { FONT } from '../../../styles'
import { colStyle, leftW, struck, sub } from './layout'

// footer: Pi* is the cell holding ω* (struck outside Sₜ). per agent: its own
// Pi*, then per other agent j its Pj* — "= C" if known, "∈ { … }" if one of
// several
export function BeliefFooter(props: { model: ModelInput; round: Round }) {
  const { model, round } = props
  const agents = model.partitions.map((_, a) => a)
  const inS = new Set(round.public_set)

  return (
    <div style={{ display: 'flex', alignItems: 'flex-start' }}>
      <div style={{ width: leftW }} />
      {agents.map((a) => {
        const ownCell = cellOf(model, a, model.true_world)
        const others = agents.filter((j) => j !== a)
        return (
          <div
            key={a}
            style={{ ...colStyle(a), padding: '2px', fontSize: `${FONT.small}px` }}
          >
            <div>
              P{sub(a + 1)}* = {'{'}
              {ownCell.map((w, i) => (
                <span key={w}>
                  {i > 0 && ', '}
                  <span style={struck(inS.has(w))}>{w}</span>
                </span>
              ))}
              {'}'}
            </div>
            {others.map((j) => {
              const cells = round.belief_cells[a][j]
              const known = cells.length === 1
              return (
                <div key={j} style={{ marginLeft: 8 }}>
                  P{sub(j + 1)}* {known ? '=' : '\u2208'}{' '}
                  {known ? asSet(cells[0]) : `{ ${cells.map(asSet).join(', ')} }`}
                </div>
              )
            })}
          </div>
        )
      })}
    </div>
  )
}
