import type { CSSProperties } from 'react'

import { accent, ink, inkMuted, line, surface } from '../../colors'
import { asSet, type ModelInput } from '../../model'
import type { Shift } from '../../shift'
import { FONT, selectedControl } from '../../styles'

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

// ground-shift editor shown at a segment's terminal state. beyond 1976/1982
// (awareness / reverse bayesianism): rewrites the shared model between runs
export function ShiftPanel(props: {
  model: ModelInput
  kind: ShiftKind | null
  onSelectKind: (kind: ShiftKind | null) => void
  dropTarget: string | null
  onSelectDrop: (world: string) => void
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
    dropTarget,
    onSelectDrop,
    onResetReprice,
    addDraft,
    onChangeAdd,
    onApply,
    error,
  } = props

  const droppable = model.worlds.filter((w) => w !== model.true_world)
  const tiny = { fontSize: `${FONT.tiny}px`, color: inkMuted } as const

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
      style={{ border: `1px solid ${line}`, padding: '6px', fontSize: `${FONT.small}px` }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
        <span>ground shift</span>
        <span style={tiny}>(beyond 1976/1982)</span>
        <span style={{ display: 'inline-flex', gap: '4px', marginLeft: 'auto' }}>
          {modeButton('dropWorld', 'drop world')}
          {modeButton('reprice', 'reprice')}
          {modeButton('addWorld', 'add world')}
        </span>
      </div>

      {kind === 'dropWorld' && (
        <div style={{ marginTop: '8px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
          {droppable.length === 0 ? (
            <div style={tiny}>only &omega;* remains — no world can be dropped</div>
          ) : (
            <>
              <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flexWrap: 'wrap' }}>
                <span style={tiny}>click a world in god&apos;s view (not &omega;*):</span>
                {droppable.map((w) => (
                  <button
                    key={w}
                    type="button"
                    onClick={() => onSelectDrop(w)}
                    style={{
                      ...buttonStyle,
                      ...(dropTarget === w ? selectedControl('center') : {}),
                    }}
                  >
                    {w}
                  </button>
                ))}
                <button
                  type="button"
                  disabled={dropTarget === null}
                  onClick={onApply}
                  style={{
                    ...buttonStyle,
                    marginLeft: 'auto',
                    borderColor: dropTarget !== null ? accent : line,
                    opacity: dropTarget !== null ? 1 : 0.45,
                    cursor: dropTarget !== null ? 'pointer' : 'default',
                  }}
                >
                  apply
                </button>
              </div>
              <div style={tiny}>renormalizes p over the remaining worlds; carries Sₜ</div>
            </>
          )}
        </div>
      )}

      {kind === 'reprice' && (
        <div style={{ marginTop: '8px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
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
                style={{ ...buttonStyle, borderColor: accent }}
              >
                apply
              </button>
            </span>
          </div>
          <div style={tiny}>p stays shared across agents; resets Sₜ = &Omega;</div>
        </div>
      )}

      {kind === 'addWorld' && (
        <div style={{ marginTop: '8px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
              <span style={tiny}>label</span>
              <input
                type="text"
                value={addDraft.label}
                onChange={(e) => onChangeAdd({ ...addDraft, label: e.target.value })}
                style={{ ...inputStyle, width: '44px' }}
              />
            </label>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
              <span style={tiny}>mass</span>
              <input
                type="text"
                value={addDraft.mass}
                onChange={(e) => onChangeAdd({ ...addDraft, mass: e.target.value })}
                style={{ ...inputStyle, width: '54px' }}
              />
            </label>
            <button
              type="button"
              onClick={onApply}
              style={{ ...buttonStyle, marginLeft: 'auto', borderColor: accent }}
            >
              apply
            </button>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            {model.partitions.map((partition, a) => (
              <label
                key={a}
                style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}
              >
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
        <div style={{ marginTop: '6px', fontSize: `${FONT.tiny}px`, color: '#e06c75' }}>
          {error}
        </div>
      )}
    </div>
  )
}
