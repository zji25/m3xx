import { useState } from 'react'

import { EXAMPLES } from './examples'
import { useTrace } from './useEngine'
import { TopBar } from './components/TopBar'
import { WorldView } from './components/WorldView'
import { Conversation } from './components/Conversation'
import { RightPanel } from './components/right-panel/RightPanel'
import { placeholderStyle } from './styles'

// wires the trace to the ui. auto mode only: the trace is computed once per
// model and the ui just picks which round to show. any number of agents >= 2
function App() {
  const [selected, setSelected] = useState(EXAMPLES[0].name)
  const [roundIndex, setRoundIndex] = useState(0)
  const [mode, setMode] = useState<'auto' | 'manual'>('auto')

  const model = (EXAMPLES.find((e) => e.name === selected) ?? EXAMPLES[0]).model
  const { trace, error } = useTrace(model)

  if (error) return <pre style={{ color: 'crimson' }}>{error}</pre>
  if (!trace) return <div>loading&hellip;</div>

  const roundCount = trace.rounds.length
  const clamp = (i: number) => Math.max(0, Math.min(roundCount - 1, i))
  // clamp on read too: after switching models the old roundIndex may overrun
  const index = clamp(roundIndex)
  const round = trace.rounds[index]

  return (
    <main style={{ fontFamily: 'ui-monospace, monospace' }}>
      <TopBar
        examples={EXAMPLES}
        selected={selected}
        onSelect={(name) => {
          setSelected(name)
          setRoundIndex(0)
        }}
        model={model}
      />

      <div
        style={{
          display: 'flex',
          alignItems: 'flex-start',
          gap: '32px',
          paddingTop: '12px',
        }}
      >
        <div>
          <WorldView model={model} round={round} />

          <Conversation
            model={model}
            rounds={trace.rounds}
            currentIndex={index}
            agreed={trace.agreed}
          />

          {/* the "who speaks next" menu is out of scope for v1 */}
          <div
            style={{
              ...placeholderStyle(),
              border: '1px dashed',
              padding: '4px',
            }}
          >
            who speaks next (later)
          </div>
        </div>

        <RightPanel
          rounds={trace.rounds}
          roundIndex={index}
          roundCount={roundCount}
          mode={mode}
          onMode={setMode}
          onFirst={() => setRoundIndex(0)}
          onPrev={() => setRoundIndex(clamp(index - 1))}
          onNext={() => setRoundIndex(clamp(index + 1))}
          onLast={() => setRoundIndex(roundCount - 1)}
        />
      </div>
    </main>
  )
}

export default App
