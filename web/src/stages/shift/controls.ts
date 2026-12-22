import type { CSSProperties } from 'react'

import { accent, ink, line, surface } from '../../theme/colors'
import { FONT } from '../../theme/styles'

// a field for an exact rational: m, each fⱼ, or a repriced p(ω)
export const fieldInput: CSSProperties = {
  background: surface,
  color: ink,
  border: `1px solid ${line}`,
  padding: '2px 4px',
  fontFamily: 'inherit',
  fontSize: `${FONT.tiny}px`,
  width: '38px',
}

export const textButton: CSSProperties = {
  background: surface,
  color: ink,
  border: `1px solid ${line}`,
  padding: '2px 8px',
  fontFamily: 'inherit',
  fontSize: `${FONT.tiny}px`,
  cursor: 'pointer',
}

// the button that commits the edit
export const commitButton: CSSProperties = { ...textButton, borderColor: accent }
