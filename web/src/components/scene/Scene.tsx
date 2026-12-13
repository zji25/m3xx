import { useState } from 'react'

import type { ModelInput } from '../../model'
import { defaultAddedLabel, type Segment, type Shift } from '../../shift'
import type { Round } from '../../trace'
import { inkMuted, line, surface } from '../../colors'
import { FONT, placeholderStyle, selectedControl } from '../../styles'
import { WorldView } from './world-view/WorldView'
import type { GodViewShiftEdit } from './world-view/GodView'
import { leftW, stageWidth } from './world-view/layout'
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

// the scene, top to bottom:
// - the stage
// - at a terminal state, the ground-shift editor; otherwise the reserved
//   "who speaks next" slot
// - the conversation log
export function Scene(props: {
  frameWidth: number
  segments: Segment[]
  segmentIndex: number
  model: ModelInput
  round: Round
  currentIndex: number
  focus: number | null
  depth: number
  canShift: boolean
  onToggleFocus: (a: number) => void
  onSetDepth: (d: number) => void
  onApplyShift: (shift: Shift) => string | null
  onSelectSegment: (seg: number) => void
  onResetShifts: () => void
}) {
  const { frameWidth, segments, segmentIndex, model, round, currentIndex } = props
  const { focus, depth, canShift } = props
  const { onToggleFocus, onSetDepth, onApplyShift, onSelectSegment, onResetShifts } = props
  const segmentCount = segments.length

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
  const convWidth = Math.min(stageWidth(model.partitions.length) + 120, frameWidth)
  // the shift editor and log carry no prior/ω gutter, so they begin at the
  // stage's first column
  const convLeft = leftW - 5

  return (
    <div style={{ width: frameWidth }}>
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

      {canShift ? (
        <div style={{ width: convWidth - convLeft, marginLeft: convLeft, marginTop: '16px' }}>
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
        // reserves the shift editor's control-row height so the conversation
        // below holds still as the round moves off the terminal state
        <div
          style={{
            ...placeholderStyle,
            width: convWidth - convLeft,
            marginLeft: convLeft,
            display: 'flex',
            alignItems: 'center',
            minHeight: `${FONT.tiny * 1.4 + 6}px`,
            border: `1px dashed ${line}`,
            padding: '6px',
            marginTop: '16px',
            fontSize: `${FONT.small}px`,
          }}
        >
          who speaks next (later)
        </div>
      )}

      <div style={{ width: convWidth - convLeft, marginLeft: convLeft, marginTop: '8px' }}>
        <Conversation
          segments={segments}
          segmentIndex={segmentIndex}
          currentIndex={currentIndex}
        />
      </div>
    </div>
  )
}
