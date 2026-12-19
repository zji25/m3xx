import type { CSSProperties } from 'react'

import { accent, errorInk, ink, inkMuted, line, surface } from '../../lib/colors'
import { asSet, type ModelInput } from '../../model/model'
import type { Shift } from '../../model/shift'
import type { StagedDrop } from './Scene'
import { FONT, panelBox, selectedControl, shiftHintSize } from '../../styles'

export type ShiftKind = Shift['kind']

export interface AddWorldDraft {
  label: string
  mass: string
  join: (string | null)[]
}

const buttonStyle: CSSProperties = {
  background: surface,
  border: `1px solid ${line}`,
  padding: '2px 6px',
  fontSize: `${FONT.tiny}px`,
  cursor: 'pointer',
  fontFamily: 'inherit',
}

const inputStyle: CSSProperties = {
  background: surface,
  color: ink,
  border: `1px solid ${line}`,
  padding: '2px 4px',
  fontSize: `${FONT.tiny}px`,
  fontFamily: 'inherit',
}

// the accented "apply" button that commits a staged shift
const applyButton: CSSProperties = { ...buttonStyle, borderColor: accent }

// one mode's body, stacked under the mode row
const shiftSection: CSSProperties = {
  marginTop: '8px',
  display: 'flex',
  flexDirection: 'column',
  gap: '6px',
}

const shiftRow: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: '6px',
  flexWrap: 'wrap',
}

const inlineLabel: CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: '4px',
}

// ground-shift editor shown at a segment's terminal state (beyond Aumann & GP:
// awareness / reverse bayesianism). reprice and add have a mode button here;
// drop's targets and carry come from the right-rail glyphs instead. hosts the
// apply for all three
export function ShiftPanel(props: {
  model: ModelInput
  kind: ShiftKind | null
  onSelectKind: (kind: ShiftKind | null) => void
  drops: StagedDrop[]
  onResetReprice: () => void
  addDraft: AddWorldDraft
  onChangeAdd: (next: AddWorldDraft) => void
  onApply: () => void
  error: string | null
}) {
  const {
    model,
    kind,
    onSelectKind,
    drops,
    onResetReprice,
    addDraft,
    onChangeAdd,
    onApply,
    error,
  } = props

  const tiny = { fontSize: `${shiftHintSize}px`, color: inkMuted } as const

  const modeButton = (k: ShiftKind, label: string) => (
    <button
      key={k}
      type="button"
      onClick={() => onSelectKind(kind === k ? null : k)}
      style={{
        ...buttonStyle,
        ...(kind === k ? selectedControl('center') : {}),
      }}
    >
      {label}
    </button>
  )

  return (
    <div
      className="shift-available"
      style={panelBox}
    >
      <div style={shiftRow}>
        <span>ground shift</span>
        <span style={tiny}>(beyond Aumann &amp; GP)</span>
        <span style={{ display: 'inline-flex', gap: '4px', marginLeft: 'auto' }}>
          {modeButton('reprice', 'reprice')}
          {modeButton('addWorld', 'add world')}
        </span>
      </div>

      {kind === 'dropWorld' && drops.length > 0 && (
        <div style={shiftSection}>
          <div style={shiftRow}>
            <span style={tiny}>
              staged:{' '}
              {drops
                .map((d) => `${d.carry === 'absorb' ? '⤳' : '✕'} ${d.label}`)
                .join(', ')}{' '}
              (same glyph again to clear)
            </span>
            <button
              type="button"
              onClick={onApply}
              style={{ ...applyButton, marginLeft: 'auto' }}
            >
              apply
            </button>
          </div>
          <div style={tiny}>
            ✕ vanish: mass evaporates, p renormalizes over the rest; ⤳ absorb: mass
            flows to the nearest world by f; both carry Sₜ
          </div>
        </div>
      )}

      {kind === 'reprice' && (
        <div style={shiftSection}>
          <div style={shiftRow}>
            <span style={tiny}>
              edit p(&omega;) in god&apos;s view — exact rationals summing to 1
            </span>
            <span style={{ display: 'inline-flex', gap: '4px', marginLeft: 'auto' }}>
              <button type="button" onClick={onResetReprice} style={buttonStyle}>
                reset
              </button>
              <button
                type="button"
                onClick={onApply}
                style={applyButton}
              >
                apply
              </button>
            </span>
          </div>
          <div style={tiny}>p stays shared across agents; resets Sₜ = &Omega;</div>
        </div>
      )}

      {kind === 'addWorld' && (
        <div style={shiftSection}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <span style={inlineLabel}>
              <span style={tiny}>new</span>
              <span style={tiny}>&omega; {addDraft.label}:</span>
            </span>
            <label style={inlineLabel}>
              <span style={tiny}>mass</span>
              <input
                type="text"
                value={addDraft.mass}
                onChange={(e) => onChangeAdd({ ...addDraft, mass: e.target.value })}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') onApply()
                }}
                style={{ ...inputStyle, width: '54px' }}
              />
            </label>
            <button
              type="button"
              onClick={onApply}
              style={{ ...applyButton, marginLeft: 'auto' }}
            >
              apply
            </button>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            {model.partitions.map((partition, a) => (
              <label key={a} style={inlineLabel}>
                <span style={tiny}>agent {a + 1}</span>
                <select
                  value={addDraft.join[a] ?? ''}
                  onChange={(e) => {
                    const nextJoin = [...addDraft.join]
                    nextJoin[a] = e.target.value === '' ? null : e.target.value
                    onChangeAdd({ ...addDraft, join: nextJoin })
                  }}
                  style={inputStyle}
                >
                  <option value="">singleton</option>
                  {partition.map((cell, ci) => (
                    <option key={ci} value={cell[0]}>
                      join {asSet(cell)}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </div>

          <div style={tiny}>
            scales existing p by 1 &minus; mass (ratios preserved); injects world into Sₜ
          </div>
        </div>
      )}

      {error && (
        <div style={{ marginTop: '6px', fontSize: `${FONT.tiny}px`, color: errorInk }}>
          {error}
        </div>
      )}
    </div>
  )
}
