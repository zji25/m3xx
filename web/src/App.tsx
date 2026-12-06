import { useEffect, useState } from 'react'
import init, { run_json } from './wasm/engine'

// example a from the engine tests: 9 worlds, two agents, event {3,4},
// true world 1. the engine runs the whole dynamics and returns the trace
const EXAMPLE_A = JSON.stringify({
  worlds: ['1', '2', '3', '4', '5', '6', '7', '8', '9'],
  prior: ['1/9', '1/9', '1/9', '1/9', '1/9', '1/9', '1/9', '1/9', '1/9'],
  partitions: [
    [['1', '2', '3'], ['4', '5', '6'], ['7', '8', '9']],
    [['1', '2', '3', '4'], ['5', '6', '7', '8'], ['9']],
  ],
  event: ['3', '4'],
  true_world: '1',
})

function App() {
  const [trace, setTrace] = useState<string>('loading…')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    init()
      .then(() => {
        const json = run_json(EXAMPLE_A)
        setTrace(JSON.stringify(JSON.parse(json), null, 2))
      })
      .catch((e) => setError(String(e)))
  }, [])

  return (
    <main style={{ padding: '1rem', fontFamily: 'ui-monospace, monospace' }}>
      <h1>m3xx</h1>
      {error ? (
        <pre style={{ color: 'crimson' }}>{error}</pre>
      ) : (
        <pre>{trace}</pre>
      )}
    </main>
  )
}

export default App
