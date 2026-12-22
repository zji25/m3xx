import { Fragment } from 'react'

import { event } from '../../../theme/colors'
import { CoordButton } from '../../../ui/CoordButton'
import { absGlyph, omegaX, priorGlyphX, type Layout } from './layout'

// the grid's column heads, resting on its top edge: p(ω), ω, and f(ω) or each
// fⱼ of a vector, which picks the coordinate the grid shows in depth
export function GridHeads(props: {
  layout: Layout
  coord: number
  onSelectCoord: (c: number) => void
}) {
  const { layout, coord, onSelectCoord } = props
  return (
    <div style={{ position: 'relative' }}>
      {absGlyph(priorGlyphX, <>p(&omega;)</>)}
      {absGlyph(omegaX, <>&omega;</>)}
      {layout.arity === 1
        ? absGlyph(layout.fX, <span style={{ color: event }}>f(&omega;)</span>)
        : Array.from({ length: layout.arity }, (_, c) => (
            <Fragment key={c}>
              {absGlyph(
                layout.fColCenter(c),
                <CoordButton coord={c} selected={c === coord} onSelect={onSelectCoord} />,
              )}
            </Fragment>
          ))}
    </div>
  )
}
