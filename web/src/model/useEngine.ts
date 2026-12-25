import { useEffect, useState } from 'react'

import init, {
  Engine,
  evaluate as evaluateWasm,
  neighbors as neighborsWasm,
  run_json,
} from '../wasm/engine'
import type { Formula } from './formula'
import type { ModelInput } from './model'
import type { Segment, Shift } from './shift'
import type { Trace } from './trace'

// loads the wasm engine once, runs the whole dynamics for `model` with
// `run_json`, and returns the parsed trace. auto mode only: the trace is
// computed a single time and the ui just chooses which round to show
export function useTrace(model: ModelInput): {
  trace: Trace | null
  error: string | null
} {
  const [result, setResult] = useState<{ model: ModelInput; trace: Trace } | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    init()
      .then(() => setResult({ model, trace: JSON.parse(run_json(JSON.stringify(model))) as Trace }))
      .catch((e) => setError(String(e)))
  }, [model])

  // a stale trace may not fit the new model
  const fresh = result?.model === model ? result : null
  return { trace: fresh?.trace ?? null, error }
}

// the shifted model and the trace of the segment that runs on it
export interface ShiftResult extends Trace {
  model: ModelInput
}

// the engine entry points a segmented run needs. `resumeShifted` binds a fresh
// `Engine`, since one `Engine` wraps one immutable model
export interface EngineApi {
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
  neighbors(model) {
    return JSON.parse(neighborsWasm(JSON.stringify(model))) as string[][]
  },
  resumeShifted(model, prevPublicSet, shifts) {
    // a ground shift groups several edits into one segment; the grouping and
    // the carry of Sₜ live in the engine, so the whole batch runs on `model`
    return withEngine(model, (engine) => {
      const response = engine.resumeShifted(JSON.stringify(prevPublicSet), JSON.stringify(shifts))
      return JSON.parse(response) as ShiftResult
    })
  },
}

// where each formula holds in a segment's runs: per formula and round, the
// worlds. only once a trace is there, which means the engine has loaded
export function evaluate({ model, tree }: Segment, formulas: Formula[]): string[][][] {
  const json = evaluateWasm(JSON.stringify(model), JSON.stringify(tree), JSON.stringify(formulas))
  return JSON.parse(json) as string[][][]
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
