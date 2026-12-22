import { useEffect, useMemo, useState, type ReactNode } from 'react'

import { buildTargetProfile } from '../model/target'
import { EXAMPLES, exampleById } from '../model/examples'
import { errorInk, surface, surfaceRaised } from '../theme/colors'
import type { ModelInput } from '../model/model'
import { nextWorldLabel, type Flow, type Segment, type Shift } from '../model/shift'
import type { Navigate } from '../lib/useRoute'
import { useEngine, useTrace, type EngineCall, type ShiftResult } from '../model/useEngine'
import { ExamplePicker } from '../shell/ExamplePicker'
import { RunPosition } from '../shell/RunPosition'
import { StageColumn } from '../shell/StageColumn'
import { StageSwitcher } from '../shell/StageSwitcher'
import { TopBar } from '../shell/TopBar'
import { DepthControl } from '../lens/DepthControl'
import { PovPicker } from '../lens/PovPicker'
import { CellList } from '../ui/CellList'
import { FrameView } from '../ui/FrameView'
import { TargetTable } from '../ui/TargetTable'
import { ViewSwitch } from '../ui/ViewSwitch'
import { AxiomMatrix } from '../stages/setup/AxiomMatrix'
import { RunScene } from '../stages/run/RunScene'
import { focusRegress } from '../model/regress'
import { RunControls } from '../stages/run/RunControls'
import { ShiftConsole, type ShiftKind } from '../stages/shift/ShiftConsole'
import { ShiftLog } from '../stages/shift/ShiftLog'
import {
  LINK_KEY,
  canShiftAt,
  parseAgent,
  parseRunState,
  roundAxis,
  toRouteParams,
  withExample,
  withSegment,
  withRound,
  withStage,
  withToggleAgent,
  withDepth,
  withCoord,
  withView,
  loadSavedRunState,
  saveRunState,
  loadSavedShifts,
  saveShifts,
  type Stage,
  type View,
} from '../runState'

const shiftConsoleWidth = 425
const sideWidth = 584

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

// a ground shift's engine result paired with the edits that caused it
function toSegment(resumed: ShiftResult, batch: Shift[]): Segment {
  return {
    model: resumed.model,
    shifts: batch,
    rounds: resumed.rounds,
    agreed: resumed.agreed,
    frames: resumed.frames,
  }
}

