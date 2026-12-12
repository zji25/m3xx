import type { CSSProperties } from 'react'

// dimmed style marking out-of-scope "(later)" placeholders
export const placeholderStyle: CSSProperties = { opacity: 0.5 }

// keyboard hints: small glyphs marking the keys that drive a nearby control
export const keyHintStyle: CSSProperties = {
  color: '#8fcf5f',
  fontSize: 10,
  fontWeight: 'bold',
}

export const FONT = {
  tiny: 9, // smallest svg annotations, e.g. the prior readout
  small: 11, // svg annotations, chart captions, secondary text lines
  label: 12, // svg glyph labels: cells and event A
  body: 13, // the conversation log and the stage footer prose
} as const
