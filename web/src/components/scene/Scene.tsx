import { useMemo, useState } from 'react'

import type { ModelInput } from '../../model'
import { nextWorldLabel, type Segment, type Shift } from '../../shift'
import type { Round } from '../../trace'
import { FONT, panelBox, placeholderStyle } from '../../styles'
import { WorldView } from './world-view/WorldView'
import type { GodViewShiftEdit } from './world-view/GodView'
import { leftW, stageWidth } from './world-view/layout'
import { Conversation } from './Conversation'
import { ShiftPanel, type AddWorldDraft, type ShiftKind } from './ShiftPanel'
import { useKeyDown } from '../../useKeys'

interface ShiftDraft {
  model: ModelInput
  kind: ShiftKind | null
  dropTarget: string | null
  reprice: string[]
  add: AddWorldDraft
  error: string | null
}

function emptyDraft(model: ModelInput, addedLabel: string): ShiftDraft {
  return {
    model,
    kind: null,
    dropTarget: null,
    reprice: [...model.prior],
    add: {
      label: addedLabel,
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
  onResetShiftsFrom: (seg: number) => void
  onRevertAll: () => void
}) {
  const { frameWidth, segments, segmentIndex, model, round, currentIndex } = props
  const { focus, depth, canShift } = props
  const { onToggleFocus, onSetDepth, onApplyShift } = props
  const { onResetShiftsFrom, onRevertAll } = props

  const addedLabel = useMemo(
    () => nextWorldLabel(segments.flatMap((s) => s.model.worlds)),
    [segments],
  )

  const [rawDraft, setRawDraft] = useState<ShiftDraft>(() => emptyDraft(model, addedLabel))
  // a draft belongs to one model and only lives while at a terminal state
  const draft =
    canShift && rawDraft.model === model ? rawDraft : emptyDraft(model, addedLabel)

  const selectShiftKind = (next: ShiftKind | null) => {
    const base = emptyDraft(model, addedLabel)
    setRawDraft({ ...base, kind: next })
  }

  // the right rail's ✕ stages a world as the drop target (clicking the staged
  // one again clears it); apply in the panel commits it to the next segment
  const stageDrop = (world: string) =>
    setRawDraft(
      draft.kind === 'dropWorld' && draft.dropTarget === world
        ? emptyDraft(model, addedLabel)
        : { ...emptyDraft(model, addedLabel), kind: 'dropWorld', dropTarget: world },
    )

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
        // new worlds stay outside A (f = 0) while every example is binary
        target: '0',
        join: draft.add.join,
      }
    }
    if (!shift) return
    const err = onApplyShift(shift)
    setRawDraft(err ? { ...draft, error: err } : emptyDraft(model, addedLabel))
  }

  // Enter applies the staged shift. in a form field (reprice / add inputs) the
  // field's own Enter handler covers it, so this catches the drop case where
  // focus sits outside any input
  useKeyDown((e) => {
    if (e.key !== 'Enter' || !canShift || draft.kind === null) return false
    applyShift()
    return true
  })

  const shiftEdit: GodViewShiftEdit =
    canShift && draft.kind === 'reprice'
      ? {
          kind: 'reprice',
          values: draft.reprice,
          onChange: (i, val) =>
            setRawDraft({
              ...draft,
              reprice: draft.reprice.map((v, idx) => (idx === i ? val : v)),
              error: null,
            }),
          onApply: applyShift,
        }
      : null

  // a little wider than the stage, so its long lines wrap rather than stretch
  const convWidth = Math.min(stageWidth(model.partitions.length) + 120, frameWidth)
  // the shift editor and log carry no prior/ω gutter, so they begin at the
  // stage's first column
  const convLeft = leftW - 5

  return (
    <div style={{ width: frameWidth }}>
      <WorldView
        model={model}
        round={round}
        focus={focus}
        depth={depth}
        shiftEdit={shiftEdit}
        dropRail={
          canShift
            ? { target: draft.kind === 'dropWorld' ? draft.dropTarget : null, onDrop: stageDrop }
            : null
        }
        onToggleFocus={onToggleFocus}
        onSetDepth={onSetDepth}
      />

      <div style={{ width: convWidth - convLeft, marginLeft: convLeft }}>
        {canShift ? (
          <div style={{ marginTop: '16px' }}>
            <ShiftPanel
              model={model}
              kind={draft.kind}
              onSelectKind={selectShiftKind}
              dropTarget={draft.dropTarget}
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
              ...panelBox,
              borderStyle: 'dashed',
              marginTop: '16px',
              display: 'flex',
              alignItems: 'center',
              minHeight: `${FONT.tiny * 1.4 + 6}px`,
            }}
          >
            who speaks next (tbd)
          </div>
        )}

        <div style={{ marginTop: '8px' }}>
          <Conversation
            segments={segments}
            segmentIndex={segmentIndex}
            currentIndex={currentIndex}
            onResetShiftsFrom={onResetShiftsFrom}
            onRevertAll={onRevertAll}
          />
        </div>
      </div>
    </div>
  )
}
