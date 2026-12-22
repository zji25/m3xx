import { event } from '../../theme/colors'

// the definition of the posterior qᵢ,ₜ, in the type of the text around it
export function PosteriorFormula() {
  const f = <span style={{ color: event }}>f</span>
  const sigma = (
    <>
      Σ<span style={{ fontSize: '0.75em', verticalAlign: 'sub' }}>ω'∈Pᵢ(ω)∩Sₜ</span>
    </>
  )
  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'auto auto auto',
        justifyContent: 'start',
        columnGap: 4,
        alignItems: 'center',
        whiteSpace: 'nowrap',
      }}
    >
      <span style={{ textAlign: 'right' }}>qᵢ,ₜ(ω)</span>
      <span>=</span>
      <span>E[{f}(ω) | Pᵢ(ω) ∩ Sₜ]</span>
      <span />
      <span>=</span>
      <span style={{ display: 'inline-flex', flexDirection: 'column', alignItems: 'stretch' }}>
        <span style={{ textAlign: 'center', padding: '0 4px' }}>
          {sigma} p(ω')·{f}(ω')
        </span>
        <span style={{ borderTop: '1px solid currentColor', margin: '1px 0' }} />
        <span style={{ textAlign: 'center', padding: '0 4px' }}>{sigma} p(ω')</span>
      </span>
    </div>
  )
}
