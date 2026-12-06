import { useEffect, useState } from 'react'

import init, { run_json } from './wasm/engine'
import type { ModelInput } from './model'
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
      .then(() => {
        const json = run_json(JSON.stringify(model))
        setResult({ model, trace: JSON.parse(json) as Trace })
      })
      .catch((e) => setError(String(e)))
  }, [model])

  // a stale trace may not fit the new model
  return { trace: result?.model === model ? result.trace : null, error }
}
