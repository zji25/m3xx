import type { CSSProperties, ReactNode } from 'react'

import { line, surface } from '../lib/colors'
import { bottomSpace } from '../styles'

// fits the depth rail's three rows and the key hints above the agent buttons,
// and leaves the tallest setup sheet room to show without scrolling
const headHeight = 64

// one column of the open stage: its part of the lens over a body that scrolls
// on its own. the head keeps its height even when empty, so using the lens or
// switching stage moves nothing below it
export function StageColumn(props: {
  head: ReactNode
  // the left padding head and body share, so the two start at the same x
  inset: number
  background: string
  // a new key opens the body scrolled to its top; the head stays mounted
  bodyKey: string
  // hands the body's height to its content instead of leaving space below it
  fill?: boolean
  style?: CSSProperties
  children: ReactNode
}) {
  const { head, inset, background, bodyKey, fill, style, children } = props
  return (
    <div
      style={{
        minWidth: 0,
        boxSizing: 'border-box',
        display: 'flex',
        flexDirection: 'column',
        ...style,
      }}
    >
      <div
        style={{
          height: headHeight,
          flexShrink: 0,
          boxSizing: 'border-box',
          padding: `14px 12px 0 ${inset}px`,
          borderBottom: `1px solid ${line}`,
          background: surface,
          overflowX: 'auto',
          overflowY: 'hidden',
        }}
      >
        {head}
      </div>
      <div
        key={bodyKey}
        style={{
          flex: 1,
          minHeight: 0,
          boxSizing: 'border-box',
          padding: `12px 12px 0 ${inset}px`,
          background,
          overflow: 'auto',
          ...(fill ? { display: 'flex', flexDirection: 'column' } : null),
        }}
      >
        {children}
        {!fill && <div style={{ height: bottomSpace }} />}
      </div>
    </div>
  )
}
