import { accent, event, ink, inkMuted, surface } from '../../../lib/colors'
import { type ModelInput } from '../../../model/model'
import type { Carry } from '../../../model/shift'
import { parseQ } from '../../../model/trace'
import { FONT } from '../../../styles'
import { absGlyph, godStroke, headerH, omegaX, priorGlyphX, priorW, rowGap, type Layout } from './layout'

// active ground-shift interaction on god's view
export type GodViewShiftEdit =
  | {
      kind: 'reprice'
      values: string[]
      onChange: (index: number, value: string) => void
      onApply: () => void
    }
  | null

// the right-hand drop rail at a terminal state: per-world ✕ (vanish) and ⤳
// (absorb) glyphs staging that world's drop and carry, applied together. ω* has
// neither — it cannot be dropped
export type DropRail = {
  drops: { label: string; carry: Carry }[]
  onDrop: (world: string, carry: Carry) => void
} | null

// god's view: the fixed structure. prior gutter, ω labels, and each partition
// as flat hollow {…} cells in its agent's hue, ω* highlighted. no fill — the
// posterior tint lives in the agent's view below
export function GodView(props: {
  model: ModelInput
  layout: Layout
  shiftEdit?: GodViewShiftEdit
  dropRail?: DropRail
}) {
  const { model, layout, shiftEdit = null, dropRail = null } = props
  const { worldY, svgW, svgHeight, railX } = layout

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
      <div style={{ position: 'relative', height: headerH }}>
        {absGlyph(priorGlyphX, <>p(&omega;)</>)}
        {absGlyph(omegaX, <>&omega;</>)}
      </div>

      <svg width={svgW} height={svgHeight}>
        {shiftEdit?.kind === 'reprice' ? (
          model.worlds.map((w, i) => (
            <foreignObject
              key={`reprice-${w}`}
              x={2}
              y={worldY.get(w)! - 10}
              width={priorW - 6}
              height={20}
            >
              <input
                type="text"
                aria-label={`prior for world ${w}`}
                value={shiftEdit.values[i] ?? ''}
                onChange={(e) => shiftEdit.onChange(i, e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') shiftEdit.onApply()
                }}
                style={{
                  width: '100%',
                  height: '18px',
                  boxSizing: 'border-box',
                  background: surface,
                  color: ink,
                  border: `1px solid ${accent}`,
                  fontSize: `${FONT.tiny}px`,
                  textAlign: 'right',
                  padding: '0 3px',
                  fontFamily: 'inherit',
                }}
              />
            </foreignObject>
          ))
        ) : (
          <>
            {/* prior probability: the exact p(ω) value, faded, left of the block */}
            {model.worlds.map((w, i) => (
              <text
                key={`prior-${w}`}
                x={priorW - 16 - 4}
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
                x={priorW - 16}
                y={worldY.get(w)! - 9}
                width={12}
                height={18}
                fill={ink}
                fillOpacity={weightShade(i)}
                stroke={ink}
                strokeOpacity={0.25}
              />
            ))}
          </>
        )}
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

        {dropRail &&
          model.worlds.flatMap((w) => {
            if (w === model.true_world) return []
            const y = worldY.get(w)!
            const stagedCarry = dropRail.drops.find((d) => d.label === w)?.carry
            // vanish in the accent, absorb in the f hue; the pair straddles the
            // rail's centre
            const rail: { carry: Carry; mark: string; dx: number; hue: string }[] = [
              { carry: 'vanish', mark: '✕', dx: -7, hue: accent },
              { carry: 'absorb', mark: '⤳', dx: 8, hue: event },
            ]
            return rail.map(({ carry, mark, dx, hue }) => {
              const on = stagedCarry === carry
              return (
                <g
                  key={`drop-${w}-${carry}`}
                  role="button"
                  aria-label={`${carry} world ${w}`}
                  onClick={() => dropRail.onDrop(w, carry)}
                  style={{ cursor: 'pointer' }}
                >
                  <rect
                    x={railX + dx - 7}
                    y={y - rowGap / 2}
                    width={14}
                    height={rowGap}
                    fill="transparent"
                  />
                  <text
                    x={railX + dx}
                    y={y}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fontSize={on ? 16 : FONT.small}
                    fill={on ? hue : inkMuted}
                    stroke={on ? hue : undefined}
                    strokeWidth={on ? 1 : undefined}
                    fontWeight={on ? 'bold' : undefined}
                  >
                    {mark}
                  </text>
                </g>
              )
            })
          })}
      </svg>
    </>
  )
}
