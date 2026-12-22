import { Fragment, type CSSProperties, type ReactNode } from 'react'

import { agentColor, event, ink, inkMuted, line, surfaceRaised } from '../../lib/colors'
import { cellsOfFrame } from '../../model/frame'
import type { ModelInput } from '../../model/model'
import type { TargetProfile } from '../../model/target'
import { parseQ, sub, type FrameInfo, type Round } from '../../model/trace'
import { panelBox } from '../../styles'
import { gutterTint } from '../../tint'
import { CoordButton } from '../CoordButton'
import { struck } from './world-view/layout'

const cellStyle: CSSProperties = { padding: '1px 18px 1px 0', textAlign: 'left', whiteSpace: 'nowrap' }
const headStyle: CSSProperties = { ...cellStyle, paddingBottom: '4px', fontWeight: 'normal', color: inkMuted }

const separated = (items: ReactNode[], separator: string) =>
  items.map((item, i) => (
    <Fragment key={i}>
      {i > 0 && separator}
      {item}
    </Fragment>
  ))

// the static model written out: p(ω) and f(ω) for every world, then each
// agent's information. worlds out of Sₜ are struck through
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
  const { coords } = targetProfile
  const inS = new Set(round.public_set)
  const tints = coords.map(({ hue, range }) => gutterTint(hue, range, surfaceRaised))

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
    <div style={{ ...panelBox, boxSizing: 'border-box', minWidth: 'min-content', padding: '10px' }}>
      <table style={{ borderCollapse: 'collapse', fontSize: 'inherit', color: ink }}>
        <thead>
          <tr>
            <th scope="col" style={headStyle}>ω</th>
            <th scope="col" style={headStyle}>p(ω)</th>
            {coords.map((_, c) => (
              <th key={c} scope="col" style={headStyle}>
                {coords.length === 1 ? (
                  <span style={{ color: event }}>f(ω)</span>
                ) : (
                  <CoordButton coord={c} selected={c === coord} onSelect={onSelectCoord} />
                )}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {model.worlds.map((w, i) => (
            <tr key={w} style={{ color: inS.has(w) ? ink : inkMuted }}>
              <th scope="row" style={{ ...cellStyle, fontWeight: 'normal' }}>
                {world(w)}
                {/* a focused agent does not know ω*; the mark keeps room */}
                {w === model.true_world && (
                  <span style={{ visibility: focus === null ? undefined : 'hidden' }}>*</span>
                )}
              </th>
              <td style={cellStyle}>{model.prior[i]}</td>
              {model.target[i].map((value, c) => (
                <td key={c} style={cellStyle}>
                  {/* the fill this world's graph node takes under fⱼ */}
                  <span
                    style={{
                      display: 'inline-block',
                      width: '7px',
                      height: '7px',
                      marginRight: '5px',
                      borderRadius: '50%',
                      border: `1px solid ${line}`,
                      background: tints[c](parseQ(value)),
                    }}
                  />
                  <span style={struck(inS.has(w))}>{value}</span>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>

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
              <span
                style={{
                  display: 'inline-block',
                  width: '10px',
                  height: '2px',
                  marginRight: '5px',
                  verticalAlign: 'middle',
                  background: agentColor(a, frames.length),
                }}
              />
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
    </div>
  )
}
