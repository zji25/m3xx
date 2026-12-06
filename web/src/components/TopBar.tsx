import { asSet, type ModelInput } from '../model'

// top bar, two lines: first the app name, the example picker and the model
// summary; then the mode switch (auto / manual, manual disabled in v1) and
// the step controls. all plain for now; layout polish comes later
export function TopBar(props: {
  examples: { name: string }[]
  selected: string
  onSelect: (name: string) => void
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
    examples,
    selected,
    onSelect,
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

  const summary = `E = ${asSet(model.event)} \u00b7 \u03c9* = ${model.true_world}`

  return (
    <div style={{ borderBottom: '1px solid', padding: '4px' }}>
      {/* app name, example picker, model summary */}
      <div>
        <b>m3xx</b>
        <select
          value={selected}
          onChange={(e) => onSelect(e.target.value)}
          style={{ marginLeft: '12px' }}
        >
          {examples.map((e) => (
            <option key={e.name} value={e.name}>
              {e.name}
            </option>
          ))}
        </select>
        <span style={{ marginLeft: '12px' }}>{summary}</span>
      </div>

      {/* mode switch and step controls */}
      <div>
        <span>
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
    </div>
  )
}
