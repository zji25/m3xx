import { useEffect } from 'react'

import { EXAMPLES, exampleById } from '../examples'
import type { Navigate } from '../useRoute'
import { useTrace } from '../useEngine'
import { LeftPanel } from '../components/LeftPanel'
import { Scene } from '../components/scene/Scene'
import { headerH } from '../components/scene/world-view/layout'
import { RightPanel } from '../components/right-panel/RightPanel'
import {
  parseRunState,
  toRouteParams,
  withExample,
  withRound,
  withToggleAgent,
  withDepth,
  loadSavedRunState,
  saveRunState,
} from '../runState'

// one run of the announce-and-revise dynamics: the example picker, the stage,
// and the round controls. auto mode only: the trace is computed once per model
// and the ui just picks which round to show
export function RunPage(props: {
  params: Record<string, string>
  navigate: Navigate
}) {
  const { params, navigate } = props

  // a shared or linked view is shown as asked; an empty one resumes the last
  const hasParams = Object.keys(params).length > 0
  const saved = hasParams ? null : loadSavedRunState()
  const sourceParams = hasParams ? params : saved ? toRouteParams(saved) : {}

  const example = exampleById(sourceParams.ex)
  const { trace, calls, error } = useTrace(example.model)

  // the run view this page shows, null only until the trace is ready
  const state = trace ? parseRunState(sourceParams, trace, example.model) : null
  const routeParams = state ? toRouteParams(state) : null

  // a resumed view becomes shareable again
  useEffect(() => {
    if (!hasParams && routeParams) navigate('/', routeParams, { replace: true })
  }, [hasParams, routeParams, navigate])

  // remember this view, so the next empty visit resumes it
  useEffect(() => {
    if (state) saveRunState(state)
  }, [state])

  if (error) return <pre style={{ color: 'crimson' }}>{error}</pre>
  if (!trace || !state) return <div>loading&hellip;</div>

  const roundCount = trace.rounds.length
  const round = trace.rounds[state.round]

  // a new example starts at the first round
  const selectExample = (name: string) => {
    const next = EXAMPLES.find((e) => e.name === name) ?? EXAMPLES[0]
    navigate('/', toRouteParams(withExample(state, next)))
  }

  const selectRound = (r: number) => {
    navigate('/', toRouteParams(withRound(state, r, roundCount, trace)), { replace: true })
  }

  // click or number-key an agent: enter, switch, or leave the perspective lens
  const toggleFocus = (a: number) => {
    navigate('/', toRouteParams(withToggleAgent(state, a, round)), { replace: true })
  }

  // step the lens depth of the focused agent's knowledge regress
  const setDepth = (d: number) => {
    navigate('/', toRouteParams(withDepth(state, d, round)), { replace: true })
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
          currentIndex={state.round}
          agreed={trace.agreed}
          focus={state.agent}
          depth={state.depth}
          onToggleFocus={toggleFocus}
          onSetDepth={setDepth}
        />

        <div style={{ marginTop: headerH }}>
          <RightPanel
            rounds={trace.rounds}
            roundIndex={state.round}
            calls={calls}
            onSelect={selectRound}
          />
        </div>
      </div>
    </div>
  )
}
