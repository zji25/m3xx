import type { CSSProperties } from 'react'
import { accent, ink, inkDim, inkFaint, inkMuted, line, softHue } from './colors'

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

// a button that takes up an agent's point of view
export const povControl = (selected: boolean, hue: string): CSSProperties => ({
  color: selected ? ink : inkDim,
  background: selected ? hue : softHue(hue),
  border: '1px solid',
  borderColor: inkFaint,
  borderRadius: '3px',
  padding: '2px 8px',
  cursor: 'pointer',
  ...(selected ? selectedControl('center') : null),
})

// the space on either side of an agent tag's text
export const agentTagPad = 6

// one column per agent, wide enough for its button, then the rest of the row.
// the pov buttons and the axiom matrix share it, so the two line up
export const agentColumns = (numAgents: number): CSSProperties => ({
  gridTemplateColumns: `repeat(${numAgents}, 68px) minmax(180px, 1fr)`,
  columnGap: '6px',
})

// the block above the target table: the axiom matrix in setup, the posterior
// charts or the tree in the run. tall enough for any of them, so the table
// starts at one height
export const tableLead: CSSProperties = { boxSizing: 'border-box', minHeight: '330px' }

export const FONT = {
  tiny: 9, // smallest svg annotations, e.g. the prior readout
  small: 11, // svg annotations, chart captions, secondary text lines
  label: 12, // prominent labels and readouts: cells, event A, the qᵢ value
} as const

// sentences about the model, under the tree and in the axiom matrix
export const sentenceText: CSSProperties = {
  fontSize: '10px',
  lineHeight: `${FONT.small * 1.4}px`,
  color: inkMuted,
}
// words with their formula beside them, or under them where both don't fit
export const withFormula: CSSProperties = {
  display: 'flex',
  flexWrap: 'wrap',
  columnGap: '12px',
}

// empty space below each scrolling column's content, so neither the scene nor
// the controls ends flush at the bottom edge
export const bottomSpace = '6rem'
// the space above it
export const topSpace = 12

// the conversation log's secondary detail lines
export const logDetailSize = FONT.tiny
// the ground-shift editor's hints
export const shiftHintSize = FONT.tiny

// strike-through for a world absent from Sₜ
export const struck = (present: boolean) =>
  present ? undefined : { textDecoration: 'line-through' as const }

export const panelPad = 6
// the shared frame for bordered blocks
export const panelBox: CSSProperties = {
  border: `1px solid ${line}`,
  padding: `${panelPad}px`,
  fontSize: `${FONT.small}px`,
}
// how far that frame sets its content in: the border and the padding
export const panelInset = panelPad + 1
