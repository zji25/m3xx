import { useEffect, useRef } from 'react'

// use cmd / ctrl
const onMac = /mac/i.test(navigator.userAgent)

// glyphs for the keys these handlers bind. command is cmd on mac, ctrl
// elsewhere, matching hasCommandModifier below
export const KEY = {
  up: '\u25b4',
  down: '\u25be',
  left: '\u25c2',
  right: '\u25b8',
  command: onMac ? '\u2318' : '\u2303',
} as const

// a keystroke aimed at a form field, which should keep its native behaviour
function inFormField(e: KeyboardEvent): boolean {
  const t = e.target as HTMLElement | null
  return !!(
    t &&
    (t.tagName === 'INPUT' ||
      t.tagName === 'SELECT' ||
      t.tagName === 'TEXTAREA' ||
      t.isContentEditable)
  )
}

// the platform's command modifier: cmd on mac, ctrl elsewhere. qualifies a
// chord so it never collides with a plain-key binding
function hasCommandModifier(e: KeyboardEvent): boolean {
  return onMac ? e.metaKey && !e.ctrlKey : e.ctrlKey && !e.metaKey
}

// run a handler on each window keydown, skipping modifier combos and focused
// form fields. preventDefault when the handler returns true (consumed the key)
export function useKeyDown(handler: (e: KeyboardEvent) => boolean) {
  const ref = useRef(handler)
  ref.current = handler
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      if (inFormField(e)) return
      if (ref.current(e)) e.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
}

// bind arrow keys to per-direction handlers. each call site names the physical
// key, so what a key does is read off directly with no prev/next convention to
// invert. a direction with no handler is left alone (not consumed)
export function useArrowKeys(opts: {
  onLeft?: () => void
  onRight?: () => void
  onUp?: () => void
  onDown?: () => void
}) {
  useKeyDown((e) => {
    const handler = {
      ArrowLeft: opts.onLeft,
      ArrowRight: opts.onRight,
      ArrowUp: opts.onUp,
      ArrowDown: opts.onDown,
    }[e.key]
    if (!handler) return false
    handler()
    return true
  })
}

// bind command + arrow keys (cmd on mac, ctrl elsewhere) to per-direction
// handlers, a chord distinct from a plain-arrow binding. a direction with no
// handler is left alone
export function useCommandArrowKeys(opts: {
  onLeft?: () => void
  onRight?: () => void
  onUp?: () => void
  onDown?: () => void
}) {
  const ref = useRef(opts)
  ref.current = opts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!hasCommandModifier(e) || e.altKey || e.shiftKey) return
      if (inFormField(e)) return
      const handler = {
        ArrowLeft: ref.current.onLeft,
        ArrowRight: ref.current.onRight,
        ArrowUp: ref.current.onUp,
        ArrowDown: ref.current.onDown,
      }[e.key]
      if (!handler) return
      e.preventDefault()
      handler()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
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
