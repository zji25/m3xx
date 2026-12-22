import { inkMuted } from '../../theme/colors'
import type { EngineCall } from '../../model/useEngine'
import { FONT } from '../../theme/styles'

// json with two-space indents, except that an array of primitives sits on
// one line: ["1", "2", "3"]
function format(v: unknown, depth = 0): string {
  const pad = '  '.repeat(depth)
  const inner = '  '.repeat(depth + 1)

  if (Array.isArray(v)) {
    if (v.every((x) => x === null || typeof x !== 'object')) {
      return `[${v.map((x) => JSON.stringify(x)).join(', ')}]`
    }
    const items = v.map((x) => inner + format(x, depth + 1))
    return `[\n${items.join(',\n')}\n${pad}]`
  }

  if (v !== null && typeof v === 'object') {
    const entries = Object.entries(v)
    if (entries.length === 0) return '{}'
    const lines = entries.map(
      ([k, x]) => `${inner}${JSON.stringify(k)}: ${format(x, depth + 1)}`,
    )
    return `{\n${lines.join(',\n')}\n${pad}}`
  }

  return JSON.stringify(v)
}

// the raw engine responses, one block per call headed by the function name
export function RawDump(props: { calls: EngineCall[]; roundIndex: number }) {
  const { calls, roundIndex } = props

  // a response carrying a rounds array is narrowed to the current round;
  // other json is shown whole
  const view = (json: string): { path: string; body: string } => {
    try {
      const parsed = JSON.parse(json)
      if (Array.isArray(parsed?.rounds)) {
        return {
          path: `.rounds[${roundIndex}]`,
          body: format(parsed.rounds[roundIndex]),
        }
      }
      return { path: '', body: format(parsed) }
    } catch {
      return { path: '', body: json }
    }
  }

  return (
    // scrolls on its own so a long round stays in view
    <div
      style={{
        minWidth: 0,
        overflow: 'auto',
        fontSize: `${FONT.tiny}px`,
        color: inkMuted,
      }}
    >
      {calls.map((c, i) => {
        const { path, body } = view(c.response)
        return (
          <div key={i}>
            <div>
              {c.fn}(){path} &rarr;
            </div>
            <pre
              style={{
                margin: 0,
                font: 'inherit',
                whiteSpace: 'pre-wrap',
                overflowWrap: 'anywhere',
              }}
            >
              {body}
            </pre>
          </div>
        )
      })}
    </div>
  )
}
