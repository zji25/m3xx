import { surfaceRaised } from '../lib/colors'
import { FONT } from '../styles'

export function AboutPage() {
  return (
    <div style={{ flex: 1, minHeight: 0, overflow: 'auto', background: surfaceRaised }}>
      <div style={{ maxWidth: 560, padding: '16px 12px', fontSize: `${FONT.small}px`, lineHeight: 1.5 }}>
        <p>
          tbd
        </p>
      </div>
    </div>
  )
}
