import { useLayoutEffect, useRef } from 'react'
import type { CSSProperties, ReactNode } from 'react'

import { line, surface } from '../../theme/colors'
import { FONT } from '../../theme/styles'

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))

// a panel anchored at a point, clamped inside a non-static ancestor
export function Popup(props: {
  anchor: { x: number; y: number }
  onDismiss: () => void
  style?: CSSProperties
  children: ReactNode
}) {
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const el = ref.current
    const parent = el?.offsetParent as HTMLElement | null
    if (!el || !parent) return
    const margin = 4
    el.style.left = `${clamp(props.anchor.x, margin, Math.max(margin, parent.clientWidth - el.offsetWidth - margin))}px`
    el.style.top = `${clamp(props.anchor.y, margin, Math.max(margin, parent.clientHeight - el.offsetHeight - margin))}px`
  })
  return (
    <>
      {/* click-away shade that dismisses the panel */}
      <div
        style={{ position: 'absolute', inset: 0 }}
        onPointerDown={props.onDismiss}
        onContextMenu={(e) => {
          e.preventDefault()
          props.onDismiss()
        }}
      />
      <div
        ref={ref}
        style={{
          position: 'absolute',
          left: props.anchor.x,
          top: props.anchor.y,
          background: surface,
          border: `1px solid ${line}`,
          fontSize: `${FONT.tiny}px`,
          ...props.style,
        }}
      >
        {props.children}
      </div>
    </>
  )
}
