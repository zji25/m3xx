import type { CSSProperties, ReactNode } from 'react'

import { event, fWellBg, ink, inkMuted, surfaceRaised } from '../theme/colors'
import type { ModelInput } from '../model/model'
import type { TargetProfile } from '../model/target'
import { parseQ, type Round } from '../model/trace'
import { panelBox, struck } from '../theme/styles'
import { fTint } from '../theme/tint'
import { CoordButton } from './CoordButton'

const cellStyle: CSSProperties = { padding: '1px 18px 1px 0', textAlign: 'left', whiteSpace: 'nowrap' }
const headStyle: CSSProperties = { ...cellStyle, paddingBottom: '4px', fontWeight: 'normal', color: inkMuted }
const targetColumn: CSSProperties = { paddingLeft: '8px', paddingRight: '8px', textAlign: 'center' }
const targetCell: CSSProperties = { ...cellStyle, ...targetColumn }

// the least strength a value is inked at, so a 0 stays readable
const inkFloor = 0.5

// p(ω) and f(ω) for every world, worlds out of Sₜ struck through. the heads of
// a vector f pick the coordinate fⱼ the views show
export function TargetTable(props: {
  model: ModelInput
  round: Round
  targetProfile: TargetProfile
  coord: number
  focus: number | null
  onSelectCoord: (c: number) => void
  // shares the table's panel, below it
  children?: ReactNode
}) {
  const { model, round, targetProfile, coord, focus, onSelectCoord, children } = props
  const { coords } = targetProfile
  const inS = new Set(round.public_set)
  const tints = coords.map(({ hue, range }) => fTint(hue, range, surfaceRaised, inkFloor))

  return (
    <div style={{ ...panelBox, boxSizing: 'border-box', minWidth: 'min-content', padding: '10px' }}>
      <table style={{ borderCollapse: 'collapse', fontSize: 'inherit', color: ink }}>
        <thead>
          <tr>
            <th scope="col" style={headStyle}>ω</th>
            <th scope="col" style={headStyle}>p(ω)</th>
            {coords.map((_, c) => (
              <th key={c} scope="col" style={{ ...headStyle, ...targetColumn }}>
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
                <span style={struck(inS.has(w))}>{w}</span>
                {/* a focused agent does not know ω*; the mark keeps room */}
                {w === model.true_world && (
                  <span style={{ visibility: focus === null ? undefined : 'hidden' }}>*</span>
                )}
              </th>
              <td style={cellStyle}>{model.prior[i]}</td>
              {model.target[i].map((value, c) => (
                // inked in the hue of this world's graph node under fⱼ
                <td key={c} style={{ ...targetCell, background: fWellBg, color: tints[c](parseQ(value)) }}>
                  <span style={struck(inS.has(w))}>{value}</span>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {children}
    </div>
  )
}
