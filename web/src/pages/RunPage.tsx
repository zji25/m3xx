import { EXAMPLES, exampleById, clampRound } from '../examples'
import type { Navigate } from '../useRoute'
import { useTrace } from '../useEngine'
import { LeftPanel } from '../components/LeftPanel'
import { Scene } from '../components/scene/Scene'
import { RightPanel } from '../components/right-panel/RightPanel'

// one run of the announce-and-revise dynamics: the example picker, the stage,
// and the round controls. auto mode only: the trace is computed once per model
// and the ui just picks which round to show
export function RunPage(props: {
  params: Record<string, string>
  navigate: Navigate
}) {
  const { params, navigate } = props

  const example = exampleById(params.ex)
  const { trace, calls, error } = useTrace(example.model)

  if (error) return <pre style={{ color: 'crimson' }}>{error}</pre>
  if (!trace) return <div>loading&hellip;</div>

  const roundCount = trace.rounds.length
  // a stale round may overrun the trace
  const index = clampRound(Number(params.round), roundCount)
  const round = trace.rounds[index]

  // a new example starts at the first round
  const selectExample = (name: string) => {
    const next = EXAMPLES.find((e) => e.name === name) ?? EXAMPLES[0]
    navigate('/', { ex: next.id, round: '0' })
  }

  const selectRound = (r: number) => {
    const next = clampRound(r, roundCount)
    navigate('/', { ex: example.id, round: String(next) }, { replace: true })
  }

  return (
    // left panel flush under the top bar (so its border joins the bar's); the
    // scene and right panel sit in a group that keeps the top gap
    <div style={{ display: 'flex', alignItems: 'flex-start', gap: '32px' }}>
      <LeftPanel
        examples={EXAMPLES}
        selected={example.name}
        onSelect={selectExample}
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
          model={example.model}
          round={round}
          rounds={trace.rounds}
          currentIndex={index}
          agreed={trace.agreed}
        />

        <RightPanel
          rounds={trace.rounds}
          roundIndex={index}
          calls={calls}
          onSelect={selectRound}
        />
      </div>
    </div>
  )
}