// the segment chain, the engine calls behind each segment, and the error that
// cut the chain short, if any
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

  // a linked view is shown as asked; an empty one resumes the last, and a first
  // visit starts from the static model
  const hasParams = Object.keys(params).length > 0
  const saved = hasParams ? null : loadSavedRunState()
  const sourceParams = hasParams ? params : saved ? toRouteParams(saved) : { [LINK_KEY.stage]: 'setup' }

  const example = exampleById(sourceParams[LINK_KEY.ex])
  const { trace, calls: baseCalls, error: traceError } = useTrace(example.model)
  const { engine, error: engineError } = useEngine()

  // authored ground shifts for the current example
  const [shiftLog, setShiftLog] = useState<{ ex: string; shifts: Shift[][] }>(() => ({
    ex: example.id,
    shifts: loadSavedShifts(example.id),
  }))

  // the reprice in progress, null until one starts
  const [rawDraft, setRawDraft] = useState<ShiftDraft | null>(null)

  const [dumpOpen, setDumpOpen] = useState(false)

  const activeShifts = useMemo(
    () => (shiftLog.ex === example.id ? shiftLog.shifts : loadSavedShifts(example.id)),
    [shiftLog, example.id],
  )

  // a commit stashes its already-run chain here, keyed by the shifts it covers,
  // so no batch runs twice
  const [committed, setCommitted] = useState<{ shifts: Shift[][]; value: Built } | null>(null)

  // segment 0 plus each authored ground shift, replayed through the engine on a
  // fresh load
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

  // null only until the segments are ready
  const state = built ? parseRunState(sourceParams, built.segments) : null
  const routeParams = state ? toRouteParams(state) : null

  // the model a ground shift could edit from here, or null when none can start
  const shiftModel = useMemo(() => {
    if (!engine || !built || !state) return null
    const { seg, round } = state
    return canShiftAt(built.segments, seg, round) ? built.segments[seg].model : null
  }, [engine, built, state])

  // the counterpart links the drop chart draws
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

  // moving the shared ground is god's alone, so the shift stage sets the lens
  // aside; the other stages pick it up again
  const focus =
    state?.stage === 'shift'
      ? null
      : parseAgent(sourceParams[LINK_KEY.agent], example.model.partitions.length)

  // the bar's summary is the picked preset, not a recomputed trace
  const topBar = (controls?: ReactNode) => (
    <TopBar
      page="run"
      model={example.model}
      coords={example.coords}
      focus={focus}
    >
      {controls}
    </TopBar>
  )

  if (error) {
    return (
      <>
        {topBar()}
        <pre style={{ color: errorInk }}>{error}</pre>
      </>
    )
  }
  if (!built || !state) {
    return (
      <>
        {topBar()}
        <div>loading&hellip;</div>
      </>
    )
  }

  const { segments, calls } = built
  const { stage } = state
  const segment = segments[state.seg]
  const targetProfile = buildTargetProfile(segment.model, example.coords)
  const round = segment.rounds[state.round]
  const canShift = shiftModel !== null
  // the grid belongs to the run
  const setupView = state.view === 'grid' ? 'graph' : state.view
  // read once, so the rail, the graph and the grid light the same worlds
  const regress =
    focus === null
      ? null
      : focusRegress(segment.model, segment.frames, round, focus, state.depth)

  // flatten segments onto one continuous round axis for the rail and charts
  const axis = roundAxis(segments.map((s) => s.rounds.length))
  const allRounds = segments.flatMap((s) => s.rounds)
  const globalRoundIndex = axis.indexOf(state.seg, state.round)

  // a new example starts with no shifts
  const selectExample = (name: string) => {
    const next = EXAMPLES.find((e) => e.name === name) ?? EXAMPLES[0]
    saveShifts(next.id, [])
    setShiftLog({ ex: next.id, shifts: [] })
    navigate('/', toRouteParams(withExample(state, next)))
  }

  const selectStage = (next: Stage) => {
    navigate('/', toRouteParams(withStage(state, next, segments)))
  }

  const selectGlobalRound = (globalIdx: number) => {
    const { seg, round: withinSeg } = axis.locate(globalIdx)
    const next =
      seg === state.seg
        ? withRound(state, withinSeg, segments)
        : withSegment(state, seg, segments, withinSeg)
    navigate('/', toRouteParams(next), { replace: true })
  }

  const stepRound = (delta: number) => {
    const next = globalRoundIndex + delta
    if (next >= 0 && next < axis.total) selectGlobalRound(next)
  }

  // click or number-key an agent: enter, switch, or leave the perspective lens
  const toggleFocus = (a: number) => {
    navigate('/', toRouteParams(withToggleAgent(state, a, round)), { replace: true })
  }

  const setDepth = (d: number) => {
    navigate('/', toRouteParams(withDepth(state, d, round)), { replace: true })
  }

  const selectCoord = (c: number) => {
    navigate('/', toRouteParams(withCoord(state, c, segment.model)), { replace: true })
  }

  const selectView = (v: View) => {
    navigate('/', toRouteParams(withView(state, v)), { replace: true })
  }

  // validate and append the segment a ground-shift batch produces, then jump
  // into it: a reprice lands on round 0 (Sₜ resets to Ω), a drop or add on the
  // new terminal round so the chart stays live for the next edit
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

  // a morph drag carries the counterpart it landed on as `toward`
  const dropWorld = (label: string, flow: Flow, toward?: string): string | null =>
    commitShift([{ kind: 'dropWorld', label, flow, ...(toward ? { toward } : {}) }], 'terminal')

  // undo the shift that produced segment `seg` and every shift after it, so the
  // run falls back to segment `seg - 1`. `seg = 1` drops all shifts
  const resetShiftsFrom = (seg: number) => {
    const kept = activeShifts.slice(0, seg - 1)
    saveShifts(example.id, kept)
    setShiftLog({ ex: example.id, shifts: kept })
    const nextSegments = segments.slice(0, seg)
    // land on the previous segment's terminal round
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

  return (
    // the top bar over one row: the example picker, then the open stage's two
    // columns, each under its part of the lens: how deep on the left, whose
    // eyes on the right
    <>
      {topBar(
        <>
          <StageSwitcher
            stage={stage}
            canShift={canShift}
            segments={segments}
            onSelect={selectStage}
          />
          {/* stepping off the last round would close the shift stage */}
          <RunPosition
            segments={segments}
            seg={state.seg}
            round={state.round}
            onStep={stage === 'shift' ? null : stepRound}
          />
        </>,
      )}
      <div style={{ flex: 1, minHeight: 0, minWidth: 0, display: 'flex', alignItems: 'stretch' }}>
        <div style={{ flexShrink: 0, alignSelf: 'flex-start' }}>
          <ExamplePicker
            examples={EXAMPLES}
            selected={example.name}
            onSelect={selectExample}
          />
        </div>

        <div style={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'stretch' }}>
          <StageColumn
            head={
              focus !== null &&
              regress !== null && (
                <DepthControl
                  focus={focus}
                  setDepth={setDepth}
                  numAgents={model.partitions.length}
                  round={round}
                  regress={regress}
                />
              )
            }
            inset={32}
            background={surfaceRaised}
            bodyKey={stage}
            fill={stage === 'setup'}
            style={{ flex: 1, minWidth: '33%' }}
          >
            {stage === 'setup' && (
              <>
                <ViewSwitch view={setupView} frames={segment.frames} onSelect={selectView} />
                <FrameView
                  model={model}
                  frames={segment.frames}
                  shown={setupView === 'graph' ? null : setupView}
                  round={round}
                  targetProfile={targetProfile}
                  coord={state.coord}
                  focus={focus}
                  regress={regress}
                />
              </>
            )}
            {stage === 'run' && (
              <RunScene
                segments={segments}
                segmentIndex={state.seg}
                model={model}
                frames={segment.frames}
                targetProfile={targetProfile}
                coords={example.coords}
                round={round}
                currentIndex={state.round}
                focus={focus}
                regress={regress}
                coord={state.coord}
                view={state.view}
                onSelectView={selectView}
              />
            )}
            {stage === 'shift' && neighbors && (
              <ShiftConsole
                model={model}
                frames={segment.frames}
                width={shiftConsoleWidth}
                neighbors={neighbors}
                onDrop={dropWorld}
                targetProfile={targetProfile}
                addLabel={addedLabel}
                onAdd={addWorldFromChart}
                kind={draft.kind}
                onSelectKind={selectShiftKind}
                reprice={draft.reprice}
                onChangeReprice={(i, val) =>
                  setRawDraft({
                    ...draft,
                    reprice: draft.reprice.map((v, idx) => (idx === i ? val : v)),
                    error: null,
                  })
                }
                onResetReprice={() =>
                  setRawDraft({ ...draft, reprice: [...model.prior], error: null })
                }
                onApply={applyDraft}
                error={draft.error}
              />
            )}
          </StageColumn>

          <StageColumn
            head={
              stage !== 'shift' && (
                <PovPicker
                  numAgents={model.partitions.length}
                  focus={focus}
                  onToggleFocus={toggleFocus}
                />
              )
            }
            inset={12}
            background={surface}
            // setup and run share the target table and the cell list, so the
            // scroll carries over
            bodyKey={stage === 'shift' ? 'shift' : 'table'}
            style={{ flex: `0 1 ${sideWidth}px` }}
          >
            {stage === 'setup' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <AxiomMatrix frames={segment.frames} focus={focus} />
                <TargetTable
                  model={model}
                  round={round}
                  targetProfile={targetProfile}
                  coord={state.coord}
                  focus={focus}
                  onSelectCoord={selectCoord}
                />
                <CellList
                  model={model}
                  frames={segment.frames}
                  round={round}
                  rounds={segment.rounds}
                  coord={state.coord}
                  focus={focus}
                />
              </div>
            )}
            {stage === 'run' && (
              <RunControls
                model={model}
                frames={segment.frames}
                round={round}
                rounds={allRounds}
                segmentRounds={segment.rounds}
                roundIndex={globalRoundIndex}
                axis={axis}
                numAgents={model.partitions.length}
                targetProfile={targetProfile}
                coord={state.coord}
                onSelectCoord={selectCoord}
                segmentRoundIndex={state.round}
                calls={calls[state.seg]}
                onSelect={selectGlobalRound}
                focus={focus}
                dumpOpen={dumpOpen}
                onToggleDump={setDumpOpen}
              />
            )}
            {stage === 'shift' && (
              <ShiftLog
                segments={segments}
                onResetShiftsFrom={resetShiftsFrom}
                onRevertAll={revertAll}
              />
            )}
          </StageColumn>
        </div>
      </div>
    </>
  )
}
