import { useState } from 'react'

import { EXAMPLE_A, EXAMPLE_A_NAME } from './model'
import { useTrace } from './useEngine'
import { TopBar } from './components/TopBar'
import { WorldView } from './components/WorldView'
import { AgentPanel } from './components/AgentPanel'
import { Conversation } from './components/Conversation'
import { Timeline } from './components/Timeline'

// v1 layout: top bar, then the stage (agent 1 panel, the
// bipartite world view, agent 2 panel), then the conversation, then the
// reserved "who speaks next" slot (empty in v1), then the timeline and chart.
// auto mode only: the trace is computed once and the ui chooses which round
// to show
function App() {
  const { trace, error } = useTrace(EXAMPLE_A)
  const [roundIndex, setRoundIndex] = useState(0)
  const [mode, setMode] = useState<'auto' | 'manual'>('auto')

  if (error) return <pre style={{ color: 'crimson' }}>{error}</pre>
  if (!trace) return <div>loading&hellip;</div>

  const roundCount = trace.rounds.length
  const clamp = (i: number) => Math.max(0, Math.min(roundCount - 1, i))
  const round = trace.rounds[roundIndex]

  return (
    <main style={{ fontFamily: 'ui-monospace, monospace' }}>
      <TopBar
        modelName={EXAMPLE_A_NAME}
        model={EXAMPLE_A}
        mode={mode}
        onMode={setMode}
        roundIndex={roundIndex}
        roundCount={roundCount}
        onFirst={() => setRoundIndex(0)}
        onPrev={() => setRoundIndex((i) => clamp(i - 1))}
        onNext={() => setRoundIndex((i) => clamp(i + 1))}
        onLast={() => setRoundIndex(roundCount - 1)}
      />

      {/* stage: three columns */}
      <div style={{ display: 'flex', alignItems: 'flex-start' }}>
        <AgentPanel model={EXAMPLE_A} round={round} agent={0} />
        <WorldView model={EXAMPLE_A} round={round} />
        <AgentPanel model={EXAMPLE_A} round={round} agent={1} />
      </div>

      <Conversation
        model={EXAMPLE_A}
        rounds={trace.rounds}
        currentIndex={roundIndex}
        agreed={trace.agreed}
      />

      {/* reserved slot: the "who speaks next" menu is v1-out-of-scope, kept
          empty and disabled so the layout does not shift when it arrives */}
      <div style={{ border: '1px dashed', padding: '4px', opacity: 0.5 }}>
        who speaks next (coming later)
      </div>

      <Timeline
        rounds={trace.rounds}
        roundIndex={roundIndex}
        onPick={(i) => setRoundIndex(clamp(i))}
      />
    </main>
  )
}

export default App
