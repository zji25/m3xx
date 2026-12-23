import { inkMuted } from '../../theme/colors'
import { logDetailSize, panelInset } from '../../theme/styles'
import { logColumns, setColumn } from './columns'

// how each column is computed: the posteriors under the agents, then Sₜ
export function LogFormulas({ numAgents }: { numAgents: number }) {
  const sigma = (
    <>
      Σ<span style={{ fontSize: '0.75em', verticalAlign: 'sub' }}>ω'∈Pᵢ(ω)∩Sₜ</span>
    </>
  )
  return (
    <div
      style={{
        ...logColumns(numAgents),
        alignItems: 'center',
        padding: `8px ${panelInset}px 0`,
        fontSize: `${logDetailSize}px`,
        fontStyle: 'italic',
        color: inkMuted,
      }}
    >
      <div
        style={{
          gridColumn: `1 / ${setColumn(numAgents)}`,
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          columnGap: 4,
          whiteSpace: 'nowrap',
        }}
      >
        <span>qᵢ,ₜ(ω) = E[f(ω) | Pᵢ(ω) ∩ Sₜ]</span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
          =
          <span style={{ display: 'inline-flex', flexDirection: 'column', textAlign: 'center' }}>
            <span style={{ padding: '0 4px' }}>
              {sigma} p(ω')·f(ω')
            </span>
            <span style={{ borderTop: '1px solid currentColor', margin: '1px 0' }} />
            <span style={{ padding: '0 4px' }}>{sigma} p(ω')</span>
          </span>
        </span>
      </div>
      <div style={{ textAlign: 'center' }}>{'Sₜ₊₁ = { ω ∈ Sₜ : qₛ,ₜ(ω) = v }'}</div>
    </div>
  )
}
