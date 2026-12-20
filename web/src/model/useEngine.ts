import { useEffect, useState } from 'react'

import init, {
  Engine,
  applyShift as applyShiftWasm,
  neighbors as neighborsWasm,
  run_json,
} from '../wasm/engine'
import type { ModelInput } from './model'
import type { Shift } from './shift'
import type { FrameInfo, Round, StateInput, Trace } from './trace'

// one engine call as made by the ui: the exported function name and the raw
// json it returned
export interface EngineCall {
  fn: string
  response: string
}

// loads the wasm engine once, runs the whole dynamics for `model` with
// `run_json`, and returns the parsed trace plus the raw calls behind it. auto
// mode only: the trace is computed a single time and the ui just chooses which
// round to show
export function useTrace(model: ModelInput): {
  trace: Trace | null
  calls: EngineCall[]
  error: string | null
} {
  const [result, setResult] = useState<{
    model: ModelInput
    trace: Trace
    calls: EngineCall[]
  } | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    init()
      .then(() => {
        const json = run_json(JSON.stringify(model))
        setResult({
          model,
          trace: JSON.parse(json) as Trace,
          calls: [{ fn: 'run_json', response: json }],
        })
      })
      .catch((e) => setError(String(e)))
  }, [model])

  // a stale trace may not fit the new model
  const fresh = result?.model === model ? result : null
  return { trace: fresh?.trace ?? null, calls: fresh?.calls ?? [], error }
}

// the shifted model and the rounds of the segment that runs on it
export interface ShiftResult {
  model: ModelInput
  rounds: Round[]
  agreed: boolean
  frames: FrameInfo[]
  call: EngineCall
}

// the engine entry points a segmented run needs. each call builds a fresh
// `Engine`, since one `Engine` wraps one immutable model
export interface EngineApi {
  // round 0 on `model`
  initial(model: ModelInput): Round
  // round-robin from `state`, starting with `firstSpeaker`; only the new rounds
  runFrom(model: ModelInput, state: StateInput, firstSpeaker: number): Round[]
  // the model `shift` produces from `model`
  applyShift(model: ModelInput, shift: Shift): ModelInput
  // each world's nearest counterpart(s) by d over f, in `worlds` order
  neighbors(model: ModelInput): string[][]
  // run the single segment a ground shift produces, carrying the terminal Sₜ
  // `prevPublicSet`
  resumeShifted(model: ModelInput, prevPublicSet: string[], shifts: Shift[]): ShiftResult
}

// bind an engine to one model, use it, then release its wasm memory
function withEngine<T>(model: ModelInput, call: (engine: Engine) => T): T {
  const engine = new Engine(JSON.stringify(model))
  try {
    return call(engine)
  } finally {
    engine.free()
  }
}

const api: EngineApi = {
  initial(model) {
    return withEngine(model, (engine) => JSON.parse(engine.initial()) as Round)
  },
  runFrom(model, state, firstSpeaker) {
    return withEngine(
      model,
      (engine) => JSON.parse(engine.runFrom(JSON.stringify(state), firstSpeaker)) as Round[],
    )
  },
  applyShift(model, shift) {
    return JSON.parse(applyShiftWasm(JSON.stringify(model), JSON.stringify(shift))) as ModelInput
  },
  neighbors(model) {
    return JSON.parse(neighborsWasm(JSON.stringify(model))) as string[][]
  },
  resumeShifted(model, prevPublicSet, shifts) {
    // a ground shift groups several edits into one segment, and the grouping
    // lives here, not in the engine: fold the earlier edits through the pure
    // `applyShift` transform, then let the engine apply the last edit and run
    // the segment (building round 0 on the carried Sₜ). the ui only batches
    // drops, whose carried Sₜ is the set minus the dropped world; a reprice or
    // add has model-level carry, so it isn't grouped yet
    const prefix = shifts.slice(0, -1)
    const last = shifts[shifts.length - 1]
    let midModel = model
    let midSet = prevPublicSet
    for (const edit of prefix) {
      if (edit.kind !== 'dropWorld') {
        throw new Error('batching a reprice or add is not supported yet')
      }
      midModel = JSON.parse(
        applyShiftWasm(JSON.stringify(midModel), JSON.stringify(edit)),
      ) as ModelInput
      midSet = midSet.filter((w) => w !== edit.label)
    }
    return withEngine(midModel, (engine) => {
      const response = engine.resumeShifted(JSON.stringify(midSet), JSON.stringify(last))
      const parsed = JSON.parse(response) as Omit<ShiftResult, 'call'>
      return { ...parsed, call: { fn: 'resumeShifted', response } }
    })
  },
}

// loads the wasm engine once, then hands back the `EngineApi` (null until
// ready). the resume-after-shift path; `useTrace` still drives the first segment
export function useEngine(): { engine: EngineApi | null; error: string | null } {
  const [ready, setReady] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    init()
      .then(() => setReady(true))
      .catch((e) => setError(String(e)))
  }, [])

  return { engine: ready ? api : null, error }
}
