import { asSet, type ModelInput } from '../model'

// top bar: app name, the model name and a one-line summary, the mode switch
// (auto / manual, manual disabled in v1) and the step controls. all plain
// for now; layout polish comes later
export function TopBar(props: {
  modelName: string
  model: ModelInput
  mode: 'auto' | 'manual'
  onMode: (mode: 'auto' | 'manual') => void
  roundIndex: number
  roundCount: number
  onFirst: () => void
  onPrev: () => void
  onNext: () => void
  onLast: () => void
}) {
  const {
    modelName,
    model,
    mode,
    onMode,
    roundIndex,
    roundCount,
    onFirst,
    onPrev,
    onNext,
    onLast,
  } = props

  const summary = `${modelName} \u00b7 E = ${asSet(model.event)} \u00b7 \u03c9* = ${model.true_world}`

  return (
    <div style={{ borderBottom: '1px solid', padding: '4px' }}>
      <b>m3xx</b>
      <span style={{ marginLeft: '12px' }}>{summary}</span>
      <span style={{ marginLeft: '12px' }}>
        mode:{' '}
        <label>
          <input
            type="radio"
            name="mode"
            checked={mode === 'auto'}
            onChange={() => onMode('auto')}
          />
          auto
        </label>{' '}
        <label>
          <input
            type="radio"
            name="mode"
            checked={mode === 'manual'}
            disabled
            onChange={() => onMode('manual')}
          />
          manual (later)
        </label>
      </span>
      <span style={{ marginLeft: '12px' }}>
        <button onClick={onFirst} disabled={roundIndex === 0}>
          |&lt;
        </button>
        <button onClick={onPrev} disabled={roundIndex === 0}>
          &lt;
        </button>
        <span style={{ margin: '0 6px' }}>
          round {roundIndex} / {roundCount - 1}
        </span>
        <button onClick={onNext} disabled={roundIndex >= roundCount - 1}>
          &gt;
        </button>
        <button onClick={onLast} disabled={roundIndex >= roundCount - 1}>
          &gt;|
        </button>
      </span>
    </div>
  )
}
