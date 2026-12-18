import type { PointerEvent, ReactNode } from 'react'

import { accent, inkMuted, line, surface, withAlpha } from '../../lib/colors'
import { chartWidth } from '../../chart'
import { FONT } from '../../styles'

// the dock's narrowest and widest the border drag allows
const minDockWidth = 220
const maxDockWidth = 920
// the comfortable floor the auto-fit never drops below, so a scalar run still
// holds the chain view and raw dump below the single funnel
const baseDockWidth = 376

// the dock width that fits the round rail and one convergence funnel per
// coordinate fⱼ without overflow. the rail column is ~67px (its margin, svg and
// border); each funnel is a chart plus its border and the 12px row gap; the
// panel pads 12px on each side
export function fitDockWidth(funnels: number): number {
  const railWidth = 67
  const gap = 12
  const content = railWidth + funnels * (chartWidth + 2 + gap) + 2 * 12
  return Math.min(maxDockWidth, Math.max(baseDockWidth, content))
}

// width of the hide / reveal tab
const tabW = 18
// width of the border strip you grab to resize
const grabW = 6

// the right panel's home: a full-height rail that floats opaque over the
// scene's right edge, with a tab to hide and reveal it and a draggable border
// to set its width
export function RightDock(props: {
  shown: boolean
  width: number
  onToggle: () => void
  onResize: (width: number) => void
  onResetWidth: () => void
  children: ReactNode
}) {
  const { shown, width, onToggle, onResize, onResetWidth, children } = props

  // drag the left border: moving it left widens the dock, which is pinned right
  const startDrag = (e: PointerEvent) => {
    e.preventDefault()
    const startX = e.clientX
    const startW = width
    const move = (ev: globalThis.PointerEvent) => {
      const next = startW + (startX - ev.clientX)
      onResize(Math.max(minDockWidth, Math.min(maxDockWidth, next)))
    }
    const up = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
  }

  return (
    <aside
      style={{
        position: 'absolute',
        top: 0,
        right: 0,
        bottom: 0,
        width,
        transform: shown ? 'none' : 'translateX(100%)',
        transition: 'transform 0.2s ease',
        background: surface,
        borderLeft: `1px solid ${line}`,
        zIndex: 1,
      }}
    >
      {/* grab the border to set the width; double-click to fit the funnels */}
      <div
        onPointerDown={startDrag}
        onDoubleClick={onResetWidth}
        title="drag to resize, double-click to fit"
        style={{
          position: 'absolute',
          top: 0,
          bottom: 0,
          left: -grabW / 2,
          width: grabW,
          cursor: 'col-resize',
          zIndex: 2,
        }}
        onMouseEnter={(e) => (e.currentTarget.style.background = withAlpha(accent, 0.4))}
        onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
      />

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
