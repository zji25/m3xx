// neutral dark-theme tones: an ink ramp plus the surface
export const ink = '#cccccc' // primary text
export const inkDim = '#9a9a9a' // secondary emphasis
export const inkMuted = '#6f6f6f' // secondary text
export const inkFaint = '#4d4d4d' // faintest
export const surface = '#1a1a1a' // page background (see cssTheme / index.css)
export const surfaceRaised = '#202020' // a bit lighter, under the main scene
export const line = '#333333' // decorative frames

// the f(ω) gutter's well, darker than the scene so a value blended to the
// scene background still shows
export const fGutterBg = '#141414'

// grey outline for a cell ruled out of Sₜ
export const outS = '#655f59'

// interaction accent
export const accent = '#8fcf5f'

// error text
export const errorInk = '#e06c75'

// the faded accent marking a ground shift
export const shiftAccent = `${accent}60`

// the event every posterior estimates, and the hue f tints
export const event = '#4a90d9'

// the hue a signed f tints in below zero
export const eventLoss = '#d98b4a'

// clamp a number into [0, 1]
export const clamp01 = (x: number) => Math.max(0, Math.min(1, x))

// a #rrggbb hue with an alpha byte appended, a in [0, 1]: a = 1 is opaque, a =
// 0 fully transparent
export const withAlpha = (hex: string, a: number) => {
  const byte = Math.round(clamp01(a) * 255)
  return `${hex}${byte.toString(16).padStart(2, '0')}`
}

// per-agent palette, shared by the stage and timelines so each agent keeps
// one colour. cycles when agents outnumber hues
const agentHues = ['#3D737A', '#7A3D5D', '#A59837', '#C86A5F', '#5EC8AD', '#9871A8']

// start hue per model size: the triangular number n*(n-1)/2 mod hue count
const startHue = (numAgents: number) =>
  ((numAgents * (numAgents - 1)) / 2) % agentHues.length

// precomputed start for n = 1..9
const startHues = Array.from({ length: 9 }, (_, i) => startHue(i + 1))

export const agentColor = (agent: number, numAgents: number) => {
  const start = startHues[numAgents - 1] ?? startHue(numAgents)
  return agentHues[(start + agent) % agentHues.length]
}

// the tokens index.css reads through var(--name), so the palette lives here
export const cssTheme = { surface, ink, accent, line } as const

// publish the tokens as --name custom properties; run once before render
export function applyTheme(root: HTMLElement = document.documentElement) {
  for (const [name, value] of Object.entries(cssTheme)) {
    root.style.setProperty(`--${name}`, value)
  }
}

// a linear blend between two #rrggbb hues, t in [0, 1]: t = 0 is `from`, t = 1
// is `to`
export const mix = (from: string, to: string, t: number) => {
  const k = clamp01(t)
  const a = parseInt(from.slice(1), 16)
  const b = parseInt(to.slice(1), 16)
  const chan = (shift: number) => {
    const x = (a >> shift) & 255
    const y = (b >> shift) & 255
    return Math.round(x + k * (y - x))
  }
  const hex2 = (c: number) => c.toString(16).padStart(2, '0')
  return `#${hex2(chan(16))}${hex2(chan(8))}${hex2(chan(0))}`
}

// mix a hue toward its own grey by `keep` in [0, 1]: keep = 1 leaves the
// colour untouched, keep = 0 collapses it to its luminance grey
export const desaturate = (hex: string, keep: number) => {
  const n = parseInt(hex.slice(1), 16)
  const r = (n >> 16) & 255
  const g = (n >> 8) & 255
  const b = n & 255
  const grey = 0.299 * r + 0.587 * g + 0.114 * b
  const mix = (c: number) => Math.round(grey + keep * (c - grey))
  const hex2 = (c: number) => c.toString(16).padStart(2, '0')
  return `#${hex2(mix(r))}${hex2(mix(g))}${hex2(mix(b))}`
}
