import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from 'react'

import { buildTargetProfile } from '../model/target'
import { EXAMPLES, exampleById } from '../model/examples'
import { errorInk, line, surface, surfaceRaised } from '../lib/colors'
import type { ModelInput } from '../model/model'
import { nextWorldLabel, type Flow, type Segment, type Shift } from '../model/shift'
import type { Navigate } from '../lib/useRoute'
import { useEngine, useTrace, type EngineCall, type ShiftResult } from '../model/useEngine'
import { ExamplePicker } from '../components/ExamplePicker'
import { bottomSpace } from '../styles'
import { Scene } from '../components/scene/Scene'
import type { ShiftKind } from '../components/controls/ShiftConsole'
import { leftW, stageWidth } from '../components/scene/world-view/layout'
import { Controls, controlsPad } from '../components/controls/Controls'
import {
  parseRunState,
  roundAxis,
  toRouteParams,
  withExample,
  withSegment,
  withRound,
  withToggleAgent,
  withDepth,
  withCoord,
  loadSavedRunState,
  saveRunState,
  loadSavedShifts,
  saveShifts,
} from '../runState'

function ScrollColumn(props: { style?: CSSProperties; children: ReactNode }) {
  return (
    <div
      style={{
        flex: 1,
        minWidth: 0,
        minHeight: 0,
        overflow: 'auto',
        boxSizing: 'border-box',
        ...props.style,
      }}
    >
      {props.children}
      <div style={{ height: bottomSpace }} />
    </div>
  )
}

interface ShiftDraft {
  model: ModelInput
  kind: ShiftKind | null
  // one exact p(ω) per world, typed in god's view and submitted verbatim
  reprice: string[]
  error: string | null
}

function emptyDraft(model: ModelInput): ShiftDraft {
  return {
    model,
    kind: null,
    reprice: [...model.prior],
    error: null,
  }
}

// the run segment a resumed ground shift produced: the engine's result paired
// with the batch of edits that caused it
function toSegment(resumed: ShiftResult, batch: Shift[]): Segment {
  return {
    model: resumed.model,
    shifts: batch,
    rounds: resumed.rounds,
    agreed: resumed.agreed,
    frames: resumed.frames,
  }
}

// the built segment chain and the engine calls behind each segment, with the
// error that cut a shift chain short, if any
interface Built {
  segments: Segment[]
  calls: EngineCall[][]
  error: string | null
}

