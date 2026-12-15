import type { ReactNode } from 'react'

import { inkMuted, line, surface } from '../../colors'
import { FONT } from '../../styles'

// the dock's fixed width
export const dockWidth = 376

// width of the hide / reveal tab
const tabW = 18

// the right panel's home: a fixed-width, full-height rail that floats opaque
// over the scene's right edge, with a tab to hide and reveal it
export function RightDock(props: {
  shown: boolean
  onToggle: () => void
  children: ReactNode
}) {
  const { shown, onToggle, children } = props

  return (
    <aside
      style={{
        position: 'absolute',
        top: 0,
        right: 0,
        bottom: 0,
        width: dockWidth,
        transform: shown ? 'none' : 'translateX(100%)',
        transition: 'transform 0.2s ease',
        background: surface,
        borderLeft: `1px solid ${line}`,
        zIndex: 1,
      }}
    >
      {/* the hide / reveal handle */}
      <button
        type="button"
        onClick={onToggle}
        title={shown ? 'hide panel' : 'show panel'}
        aria-label={shown ? 'hide panel' : 'show panel'}
        style={{
          position: 'absolute',
          top: 8,
          left: -tabW,
          width: tabW,
          height: 30,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: surface,
          border: `1px solid ${line}`,
          borderRight: 'none',
          borderRadius: '3px 0 0 3px',
          color: inkMuted,
          cursor: 'pointer',
          fontFamily: 'inherit',
          fontSize: `${FONT.label}px`,
          lineHeight: 1,
          padding: 0,
        }}
      >
        {shown ? '\u203A' : '\u2039'}
      </button>

      {/* the panel scrolls on its own, independent of the scene */}
      <div style={{ height: '100%', overflow: 'auto', padding: '12px' }}>{children}</div>
    </aside>
  )
}
