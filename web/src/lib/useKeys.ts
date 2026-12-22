import { useEffect, useRef } from 'react'
import { tinykeys } from 'tinykeys'

// use cmd / ctrl
const onMac = /mac/i.test(navigator.userAgent)

// glyphs for the keys these handlers bind; command is cmd on mac, ctrl else
export const KEY = {
  up: '\u25b4',
  down: '\u25be',
  left: '\u25c2',
  right: '\u25b8',
  comma: ',',
  period: '.',
  command: onMac ? '\u2318' : '\u2303',
} as const

// a keystroke in a form field, which keeps its native behaviour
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

// handle each plain keydown outside form fields; preventDefault when the
// handler returns true (consumed the key)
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

// per-direction handlers; a direction with no handler is left alone
interface DirectionKeys {
  onLeft?: () => void
  onRight?: () => void
  onUp?: () => void
  onDown?: () => void
}

// bind the arrow keys under an optional modifier, skipping form fields.
// "$mod" is cmd on mac, ctrl elsewhere, exact-matched so a chord stays
// distinct from a plain arrow. each call site names the physical key
function useDirectionKeys(prefix: '' | '$mod+', opts: DirectionKeys) {
  const ref = useRef(opts)
  ref.current = opts
  useEffect(() => {
    const bind = (pick: (o: DirectionKeys) => (() => void) | undefined) => (e: KeyboardEvent) => {
      if (inFormField(e)) return
      const handler = pick(ref.current)
      if (!handler) return
      e.preventDefault()
      handler()
    }
    return tinykeys(window, {
      [`${prefix}ArrowLeft`]: bind((o) => o.onLeft),
      [`${prefix}ArrowRight`]: bind((o) => o.onRight),
      [`${prefix}ArrowUp`]: bind((o) => o.onUp),
      [`${prefix}ArrowDown`]: bind((o) => o.onDown),
    })
  }, [prefix])
}

// plain arrow keys
export function useArrowKeys(opts: DirectionKeys) {
  useDirectionKeys('', opts)
}

// command + arrow keys (cmd on mac, ctrl elsewhere)
export function useCommandArrowKeys(opts: DirectionKeys) {
  useDirectionKeys('$mod+', opts)
}

// pick the item at a number key's position, up to count; keys past it ignored
export function useNumberKeys(count: number, onSelect: (index: number) => void) {
  useKeyDown((e) => {
    if (e.key.length !== 1 || e.key < '1' || e.key > '9') return false
    const index = Number(e.key) - 1
    if (index >= count) return false
    onSelect(index)
    return true
  })
}
