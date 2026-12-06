import { useEffect, useRef } from 'react'

// run a handler on each window keydown, skipping modifier combos and focused
// form fields. preventDefault when the handler returns true (consumed the key)
export function useKeyDown(handler: (e: KeyboardEvent) => boolean) {
  const ref = useRef(handler)
  ref.current = handler
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      const t = e.target as HTMLElement | null
      if (
        t &&
        (t.tagName === 'INPUT' ||
          t.tagName === 'SELECT' ||
          t.tagName === 'TEXTAREA' ||
          t.isContentEditable)
      )
        return
      if (ref.current(e)) e.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
}

// step a selection with the arrow keys: horizontal uses left / right, vertical
// up / down
export function useArrowKeys(opts: {
  axis: 'horizontal' | 'vertical'
  onPrev: () => void
  onNext: () => void
}) {
  useKeyDown((e) => {
    const { axis, onPrev, onNext } = opts
    const prevKey = axis === 'horizontal' ? 'ArrowLeft' : 'ArrowUp'
    const nextKey = axis === 'horizontal' ? 'ArrowRight' : 'ArrowDown'
    if (e.key === prevKey) onPrev()
    else if (e.key === nextKey) onNext()
    else return false
    return true
  })
}

// trigger a selection with the number keys: each key picks the item at its
// position, up to count. keys past count are ignored
export function useNumberKeys(count: number, onSelect: (index: number) => void) {
  useKeyDown((e) => {
    if (e.key.length !== 1 || e.key < '1' || e.key > '9') return false
    const index = Number(e.key) - 1
    if (index >= count) return false
    onSelect(index)
    return true
  })
}
