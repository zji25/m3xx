import { useState } from 'react'

import type { ModelInput } from '../../model'
import { defaultAddedLabel, type Shift } from '../../shift'
import type { Round } from '../../trace'
import { inkMuted, line, surface } from '../../colors'
import { FONT, placeholderStyle, selectedControl } from '../../styles'
import { WorldView } from './world-view/WorldView'
import type { GodViewShiftEdit } from './world-view/GodView'
import { stageWidth } from './world-view/layout'
import { Conversation } from './Conversation'
import { ShiftPanel, type AddWorldDraft, type ShiftKind } from './ShiftPanel'

interface ShiftDraft {
  model: ModelInput
  kind: ShiftKind | null
  dropTarget: string | null
  reprice: string[]
  add: AddWorldDraft
  error: string | null
}

function emptyDraft(model: ModelInput): ShiftDraft {
  return {
    model,
    kind: null,
    dropTarget: null,
    reprice: [...model.prior],
    add: {
      label: defaultAddedLabel(model.worlds),
      mass: '1/5',
      join: model.partitions.map(() => null),
    },
    error: null,
  }
}

// the scene: the stage, the conversation, then either the ground-shift editor
// at a terminal state or the reserved "who speaks next" slot
export function Scene(props: {
  model: ModelInput
  round: Round
  rounds: Round[]
  currentIndex: number
  agreed: boolean
  focus: number | null
  depth: number
  canShift: boolean
  segmentCount: number
  segmentIndex: number
  onToggleFocus: (a: number) => void
  onSetDepth: (d: number) => void
  onApplyShift: (shift: Shift) => string | null
  onSelectSegment: (seg: number) => void
  onResetShifts: () => void
}) {
  const { model, round, rounds, currentIndex, agreed } = props
  const { focus, depth, canShift, segmentCount, segmentIndex } = props
  const { onToggleFocus, onSetDepth, onApplyShift, onSelectSegment, onResetShifts } = props

  const [rawDraft, setRawDraft] = useState<ShiftDraft>(() => emptyDraft(model))
  // a draft belongs to one model and only lives while at a terminal state
  const draft = canShift && rawDraft.model === model ? rawDraft : emptyDraft(model)

  const selectShiftKind = (next: ShiftKind | null) => {
    const base = emptyDraft(model)
    setRawDraft({ ...base, kind: next })
  }

  const applyShift = () => {
    let shift: Shift | null = null
    if (draft.kind === 'dropWorld') {
      if (draft.dropTarget === null) return
      shift = { kind: 'dropWorld', label: draft.dropTarget }
    } else if (draft.kind === 'reprice') {
      shift = {
        kind: 'reprice',
        prior: model.worlds.map((w, i) => [w, (draft.reprice[i] ?? '').trim()]),
      }
    } else if (draft.kind === 'addWorld') {
      shift = {
        kind: 'addWorld',
        label: draft.add.label.trim(),
        mass: draft.add.mass.trim(),
        join: draft.add.join,
      }
    }
    if (!shift) return
    const err = onApplyShift(shift)
    setRawDraft(err ? { ...draft, error: err } : emptyDraft(model))
  }

  const shiftEdit: GodViewShiftEdit = !canShift
    ? null
    : draft.kind === 'dropWorld'
      ? {
          kind: 'dropWorld',
          selected: draft.dropTarget,
          onSelect: (w) => setRawDraft({ ...draft, dropTarget: w, error: null }),
        }
      : draft.kind === 'reprice'
        ? {
            kind: 'reprice',
            values: draft.reprice,
            onChange: (i, val) =>
              setRawDraft({
                ...draft,
                reprice: draft.reprice.map((v, idx) => (idx === i ? val : v)),
                error: null,
              }),
          }
        : null

  // a little wider than the stage, so its long lines wrap rather than stretch
  const convWidth = stageWidth(model.partitions.length) + 120

  return (
    <div>
      {segmentCount > 1 && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            marginBottom: '8px',
            fontSize: `${FONT.tiny}px`,
            color: inkMuted,
          }}
        >
          <span>segment:</span>
          {Array.from({ length: segmentCount }, (_, i) => (
            <button
              key={i}
              type="button"
              onClick={() => onSelectSegment(i)}
              style={{
                background: surface,
                border: `1px solid ${line}`,
                padding: '1px 6px',
                fontSize: `${FONT.tiny}px`,
                cursor: 'pointer',
                fontFamily: 'inherit',
                ...(i === segmentIndex ? selectedControl('center') : {}),
              }}
            >
              {i}
            </button>
          ))}
          <button
            type="button"
            onClick={onResetShifts}
            style={{
              background: surface,
              border: `1px solid ${line}`,
              padding: '1px 6px',
              fontSize: `${FONT.tiny}px`,
              cursor: 'pointer',
              fontFamily: 'inherit',
              marginLeft: '4px',
            }}
          >
            reset shifts
          </button>
        </div>
      )}

      <WorldView
        model={model}
        round={round}
        focus={focus}
        depth={depth}
        shiftEdit={shiftEdit}
        onToggleFocus={onToggleFocus}
        onSetDepth={onSetDepth}
      />

      <div style={{ width: convWidth, marginTop: '16px' }}>
        <Conversation
          model={model}
          rounds={rounds}
          currentIndex={currentIndex}
          agreed={agreed}
        />
      </div>

      {canShift ? (
        <div style={{ width: convWidth, marginTop: '8px' }}>
          <ShiftPanel
            model={model}
            kind={draft.kind}
            onSelectKind={selectShiftKind}
            dropTarget={draft.dropTarget}
            onSelectDrop={(w) => setRawDraft({ ...draft, dropTarget: w, error: null })}
            onResetReprice={() =>
              setRawDraft({ ...draft, reprice: [...model.prior], error: null })
            }
            addDraft={draft.add}
            onChangeAdd={(add) => setRawDraft({ ...draft, add, error: null })}
            onApply={applyShift}
            error={draft.error}
          />
        </div>
      ) : (
        <div
          style={{
            ...placeholderStyle,
            border: `1px dashed ${line}`,
            padding: '4px',
            fontSize: `${FONT.tiny}px`,
          }}
        >
          who speaks next (later)
        </div>
      )}
    </div>
  )
}
