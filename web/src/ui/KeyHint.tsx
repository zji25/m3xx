import type { CSSProperties, ReactNode } from 'react'
import { keyHintStyle } from '../theme/styles'

// a hint naming the keys that drive the adjacent control
export function KeyHint(props: { children: ReactNode; style?: CSSProperties }) {
  return (
    <span aria-hidden className="key-hint" style={{ ...keyHintStyle, ...props.style }}>
      {props.children}
    </span>
  )
}

// a pair of opposed keys fused into one compact glyph, stacked or side by side
export function PairHint(props: {
  dir: 'v' | 'h'
  a: string
  b: string
  style?: CSSProperties
}) {
  const vertical = props.dir === 'v'
  return (
    <span
      aria-hidden
      className="key-hint"
      style={{
        ...keyHintStyle,
        display: 'inline-flex',
        flexDirection: vertical ? 'column' : 'row',
        alignItems: 'center',
        verticalAlign: 'middle',
        lineHeight: 0.72,
        ...props.style,
      }}
    >
      <span>{props.a}</span>
      <span>{props.b}</span>
    </span>
  )
}
