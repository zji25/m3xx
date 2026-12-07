import { useEffect, useState } from 'react'

import init, { run_json } from './wasm/engine'
import type { ModelInput } from './model'
import type { Trace } from './trace'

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
