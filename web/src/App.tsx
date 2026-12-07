import { useState } from 'react'

import { EXAMPLES } from './examples'
import { useTrace } from './useEngine'
import { TopBar } from './components/TopBar'
import { LeftPanel } from './components/LeftPanel'
import { Scene } from './components/scene/Scene'
import { RightPanel } from './components/right-panel/RightPanel'
import { RawDump } from './components/RawDump'

// wires the trace to the ui. auto mode only: the trace is computed once per
// model and the ui just picks which round to show. any number of agents >= 1
function App() {
  const [selected, setSelected] = useState(EXAMPLES[0].name)
  const [roundIndex, setRoundIndex] = useState(0)

  const model = (EXAMPLES.find((e) => e.name === selected) ?? EXAMPLES[0]).model
  const { trace, calls, error } = useTrace(model)

  if (error) return <pre style={{ color: 'crimson' }}>{error}</pre>
  if (!trace) return <div>loading&hellip;</div>

  const roundCount = trace.rounds.length
  const clamp = (i: number) => Math.max(0, Math.min(roundCount - 1, i))
  // clamp on read too: after switching models the old roundIndex may overrun
  const index = clamp(roundIndex)
  const round = trace.rounds[index]

  return (
    <main style={{ fontFamily: 'ui-monospace, monospace', paddingBottom: '6rem' }}>
      <TopBar model={model} />

      {/* left panel flush under the top bar (so its border joins the bar's);
          the scene and right panel sit in a group that keeps the top gap */}
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: '32px' }}>
        <LeftPanel
          examples={EXAMPLES}
          selected={selected}
          onSelect={(name) => {
            setSelected(name)
            setRoundIndex(0)
          }}
        />

        <div
          style={{
            display: 'flex',
            flex: 1,
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            gap: '32px',
            paddingTop: '12px',
          }}
        >
          <Scene
            model={model}
            round={round}
            rounds={trace.rounds}
            currentIndex={index}
            agreed={trace.agreed}
          />

          <RawDump calls={calls} roundIndex={index} />

          <RightPanel
            rounds={trace.rounds}
            roundIndex={index}
            roundCount={roundCount}
            onFirst={() => setRoundIndex(0)}
            onPrev={() => setRoundIndex(clamp(index - 1))}
            onNext={() => setRoundIndex(clamp(index + 1))}
            onLast={() => setRoundIndex(roundCount - 1)}
          />
        </div>
      </div>
    </main>
  )
}

export default App
