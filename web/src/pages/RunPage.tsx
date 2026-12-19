import { useEffect, useMemo, useState } from 'react'

import { buildTargetProfile } from '../model/model'
import { EXAMPLES, MAX_AGENTS, exampleById } from '../model/examples'
import { errorInk, surfaceRaised } from '../lib/colors'
import type { Carry, Segment, Shift } from '../model/shift'
import type { Navigate } from '../lib/useRoute'
import { useEngine, useTrace, type EngineCall } from '../model/useEngine'
import { LeftPanel } from '../components/LeftPanel'
import { Scene } from '../components/scene/Scene'
import { stageWidth } from '../components/scene/world-view/layout'
import { RightPanel } from '../components/right-panel/RightPanel'
import { RightDock, fitDockWidth } from '../components/right-panel/RightDock'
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
  loadDockWidth,
  saveDockWidth,
} from '../runState'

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

  // whether the right dock is open
  const [panelShown, setPanelShown] = useState(true)

  // the width the user pinned the dock to, or null to fit the funnels
  const [dockWidthOverride, setDockWidthOverride] = useState<number | null>(() =>
    loadDockWidth(),
  )
  const setDockWidth = (w: number) => {
    setDockWidthOverride(w)
    saveDockWidth(w)
  }
  const resetDockWidth = () => {
    setDockWidthOverride(null)
    saveDockWidth(null)
  }

  // whether the raw dump is expanded
  const [dumpOpen, setDumpOpen] = useState(false)

  const activeShifts = useMemo(
    () => (shiftLog.ex === example.id ? shiftLog.shifts : loadSavedShifts(example.id)),
    [shiftLog, example.id],
  )

  // rebuild the segment chain from segment 0 plus each authored ground shift
  const built = useMemo<{ segments: Segment[]; calls: EngineCall[][] } | null>(() => {
    if (!trace) return null
    if (activeShifts.length > 0 && !engine) return null
    const segments: Segment[] = [
      {
        model: example.model,
        shifts: [],
        rounds: trace.rounds,
        agreed: trace.agreed,
      },
    ]
    const calls: EngineCall[][] = [baseCalls]
    if (engine) {
      for (const batch of activeShifts) {
        const prev = segments[segments.length - 1]
        const prevLast = prev.rounds[prev.rounds.length - 1]
        try {
          const resumed = engine.resumeShifted(prev.model, prevLast.public_set, batch)
          segments.push({
            model: resumed.model,
            shifts: batch,
            rounds: resumed.rounds,
            agreed: resumed.agreed,
          })
          calls.push([resumed.call])
        } catch {
          break
        }
      }
    }
    return { segments, calls }
  }, [trace, baseCalls, engine, example.model, activeShifts])

  // the run view this page shows, null only until the segments are ready
  const state = built ? parseRunState(sourceParams, built.segments) : null
  const routeParams = state ? toRouteParams(state) : null

  // a resumed view becomes shareable again
  useEffect(() => {
    if (!hasParams && routeParams) navigate('/', routeParams, { replace: true })
  }, [hasParams, routeParams, navigate])

  // remember this view, so the next empty visit resumes it
  useEffect(() => {
    if (state) saveRunState(state)
  }, [state])

  const error = traceError ?? engineError
  if (error) return <pre style={{ color: errorInk }}>{error}</pre>
  if (!built || !state) return <div>loading&hellip;</div>

  const { segments, calls } = built
  const segment = segments[state.seg]
  const targetProfile = buildTargetProfile(segment.model, { safety: example.safety })
  const round = segment.rounds[state.round]
  const isLastSegment = state.seg === segments.length - 1
  const atSegmentEnd = state.round === segment.rounds.length - 1
  const canShift = !!engine && isLastSegment && atSegmentEnd && round.stable
  // the counterpart links the drop chart draws, only when it is shown
  const neighbors = canShift && engine ? engine.neighbors(segment.model) : null

  // flatten segments onto one continuous round axis for the rail and charts
  const axis = roundAxis(segments.map((s) => s.rounds.length))
  const allRounds = segments.flatMap((s) => s.rounds)
  const globalRoundIndex = axis.indexOf(state.seg, state.round)

  // a new example starts at segment 0, round 0 with no shifts, and the dock
  // snaps back to the width that fits the new example's funnels
  const selectExample = (name: string) => {
    const next = EXAMPLES.find((e) => e.name === name) ?? EXAMPLES[0]
    saveShifts(next.id, [])
    setShiftLog({ ex: next.id, shifts: [] })
    resetDockWidth()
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

  // validate and append the segment this ground shift produces, then jump to
  // its round 0
  const applyShift = (batch: Shift[]): string | null => {
    if (!engine) return 'engine not ready'
    try {
      const resumed = engine.resumeShifted(segment.model, round.public_set, batch)
      const nextSegment: Segment = {
        model: resumed.model,
        shifts: batch,
        rounds: resumed.rounds,
        agreed: resumed.agreed,
      }
      const nextSegments = [...segments, nextSegment]
      const nextShifts = [...activeShifts, batch]
      saveShifts(example.id, nextShifts)
      setShiftLog({ ex: example.id, shifts: nextShifts })
      navigate('/', toRouteParams(withSegment(state, segments.length, nextSegments, 0)))
      return null
    } catch (e) {
      return String(e)
    }
  }

  // drop a single world from the drop chart: append its segment and land on
  // that segment's terminal round, so the chart stays live for the next drop
  const dropWorld = (label: string, carry: Carry): string | null => {
    if (!engine) return 'engine not ready'
    try {
      const batch: Shift[] = [{ kind: 'dropWorld', label, carry }]
      const resumed = engine.resumeShifted(segment.model, round.public_set, batch)
      const nextSegment: Segment = {
        model: resumed.model,
        shifts: batch,
        rounds: resumed.rounds,
        agreed: resumed.agreed,
      }
      const nextSegments = [...segments, nextSegment]
      const nextShifts = [...activeShifts, batch]
      saveShifts(example.id, nextShifts)
      setShiftLog({ ex: example.id, shifts: nextShifts })
      navigate(
        '/',
        toRouteParams(
          withSegment(state, segments.length, nextSegments, nextSegment.rounds.length - 1),
        ),
      )
      return null
    } catch (e) {
      return String(e)
    }
  }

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

  // drop every shift and rewind segment 0 to round 0 — back to the very start
  const revertAll = () => {
    saveShifts(example.id, [])
    setShiftLog({ ex: example.id, shifts: [] })
    navigate('/', toRouteParams(withSegment(state, 0, [segments[0]], 0)))
  }

  // room for the widest preset, so the stage holds still across examples
  const frameWidth = stageWidth(MAX_AGENTS)

  // open wide enough for every coordinate's funnel, unless the user pinned width
  const dockW = dockWidthOverride ?? fitDockWidth(targetProfile.coords.length)

  return (
    // left panel flush under the top bar (so its border joins the bar's); the
    // scene fills the rest, with the right dock pinned full-height over it
    <div style={{ flex: 1, minHeight: 0, minWidth: 0, display: 'flex', alignItems: 'stretch' }}>
      <div style={{ flexShrink: 0, alignSelf: 'flex-start' }}>
        <LeftPanel
          examples={EXAMPLES}
          selected={example.name}
          onSelect={selectExample}
        />
      </div>

      {/* the dock floats over the scene's right, so a scene too wide to sit
          beside it scrolls behind it rather than shrinking */}
      <div style={{ position: 'relative', flex: 1, minWidth: 0, minHeight: 0 }}>
        <div
          style={{
            height: '100%',
            overflow: 'auto',
            background: surfaceRaised,
            paddingTop: '12px',
            paddingLeft: '32px',
            paddingRight: panelShown ? `${dockW + 32}px` : '32px',
            transition: 'padding-right 0.2s ease',
          }}
        >
          <Scene
            frameWidth={frameWidth}
            segments={segments}
            segmentIndex={state.seg}
            model={segment.model}
            targetProfile={targetProfile}
            safety={example.safety}
            round={round}
            currentIndex={state.round}
            focus={state.agent}
            depth={state.depth}
            coord={state.coord}
            canShift={canShift}
            neighbors={neighbors}
            onToggleFocus={toggleFocus}
            onSetDepth={setDepth}
            onSelectCoord={selectCoord}
            onApplyShift={applyShift}
            onDropWorld={dropWorld}
            onResetShiftsFrom={resetShiftsFrom}
            onRevertAll={revertAll}
          />
          <div style={{ height: '6rem' }} />
        </div>

        <RightDock
          shown={panelShown}
          width={dockW}
          onToggle={() => setPanelShown((v) => !v)}
          onResize={setDockWidth}
          onResetWidth={resetDockWidth}
        >
          <RightPanel
            rounds={allRounds}
            roundIndex={globalRoundIndex}
            axis={axis}
            model={segment.model}
            targetProfile={targetProfile}
            coord={state.coord}
            onSelectCoord={selectCoord}
            segmentRounds={segment.rounds}
            segmentRoundIndex={state.round}
            calls={calls[state.seg]}
            onSelect={selectGlobalRound}
            dumpOpen={dumpOpen}
            onToggleDump={setDumpOpen}
          />
        </RightDock>
      </div>
    </div>
  )
}
