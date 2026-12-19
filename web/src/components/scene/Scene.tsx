import { useMemo, useState } from 'react'

import type { ModelInput, TargetProfile } from '../../model/model'
import { nextWorldLabel, type Carry, type Segment, type Shift } from '../../model/shift'
import type { Round } from '../../model/trace'
import { FONT, panelBox, placeholderStyle } from '../../styles'
import { WorldView } from './world-view/WorldView'
import type { GodViewShiftEdit } from './world-view/GodView'
import { leftW, stageWidth } from './world-view/layout'
import { Conversation } from './Conversation'
import { DropChart } from './DropChart'
import { ShiftPanel, type AddWorldDraft, type ShiftKind } from './ShiftPanel'
import { useKeyDown } from '../../lib/useKeys'

interface ShiftDraft {
  model: ModelInput
  kind: ShiftKind | null
  reprice: string[]
  add: AddWorldDraft
  error: string | null
}

function emptyDraft(model: ModelInput, addedLabel: string): ShiftDraft {
  return {
    model,
    kind: null,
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
// - at a terminal state, the drop chart and the ground-shift editor; otherwise
//   the reserved "who speaks next" slot
// - the conversation log
export function Scene(props: {
  frameWidth: number
  segments: Segment[]
  segmentIndex: number
  model: ModelInput
  targetProfile: TargetProfile
  // read a [0, 1]-valued f as a degree of safety
  safety?: boolean
  round: Round
  currentIndex: number
  focus: number | null
  depth: number
  coord: number
  canShift: boolean
  // each world's nearest counterpart labels, for the drop chart's links
  neighbors: string[][] | null
  onToggleFocus: (a: number) => void
  onSetDepth: (d: number) => void
  onSelectCoord: (c: number) => void
  onApplyShift: (shifts: Shift[]) => string | null
  onDropWorld: (label: string, carry: Carry) => string | null
  onResetShiftsFrom: (seg: number) => void
  onRevertAll: () => void
}) {
  const { frameWidth, segments, segmentIndex, model, targetProfile, safety, round, currentIndex } =
    props
  const { focus, depth, coord, canShift, neighbors } = props
  const { onToggleFocus, onSetDepth, onSelectCoord, onApplyShift, onDropWorld } = props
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

  // author the ground shift. reprice and add stay single-edit; drops are
  // authored in the drop chart and applied on their own
  const applyShift = () => {
    let shifts: Shift[] = []
    if (draft.kind === 'reprice') {
      shifts = [
        {
          kind: 'reprice',
          prior: model.worlds.map((w, i) => [w, (draft.reprice[i] ?? '').trim()]),
        },
      ]
    } else if (draft.kind === 'addWorld') {
      shifts = [
        {
          kind: 'addWorld',
          label: draft.add.label.trim(),
          mass: draft.add.mass.trim(),
          // a provisional f = 0 on every coordinate for the added world;
          // choosing f per shift is the ground-shifts surface, not yet wired
          // here
          target: targetProfile.coords.map(() => '0'),
          join: draft.add.join,
        },
      ]
    }
    if (shifts.length === 0) return
    const err = onApplyShift(shifts)
    setRawDraft(err ? { ...draft, error: err } : emptyDraft(model, addedLabel))
  }

  // Enter applies the active reprice / add edit; their input fields have their
  // own Enter handler, so this is the fallback when focus sits outside one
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

  // a little wider than the stage so the log's long lines wrap rather than
  // stretch, capped at the frame. the drop chart, shift editor and conversation
  // fill this full width, from the stage's left edge
  const contentW = Math.min(stageWidth(model.partitions.length) + 120, frameWidth)

  return (
    <div style={{ width: frameWidth }}>
      <WorldView
        model={model}
        round={round}
        targetProfile={targetProfile}
        coord={coord}
        focus={focus}
        depth={depth}
        shiftEdit={shiftEdit}
        onToggleFocus={onToggleFocus}
        onSetDepth={onSetDepth}
        onSelectCoord={onSelectCoord}
      />

      <div style={{ width: contentW }}>
        {canShift ? (
          <div style={{ marginTop: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <DropChart
              model={model}
              width={contentW}
              neighbors={neighbors ?? model.worlds.map(() => [])}
              onDrop={onDropWorld}
            />
            <ShiftPanel
              model={model}
              kind={draft.kind}
              onSelectKind={selectShiftKind}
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
            safety={safety}
            // the prior/ω gutter width, so each announcement sits under its
            // column in the stage above
            columnInset={leftW - 5}
            onResetShiftsFrom={onResetShiftsFrom}
            onRevertAll={onRevertAll}
          />
        </div>
      </div>
    </div>
  )
}
