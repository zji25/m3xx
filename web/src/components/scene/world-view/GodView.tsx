import { ink, inkMuted } from '../../../colors'
import { type ModelInput } from '../../../model'
import { parseQ } from '../../../trace'
import { FONT } from '../../../styles'
import { godStroke, headerH, labelW, leftGlyph, priorW, rowGap, type Layout } from './layout'

// god's view: the fixed structure. prior gutter, ω labels, and each partition
// as flat hollow {…} cells in its agent's hue, ω* highlighted. no fill — the
// posterior tint lives in the agent's view below
export function GodView(props: { model: ModelInput; layout: Layout }) {
  const { model, layout } = props
  const { worldY, svgW, svgHeight } = layout

  // prior weight per world: a grayscale gutter block, brighter = more probable,
  // normalised to the heaviest world
  const weights = model.prior.map(parseQ)
  const maxWeight = Math.max(...weights)
  const weightShade = (i: number) =>
    maxWeight > 0 ? 0.12 + 0.76 * (weights[i] / maxWeight) : 0

  // true-world ω* highlight band
  const trueColor = ink
  const trueBand = rowGap / 2

  return (
    <>
      {/* god's-view header: the p(ω) and ω glyphs over the left region */}
      <div style={{ display: 'flex', height: headerH }}>
        {leftGlyph(priorW, <>p(&omega;)</>)}
        {leftGlyph(labelW, <>&omega;</>)}
      </div>

      <svg width={svgW} height={svgHeight}>
        {/* prior probability: the exact p(ω) value, faded, left of the block */}
        {model.worlds.map((w, i) => (
          <text
            key={`prior-${w}`}
            x={(priorW - 12) / 2 - 6}
            y={worldY.get(w)! + 3}
            textAnchor="end"
            fontSize={FONT.tiny}
            fill={inkMuted}
          >
            {model.prior[i]}
          </text>
        ))}
        {/* prior weight: a grayscale block per world in the gutter */}
        {model.worlds.map((w, i) => (
          <rect
            key={`weight-${w}`}
            x={(priorW - 12) / 2}
            y={worldY.get(w)! - 9}
            width={12}
            height={18}
            fill={ink}
            fillOpacity={weightShade(i)}
            stroke={ink}
            strokeOpacity={0.25}
          />
        ))}
        {/* hollow blocks: one thick, muted outline per cell, no fill */}
        {layout.cellOutlines(godStroke)}
        {/* wide muted spines tying the pieces of any split (non-contiguous)
            cell together */}
        {layout.cellSpines()}
        {/* thin crisp outlines + connectors over the blocks, for contrast */}
        {layout.cellCrisp()}
        {/* ω* highlight: a band behind the ω* row, bleeding past the box */}
        <rect
          x={layout.columnsSpan.x}
          y={worldY.get(model.true_world)! - trueBand / 2}
          width={layout.columnsSpan.width}
          height={trueBand}
          fill={trueColor}
          fillOpacity={0.32}
          stroke="none"
        />
        {layout.worldLabels(
          () => ink,
          (w) => w + (w === model.true_world ? '*' : ''),
        )}

        {layout.cellLabels()}
        {layout.columnsBorder()}
      </svg>
    </>
  )
}
