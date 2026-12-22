import { Fragment, type ReactNode } from 'react'

import { infoParts, type InfoPart } from '../model/frame'
import type { ModelInput } from '../model/model'
import { sub, type FrameInfo, type Q, type Round } from '../model/trace'
import { ink, inkMuted } from '../theme/colors'
import { panelBox, struck } from '../theme/styles'
import { AgentSwatch } from './AgentSwatch'

// the worlds at which the agent holds this piece of information
const heldAt = ({ at, cell }: InfoPart) => (at === null ? cell : [at])

// one piece of an agent's information written out: a cell {ω, …}, or ω→Rᵢ(ω)
// off S5, with ∅ where the agent considers nothing possible. worlds out of Sₜ
// are struck through
function PartLabel(props: {
  part: InfoPart
  inS: (world: string) => boolean
  // set right after the cell, or after ω off S5
  mark?: ReactNode
}) {
  const { part, inS, mark } = props
  const { at, cell } = part

  const world = (w: string) => <span style={struck(inS(w))}>{w}</span>
  const set = (
    <>
      {'{'}
      {cell.map((w, i) => (
        <Fragment key={w}>
          {i > 0 && ','}
          {world(w)}
        </Fragment>
      ))}
      {'}'}
    </>
  )

  if (at === null) return <>{set}{mark}</>
  return (
    <>
      {world(at)}{mark}→{cell.length === 0 ? '∅' : cell.length === 1 ? world(cell[0]) : set}
    </>
  )
}

// a whole posterior vector, the coordinates other than the selected one muted,
// or — where the agent has no posterior
function Posterior(props: { value: Q[] | null; coord: number }) {
  const { value, coord } = props
  if (value === null) return <>—</>
  if (value.length === 1) return <>{value[0]}</>
  return (
    <>
      <span style={{ color: inkMuted }}>⟨</span>
      {value.map((q, c) => (
        <Fragment key={c}>
          {c > 0 && <span style={{ color: inkMuted }}>,</span>}
          <span style={{ color: c === coord ? undefined : inkMuted }}>{q}</span>
        </Fragment>
      ))}
      <span style={{ color: inkMuted }}>⟩</span>
    </>
  )
}

// every agent's cells with its posterior in each, a row per agent. an
// announcement keeps the worlds whose posterior matches it, so this is what
// rules worlds out. the partitions are common knowledge: focus hides only which
// cell holds ω*
export function CellList(props: {
  model: ModelInput
  frames: FrameInfo[]
  round: Round
  // the whole segment, so each slot fits its widest posterior from the start
  rounds: Round[]
  coord: number
  focus: number | null
}) {
  const { model, frames, round, rounds, coord, focus } = props
  const publicSet = new Set(round.public_set)
  const inS = (w: string) => publicSet.has(w)

  // a cell has one posterior, so any of its worlds left in Sₜ gives it
  const posteriorOf = (r: Round, agent: number, part: InfoPart): Q[] | null => {
    const w = heldAt(part).find((v) => r.public_set.includes(v))
    return w === undefined ? null : r.world_posteriors[agent][model.worlds.indexOf(w)]
  }

  return (
    <div
      style={{
        ...panelBox,
        boxSizing: 'border-box',
        minWidth: 'min-content',
        padding: '5px 10px',
        display: 'grid',
        gridTemplateColumns: 'auto 1fr',
        columnGap: 10,
        rowGap: 2,
      }}
    >
      {frames.map((frame, agent) => (
        <Fragment key={agent}>
          <span style={{ whiteSpace: 'nowrap' }}>
            <AgentSwatch agent={agent} numAgents={frames.length} />
            {frame.class === 'S5' ? 'P' : 'R'}
            {sub(agent + 1)}
          </span>
          <span style={{ display: 'flex', flexWrap: 'wrap', columnGap: 20 }}>
            {infoParts(frame, model.worlds).map((part, i) => {
              const marked = focus === null && heldAt(part).includes(model.true_world)
              return (
                <span
                  key={i}
                  style={{ whiteSpace: 'nowrap', color: heldAt(part).some(inS) ? ink : inkMuted }}
                >
                  {/* every cell keeps the mark's room, or a gap would give
                      ω* away */}
                  <PartLabel
                    part={part}
                    inS={inS}
                    mark={<span style={{ visibility: marked ? undefined : 'hidden' }}>*</span>}
                  />
                  {/* after a cell the mark's room already sets it apart */}
                  <span style={{ display: 'inline-grid', marginLeft: part.at === null ? 3 : 10 }}>
                    {rounds.map((r) => (
                      <span
                        key={r.round}
                        aria-hidden={r !== round}
                        style={{ gridArea: '1 / 1', visibility: r === round ? undefined : 'hidden' }}
                      >
                        <Posterior value={posteriorOf(r, agent, part)} coord={coord} />
                      </span>
                    ))}
                  </span>
                </span>
              )
            })}
          </span>
        </Fragment>
      ))}
    </div>
  )
}
