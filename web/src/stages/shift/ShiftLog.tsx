import type { CSSProperties } from 'react'

import { accent, ink, inkMuted } from '../../theme/colors'
import { describeShifts, type Segment } from '../../model/shift'
import { FONT, panelBox } from '../../theme/styles'

const revertButton: CSSProperties = {
  background: 'transparent',
  border: 'none',
  padding: 0,
  fontFamily: 'inherit',
  fontSize: `${FONT.small}px`,
  lineHeight: 1,
  color: accent,
  cursor: 'pointer',
}

const row: CSSProperties = {
  display: 'flex',
  alignItems: 'baseline',
  gap: '6px',
  marginTop: '6px',
}

// the ground shifts made so far, newest first, each with a control to undo it
export function ShiftLog(props: {
  segments: Segment[]
  onResetShiftsFrom: (seg: number) => void
  onRevertAll: () => void
}) {
  const { segments, onResetShiftsFrom, onRevertAll } = props
  const opened = segments.map((segment, seg) => ({ segment, seg })).slice(1).reverse()

  return (
    <div style={panelBox}>
      <div style={{ color: ink }}>shifts so far</div>
      {opened.length === 0 && (
        <div style={{ color: inkMuted, marginTop: '6px' }}>none, the model is as it was set up</div>
      )}
      {opened.map(({ segment, seg }) => (
        <div key={seg} style={row}>
          <span style={{ color: inkMuted, whiteSpace: 'nowrap' }}>seg {seg}</span>
          <span style={{ flex: 1 }}>
            {describeShifts(segment.shifts, segments[seg - 1].rounds.at(-1)?.public_set ?? [])}
          </span>
          <button
            type="button"
            onClick={() => onResetShiftsFrom(seg)}
            title="undo this shift and every shift after it"
            style={revertButton}
          >
            ⏮
          </button>
        </div>
      ))}
      {opened.length > 0 && (
        <div style={row}>
          <span style={{ color: inkMuted, whiteSpace: 'nowrap' }}>seg 0</span>
          <span style={{ flex: 1 }}>the model as it was set up</span>
          <button
            type="button"
            onClick={onRevertAll}
            title="revert every shift and return to the start"
            style={revertButton}
          >
            ⏮
          </button>
        </div>
      )}
    </div>
  )
}
