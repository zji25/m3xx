import type { CSSProperties } from 'react'
import { accent, line } from './lib/colors'

// dimmed style marking out-of-scope "(tbd)" placeholders
export const placeholderStyle: CSSProperties = { opacity: 0.5 }

// keyboard hints: small glyphs marking the keys that drive a nearby control
export const keyHintStyle: CSSProperties = {
  color: accent,
  fontSize: 10,
  fontWeight: 'bold',
}

// the selected text button: bold, lifted, and ringed in the accent
export const selectedControl = (origin: 'left' | 'center'): CSSProperties => ({
  fontWeight: 'bold',
  transform: 'scale(1.06)',
  transformOrigin: `${origin} center`,
  borderColor: accent,
})

export const FONT = {
  tiny: 9, // smallest svg annotations, e.g. the prior readout
  small: 11, // svg annotations, chart captions, secondary text lines
  label: 12, // svg glyph labels: cells and event A
} as const

// the conversation log's secondary detail lines
export const logDetailSize = FONT.tiny
// the ground-shift editor's hints
export const shiftHintSize = FONT.tiny

// the shared frame for the scene column's bordered blocks: the conversation
// log, the ground-shift editor, and the dashed "(tbd)" placeholder
export const panelBox: CSSProperties = {
  border: `1px solid ${line}`,
  padding: '6px',
  fontSize: `${FONT.small}px`,
}