// one run of the announce-and-revise dynamics, extended by ground shifts into
// a sequence of segments. segment 0 runs via `run_json`; each shift appends a
// segment via `resumeShifted`
export function RunPage(props: {
  params: Record<string, string>
  navigate: Navigate
}) {
  const { params, navigate } = props

  // a shared or linked view is shown as asked; an empty one resumes the last
  const hasParams = Object.keys(params).length > 0
  const saved = hasParams ? null : loadSavedRunState()
  const sourceParams = hasParams ? params : saved ? toRouteParams(saved) : {}

  const example = exampleById(sourceParams.ex)
  const { trace, calls: baseCalls, error: traceError } = useTrace(example.model)
  const { engine, error: engineError } = useEngine()

  // authored ground shifts for the current example, replayed on reload to
  // rebuild the later segments
  const [shiftLog, setShiftLog] = useState<{ ex: string; shifts: Shift[][] }>(() => ({
    ex: example.id,
    shifts: loadSavedShifts(example.id),
  }))

  // the reprice / add edit in progress, null until one starts
  const [rawDraft, setRawDraft] = useState<ShiftDraft | null>(null)

  const [dumpOpen, setDumpOpen] = useState(false)

  const activeShifts = useMemo(
    () => (shiftLog.ex === example.id ? shiftLog.shifts : loadSavedShifts(example.id)),
    [shiftLog, example.id],
  )

  // a commit stashes its already-run chain here, keyed by the shifts it covers
  const [committed, setCommitted] = useState<{ shifts: Shift[][]; value: Built } | null>(null)

  // rebuild the segment chain from segment 0 plus each authored ground shift.
  // a fresh load replays every shift through the engine; a commit hands its
  // already-run chain in here, so no batch runs twice
  const built = useMemo<Built | null>(() => {
    if (!trace) return null
    if (activeShifts.length > 0 && !engine) return null
    if (committed?.shifts === activeShifts) return committed.value
    const segments: Segment[] = [
      {
        model: example.model,
        shifts: [],
        rounds: trace.rounds,
        agreed: trace.agreed,
        frames: trace.frames,
      },
    ]
    const calls: EngineCall[][] = [baseCalls]
    let error: string | null = null
    if (engine) {
      for (const batch of activeShifts) {
        const prev = segments[segments.length - 1]
        const prevLast = prev.rounds[prev.rounds.length - 1]
        try {
          const resumed = engine.resumeShifted(prev.model, prevLast.public_set, batch)
          segments.push(toSegment(resumed, batch))
          calls.push([resumed.call])
        } catch (e) {
          error = String(e)
          break
        }
      }
    }
    return { segments, calls, error }
  }, [trace, baseCalls, engine, example.model, activeShifts, committed])

  // the run view this page shows, null only until the segments are ready
  const state = built ? parseRunState(sourceParams, built.segments) : null
  const routeParams = state ? toRouteParams(state) : null

  // the model a ground shift could edit from here: the terminal, stable round
  // of the last segment, or null when no shift is offered
  const shiftModel = useMemo(() => {
    if (!engine || !built || !state) return null
    const seg = built.segments[state.seg]
    const atLastSegment = state.seg === built.segments.length - 1
    const atSegmentEnd = state.round === seg.rounds.length - 1
    return atLastSegment && atSegmentEnd && seg.rounds[state.round].stable ? seg.model : null
  }, [engine, built, state])

  // the counterpart links the drop chart draws, recomputed only when the model
  // a shift could edit changes
  const neighbors = useMemo(
    () => (engine && shiftModel ? engine.neighbors(shiftModel) : null),
    [engine, shiftModel],
  )

  // a resumed view becomes shareable again
  useEffect(() => {
    if (!hasParams && routeParams) navigate('/', routeParams, { replace: true })
  }, [hasParams, routeParams, navigate])

  // remember this view, so the next empty visit resumes it
  useEffect(() => {
    if (state) saveRunState(state)
  }, [state])

  const error = traceError ?? engineError ?? built?.error
  if (error) return <pre style={{ color: errorInk }}>{error}</pre>
  if (!built || !state) return <div>loading&hellip;</div>

  const { segments, calls } = built
  const segment = segments[state.seg]
  const targetProfile = buildTargetProfile(segment.model, example.coords)
  const round = segment.rounds[state.round]
  const canShift = shiftModel !== null

  // flatten segments onto one continuous round axis for the rail and charts
  const axis = roundAxis(segments.map((s) => s.rounds.length))
  const allRounds = segments.flatMap((s) => s.rounds)
  const globalRoundIndex = axis.indexOf(state.seg, state.round)

  // a new example starts at segment 0, round 0 with no shifts
  const selectExample = (name: string) => {
    const next = EXAMPLES.find((e) => e.name === name) ?? EXAMPLES[0]
    saveShifts(next.id, [])
    setShiftLog({ ex: next.id, shifts: [] })
    navigate('/', toRouteParams(withExample(state, next)))
  }

  const selectGlobalRound = (globalIdx: number) => {
    const { seg, round: withinSeg } = axis.locate(globalIdx)
    const next =
      seg === state.seg
        ? withRound(state, withinSeg, segment)
        : withSegment(state, seg, segments, withinSeg)
    navigate('/', toRouteParams(next), { replace: true })
  }

  // click or number-key an agent: enter, switch, or leave the perspective lens
  const toggleFocus = (a: number) => {
    navigate('/', toRouteParams(withToggleAgent(state, a, round)), { replace: true })
  }

  // step the lens depth of the focused agent's knowledge regress
  const setDepth = (d: number) => {
    navigate('/', toRouteParams(withDepth(state, d, round)), { replace: true })
  }

  // pick the coordinate of f the scene shows in depth
  const selectCoord = (c: number) => {
    navigate('/', toRouteParams(withCoord(state, c, segment.model)), { replace: true })
  }

  // validate and append the segment a ground-shift batch produces, then jump
  // into it: a reprice lands on round 0 (Sₜ resets to Ω), a drop or add on the
  // new terminal round so the chart stays live for the next edit. the engine
  // runs here once and hands the chain to `built` through `committed`
  const commitShift = (batch: Shift[], land: 'first' | 'terminal'): string | null => {
    if (!engine) return 'engine not ready'
    let resumed: ShiftResult
    try {
      resumed = engine.resumeShifted(segment.model, round.public_set, batch)
    } catch (e) {
      return String(e)
    }
    const nextSegment = toSegment(resumed, batch)
    const nextSegments = [...segments, nextSegment]
    const nextCalls = [...calls, [resumed.call]]
    const nextShifts = [...activeShifts, batch]
    setCommitted({
      shifts: nextShifts,
      value: { segments: nextSegments, calls: nextCalls, error: null },
    })
    saveShifts(example.id, nextShifts)
    setShiftLog({ ex: example.id, shifts: nextShifts })
    const landingRound = land === 'terminal' ? nextSegment.rounds.length - 1 : 0
    navigate('/', toRouteParams(withSegment(state, segments.length, nextSegments, landingRound)))
    return null
  }

  // drop a single world from the drop chart, staying on its terminal round. a
  // morph drag carries the counterpart it landed on as `toward`
  const dropWorld = (label: string, flow: Flow, toward?: string): string | null =>
    commitShift([{ kind: 'dropWorld', label, flow, ...(toward ? { toward } : {}) }], 'terminal')

  // undo the shift that produced segment `seg` and every shift after it, so the
  // run falls back to segment `seg - 1`. `seg = 1` drops all shifts
  const resetShiftsFrom = (seg: number) => {
    const kept = activeShifts.slice(0, seg - 1)
    saveShifts(example.id, kept)
    setShiftLog({ ex: example.id, shifts: kept })
    const nextSegments = segments.slice(0, seg)
    // land on the previous segment's terminal round, keeping its rounds
    const prev = nextSegments[seg - 1]
    navigate('/', toRouteParams(withSegment(state, seg - 1, nextSegments, prev.rounds.length - 1)))
  }

  // drop every shift and rewind segment 0 to round 0
  const revertAll = () => {
    saveShifts(example.id, [])
    setShiftLog({ ex: example.id, shifts: [] })
    navigate('/', toRouteParams(withSegment(state, 0, [segments[0]], 0)))
  }

  const model = segment.model
  const addedLabel = nextWorldLabel(segments.flatMap((s) => s.model.worlds))

  // add a world at the chosen mass, f and per-agent join, keeping the chart live
  const addWorldFromChart = (
    mass: string,
    target: string[],
    join: (string | null)[],
    flow: Flow,
  ): string | null =>
    commitShift(
      [{ kind: 'addWorld', label: addedLabel, mass, flow, target, join }],
      'terminal',
    )

  // a draft belongs to one model and only lives while at a terminal state
  const draft =
    canShift && rawDraft !== null && rawDraft.model === model
      ? rawDraft
      : emptyDraft(model)

  const selectShiftKind = (next: ShiftKind | null) => {
    setRawDraft({ ...emptyDraft(model), kind: next })
  }

  // author the reprice shift; drops and adds are authored in the drop chart and
  // applied on their own
  const applyDraft = () => {
    if (draft.kind !== 'reprice') return
    const prior: [string, string][] = model.worlds.map((w, i) => [
      w,
      (draft.reprice[i] ?? '').trim(),
    ])
    const err = commitShift([{ kind: 'reprice', prior }], 'first')
    setRawDraft(err ? { ...draft, error: err } : null)
  }

  // sized to the current scene's agent
  const frameWidth = stageWidth(model.partitions.length) + leftW

  return (
    // one row flush under the top bar: the example picker (its border joins
    // the bar's), then the scene and the right column, each scrolling on its own
    <div style={{ flex: 1, minHeight: 0, minWidth: 0, display: 'flex', alignItems: 'stretch' }}>
      <div style={{ flexShrink: 0, alignSelf: 'flex-start' }}>
        <ExamplePicker
          examples={EXAMPLES}
          selected={example.name}
          onSelect={selectExample}
        />
      </div>

      <ScrollColumn style={{ background: surfaceRaised, padding: '12px 32px 0' }}>
        <Scene
          frameWidth={frameWidth}
          segments={segments}
          segmentIndex={state.seg}
          model={model}
          frames={segment.frames}
          targetProfile={targetProfile}
          coords={example.coords}
          round={round}
          currentIndex={state.round}
          focus={state.agent}
          depth={state.depth}
          coord={state.coord}
          onToggleFocus={toggleFocus}
          onSetDepth={setDepth}
          onSelectCoord={selectCoord}
          onResetShiftsFrom={resetShiftsFrom}
          onRevertAll={revertAll}
        />
      </ScrollColumn>

      <ScrollColumn
        style={{ padding: `${controlsPad}px`, background: surface, borderLeft: `1px solid ${line}` }}
      >
        <Controls
          rounds={allRounds}
          roundIndex={globalRoundIndex}
          axis={axis}
          model={model}
          frames={segment.frames}
          targetProfile={targetProfile}
          coord={state.coord}
          onSelectCoord={selectCoord}
          segmentRoundIndex={state.round}
          calls={calls[state.seg]}
          onSelect={selectGlobalRound}
          focus={state.agent}
          dumpOpen={dumpOpen}
          onToggleDump={setDumpOpen}
          canShift={canShift}
          neighbors={neighbors}
          onDropWorld={dropWorld}
          addLabel={addedLabel}
          onAddWorld={addWorldFromChart}
          shiftConsole={{
            kind: draft.kind,
            onSelectKind: selectShiftKind,
            reprice: draft.reprice,
            onChangeReprice: (i, val) =>
              setRawDraft({
                ...draft,
                reprice: draft.reprice.map((v, idx) => (idx === i ? val : v)),
                error: null,
              }),
            onResetReprice: () => setRawDraft({ ...draft, reprice: [...model.prior], error: null }),
            onApply: applyDraft,
            error: draft.error,
          }}
        />
      </ScrollColumn>
    </div>
  )
}
