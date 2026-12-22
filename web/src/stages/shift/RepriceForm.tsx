import type { CSSProperties } from 'react'

import { ink, inkDim, inkMuted } from '../../theme/colors'
import { FONT, shiftHintSize } from '../../theme/styles'
import { commitButton, fieldInput, textButton } from './controls'

// stacked under the chart
const section: CSSProperties = {
  marginTop: '8px',
  display: 'flex',
  flexDirection: 'column',
  gap: '6px',
}
const row: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: '6px',
  flexWrap: 'wrap',
}
const hint: CSSProperties = { fontSize: `${shiftHintSize}px`, color: inkMuted }

// a typed exact p(ω) per world, applied over the shared prior, resetting Sₜ = Ω
export function RepriceForm(props: {
  worlds: string[]
  trueWorld: string
  // one entry per world, in `worlds` order
  reprice: string[]
  onChange: (index: number, value: string) => void
  onReset: () => void
  onApply: () => void
}) {
  const { worlds, trueWorld, reprice, onChange, onReset, onApply } = props
  return (
    <div style={section}>
      <div style={{ ...hint, color: inkDim }}>revise &middot; Sₜ resets to &Omega;</div>
      <div style={row}>
        <span style={hint}>type an exact p(&omega;) per world — they must sum to 1</span>
        <span style={{ display: 'inline-flex', gap: '4px', marginLeft: 'auto' }}>
          <button type="button" onClick={onReset} style={textButton}>
            reset
          </button>
          <button type="button" onClick={onApply} style={commitButton}>
            apply
          </button>
        </span>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
        {worlds.map((w, i) => (
          <label
            key={w}
            style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: `${FONT.tiny}px` }}
          >
            <span style={{ width: '20px', textAlign: 'right', color: w === trueWorld ? ink : inkDim }}>
              {w}
              {w === trueWorld ? '*' : ''}
            </span>
            <input
              type="text"
              autoFocus={i === 0}
              aria-label={`prior for world ${w}`}
              value={reprice[i] ?? ''}
              onChange={(e) => onChange(i, e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') onApply()
              }}
              style={{ ...fieldInput, width: '60px', textAlign: 'right' }}
            />
          </label>
        ))}
      </div>
      <div style={hint}>p is shared across agents; old removals go unjustified, so Sₜ resets to &Omega;</div>
    </div>
  )
}
