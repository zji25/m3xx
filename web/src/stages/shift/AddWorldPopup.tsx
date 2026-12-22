import { errorInk, ink, inkDim, inkFaint } from '../../theme/colors'
import { asSet, type ModelInput } from '../../model/model'
import type { TargetProfile } from '../../model/target'
import type { Flow } from '../../model/shift'
import { sub } from '../../model/trace'
import { selectedControl } from '../../theme/styles'
import { Popup } from './Popup'
import type { AddSpot } from './ShiftChart'
import { commitButton, fieldInput, textButton } from './controls'

// a world being authored: mass m, f, the flow drawing that mass, and per agent
// whether it joins one of their cells or stands alone
export interface AddDraft extends AddSpot {
  mass: string
  flow: Flow
  target: string[]
  join: (string | null)[]
}

export function AddWorldPopup(props: {
  draft: AddDraft
  onChange: (draft: AddDraft) => void
  model: ModelInput
  // how each fⱼ is entered
  targetProfile: TargetProfile
  addLabel: string
  onCommit: () => void
  onDismiss: () => void
  error: string | null
}) {
  const { draft, onChange, model, targetProfile, addLabel, onCommit, onDismiss, error } = props

  const setCoord = (j: number, v: string) =>
    onChange({ ...draft, target: draft.target.map((t, i) => (i === j ? v : t)) })

  const setJoin = (a: number, v: string | null) =>
    onChange({ ...draft, join: draft.join.map((j, i) => (i === a ? v : j)) })

  return (
    <Popup
      anchor={{ x: draft.px, y: draft.py }}
      onDismiss={onDismiss}
      style={{
        padding: '6px',
        display: 'flex',
        flexDirection: 'column',
        gap: '6px',
        whiteSpace: 'nowrap',
      }}
    >
      <div style={{ color: ink }}>add world {addLabel}</div>
      {/* flow for the add: spread scales the rest by 1 − m (born from
          everyone); morph splits the mass off its nearest by f */}
      <label style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
        <span style={{ color: inkDim }}>flow</span>
        <span style={{ display: 'inline-flex', gap: '4px' }}>
          {(['spread', 'morph'] as const).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => onChange({ ...draft, flow: f })}
              style={{ ...textButton, ...(draft.flow === f ? selectedControl('center') : {}) }}
            >
              {f}
            </button>
          ))}
        </span>
      </label>
      <div style={{ display: 'flex', gap: '16px' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span style={{ color: inkDim }}>m</span>
            <input
              type="text"
              value={draft.mass}
              onChange={(e) => onChange({ ...draft, mass: e.target.value })}
              onKeyDown={(e) => {
                if (e.key === 'Enter') onCommit()
              }}
              style={fieldInput}
            />
          </label>
          {targetProfile.coords.map((c, j) => (
            <label key={j} style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <span style={{ color: inkDim }}>f{sub(j + 1)}</span>
              {c.reading.kind === 'indicator' ? (
                // an indicator coordinate is a plain 0 / 1 choice
                <span style={{ display: 'inline-flex', gap: '4px' }}>
                  {['0', '1'].map((v) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => setCoord(j, v)}
                      style={{
                        ...textButton,
                        ...(draft.target[j] === v ? selectedControl('center') : {}),
                      }}
                    >
                      {v}
                    </button>
                  ))}
                </span>
              ) : (
                <>
                  <input
                    type="text"
                    value={draft.target[j]}
                    onChange={(e) => setCoord(j, e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') onCommit()
                    }}
                    style={fieldInput}
                  />
                  <span style={{ color: inkFaint }}>
                    [{c.range.loLabel}, {c.range.hiLabel}]
                  </span>
                </>
              )}
            </label>
          ))}
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          {model.partitions.map((partition, a) => (
            <label key={a} style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <span style={{ color: inkDim }}>agent {a + 1}</span>
              <select
                value={draft.join[a] ?? ''}
                onChange={(e) => setJoin(a, e.target.value === '' ? null : e.target.value)}
                style={{ ...fieldInput, width: '124px' }}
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
      </div>
      <div style={{ display: 'flex', gap: '6px', justifyContent: 'flex-end' }}>
        <button type="button" onClick={onDismiss} style={textButton}>
          cancel
        </button>
        <button type="button" onClick={onCommit} style={commitButton}>
          add
        </button>
      </div>
      {error && <div style={{ color: errorInk }}>{error}</div>}
    </Popup>
  )
}
