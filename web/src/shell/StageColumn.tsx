import type { CSSProperties, ReactNode } from 'react'

import { surface } from '../theme/colors'
import { bottomSpace, topSpace } from '../theme/styles'

// fits the depth rail's three rows and the key hints above the agent buttons,
// and leaves the tallest setup sheet room to show without scrolling
const headHeight = 64

// one column of the open stage: its part of the lens over a body that scrolls
// on its own. the head keeps its height even when empty, so using the lens or
// switching stage moves nothing below it
export function StageColumn(props: {
  head: ReactNode
  // what stays in place between the head and the body, however far the body
  // scrolls
  pinned?: ReactNode
  // the left padding all three share, so they start at the same x
  inset: number
  background: string
  // a new key opens the body scrolled to its top; the rest stays mounted
  bodyKey: string
  style?: CSSProperties
  children: ReactNode
}) {
  const { head, pinned, inset, background, bodyKey, style, children } = props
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
          background: surface,
          overflowX: 'auto',
          overflowY: 'hidden',
        }}
      >
        {head}
      </div>
      {pinned && (
        <div style={{ flexShrink: 0, padding: `12px 12px 10px ${inset}px`, background }}>
          {pinned}
        </div>
      )}
      <div
        key={bodyKey}
        style={{
          flex: 1,
          minHeight: 0,
          boxSizing: 'border-box',
          padding: `${topSpace}px 12px 0 ${inset}px`,
          background,
          overflow: 'auto',
        }}
      >
        {children}
        <div style={{ height: bottomSpace, overflowAnchor: 'none' }} />
      </div>
    </div>
  )
}
