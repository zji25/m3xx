import { useRef, useState } from 'react'

import { accent, errorInk, ink, inkDim, inkFaint } from '../../theme/colors'
import type { ModelInput } from '../../model/model'
import type { TargetProfile } from '../../model/target'
import type { Flow } from '../../model/shift'
import { FONT, panelBox, selectedControl } from '../../theme/styles'
import type { FrameInfo } from '../../model/trace'
import { useKeyDown } from '../../lib/useKeys'
import { ShiftChart } from './ShiftChart'
import { AddWorldPopup, type AddDraft } from './AddWorldPopup'
import { RepriceForm } from './RepriceForm'
import { textButton } from './controls'

// the panel authors reprice only; drops and adds are made on the chart itself
export type ShiftKind = 'reprice'

// ground-shift editor, authored at a segment's terminal stable round (awareness
// / reverse bayesianism)
export function ShiftConsole(props: {
  model: ModelInput
  frames: FrameInfo[]
  width: number
  // one label list per world, in `model.worlds` order
  neighbors: string[][]
  onDrop: (label: string, flow: Flow, toward?: string) => string | null
  // how each fⱼ is entered when adding a world
  targetProfile: TargetProfile
  addLabel: string
  // add a world at mass m and f with the given flow, joining the given cell per
  // agent (null is a singleton)
  onAdd: (mass: string, target: string[], join: (string | null)[], flow: Flow) => string | null
  kind: ShiftKind | null
  onSelectKind: (kind: ShiftKind | null) => void
  reprice: string[]
  onChangeReprice: (index: number, value: string) => void
  onResetReprice: () => void
  onApply: () => void
  error: string | null
}) {
  const W = Math.max(props.width, 240)
  const {
    model,
    frames,
    neighbors,
    onDrop,
    targetProfile,
    addLabel,
    onAdd,
    kind,
    onSelectKind,
    reprice,
    onChangeReprice,
    onResetReprice,
    onApply,
    error,
  } = props

  // the inputs handle Enter themselves; this covers focus outside one, except on
  // a button or link, which Enter presses
  useKeyDown((e) => {
    if (e.key !== 'Enter' || kind === null) return false
    if (e.target instanceof Element && e.target.closest('button, a')) return false
    onApply()
    return true
  })

  const containerRef = useRef<HTMLDivElement>(null)
  const [add, setAdd] = useState<AddDraft | null>(null)
  const [addError, setAddError] = useState<string | null>(null)

  const cancelAdd = () => {
    setAdd(null)
    setAddError(null)
  }

  const commitAdd = () => {
    if (!add) return
    const err = onAdd(add.mass.trim(), add.target.map((t) => t.trim()), add.join, add.flow)
    if (err) setAddError(err)
    else cancelAdd()
  }

  return (
    // the box hugs the chart's own width, so the drop surface stays compact
    // rather than stretching across the column
    <div
      ref={containerRef}
      style={{
        ...panelBox,
        width: W,
        boxSizing: 'content-box',
        position: 'relative',
        borderColor: accent,
      }}
    >
      <div style={{ fontSize: `${FONT.small}px`, color: ink, marginBottom: '4px' }}>
        ground shift
      </div>
      <div style={{ fontSize: `${FONT.tiny}px`, color: inkDim, marginBottom: '6px' }}>
        right-click a world to spread (p renormalizes over the survivors); drag it onto its nearest
        by f to morph (its mass flows there, Sₜ follows); right-click empty space to add a
        world. &omega;* cannot be dropped
      </div>
      {/* the km class and its Sₜ consequence, so the carry reads off the edit
          rather than the gesture that made it */}
      <div style={{ fontSize: `${FONT.tiny}px`, color: inkFaint, marginBottom: '6px' }}>
        drop, add &middot; update, Sₜ carries &nbsp;|&nbsp; reprice &middot; revise, Sₜ
        resets to &Omega;
      </div>
      <ShiftChart
        model={model}
        frames={frames}
        width={W}
        neighbors={neighbors}
        onDrop={onDrop}
        boxRef={containerRef}
        staged={add}
        addLabel={addLabel}
        // a new world starts at mass 1/5, spread (born from everyone), each fⱼ
        // at its range's low, a singleton to every agent
        onStageAdd={(spot) => {
          setAdd({
            ...spot,
            mass: '1/5',
            flow: 'spread',
            target: targetProfile.coords.map((c) => c.range.loLabel),
            join: model.partitions.map(() => null),
          })
          setAddError(null)
        }}
        onCancelAdd={cancelAdd}
      />
      {add && (
        <AddWorldPopup
          draft={add}
          onChange={setAdd}
          model={model}
          targetProfile={targetProfile}
          addLabel={addLabel}
          onCommit={commitAdd}
          onDismiss={cancelAdd}
          error={addError}
        />
      )}

      {kind === 'reprice' && (
        <RepriceForm
          worlds={model.worlds}
          trueWorld={model.true_world}
          reprice={reprice}
          onChange={onChangeReprice}
          onReset={onResetReprice}
          onApply={onApply}
        />
      )}

      {error && (
        <div style={{ marginTop: '6px', fontSize: `${FONT.tiny}px`, color: errorInk }}>
          {error}
        </div>
      )}

      <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '8px' }}>
        <button
          type="button"
          onClick={() => onSelectKind(kind === 'reprice' ? null : 'reprice')}
          style={{ ...textButton, ...(kind === 'reprice' ? selectedControl('center') : {}) }}
        >
          reprice
        </button>
      </div>
    </div>
  )
}
