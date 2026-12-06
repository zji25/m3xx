import { useState } from 'react'

import { EXAMPLES } from './examples'
import { useTrace } from './useEngine'
import { TopBar } from './components/TopBar'
import { WorldView } from './components/WorldView'
import { Conversation } from './components/Conversation'
import { Timeline } from './components/Timeline'
import { ConvergenceFunnel } from './components/ConvergenceFunnel'

// v1 layout: top bar, then the stage (the world view with
// each agent's readout merged into its own column), then the conversation,
// then the reserved "who speaks next" slot (empty in v1). the right column
// stacks the line chart over the convergence funnel. auto mode only: the
// trace is computed once per model and the ui chooses which round to show.
// works for any number of agents >= 2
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
        mode={mode}
        onMode={setMode}
        roundIndex={index}
        roundCount={roundCount}
        onFirst={() => setRoundIndex(0)}
        onPrev={() => setRoundIndex(clamp(index - 1))}
        onNext={() => setRoundIndex(clamp(index + 1))}
        onLast={() => setRoundIndex(roundCount - 1)}
      />

      {/* body: stage and conversation on the left, the posterior-by-round
          chart pushed to the top-right corner */}
      <div style={{ display: 'flex', alignItems: 'flex-start' }}>
        <div>
          {/* stage: the world view with each agent's readout per column */}
          <WorldView model={model} round={round} />

          <Conversation
            model={model}
            rounds={trace.rounds}
            currentIndex={index}
            agreed={trace.agreed}
          />

          {/* reserved slot: the "who speaks next" menu is v1-out-of-scope,
              kept empty and disabled so the layout does not shift later */}
          <div style={{ border: '1px dashed', padding: '4px', opacity: 0.5 }}>
            who speaks next (later)
          </div>
        </div>

        {/* right column: line chart over convergence funnel */}
        <div
          style={{
            marginLeft: 'auto',
            display: 'flex',
            flexDirection: 'column',
            gap: '12px',
          }}
        >
          <Timeline rounds={trace.rounds} roundIndex={index} />
          <ConvergenceFunnel rounds={trace.rounds} roundIndex={index} />
        </div>
      </div>
    </main>
  )
}

export default App
