import { absGlyph, omegaX, priorGlyphX } from './layout'

// the grid's column heads, resting on its top edge: p(ω) and ω
export function GridHeads() {
  return (
    <div style={{ position: 'relative' }}>
      {absGlyph(priorGlyphX, <>p(&omega;)</>)}
      {absGlyph(omegaX, <>&omega;</>)}
    </div>
  )
}
