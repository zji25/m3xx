import type { CSSProperties } from 'react'
import { accent } from './colors'

// dimmed style marking out-of-scope "(later)" placeholders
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
