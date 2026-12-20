import { formatHex, formatHex8, interpolate, rgb } from 'culori'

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

// the hue a quantity f tints, deepening with the amount
export const quantity = '#9c7ae0'

// the green → red ramp a safety f tints along, red the dangerous high end
export const safe = '#8fcf5f' // green
export const danger = '#d9534a' // red

// the amber → teal ramp a score f tints along, teal the strong high end
export const scoreLow = '#d99a3c' // amber
export const scoreHigh = '#3fb8a8' // teal

// clamp a number into [0, 1]
export const clamp01 = (x: number) => Math.max(0, Math.min(1, x))

// a hue with alpha a in [0, 1]: 1 opaque, 0 transparent
export const withAlpha = (hex: string, a: number) =>
  formatHex8({ ...rgb(hex)!, alpha: clamp01(a) })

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

// a linear sRGB blend of two hues, t in [0, 1]: 0 is `from`, 1 is `to`
export const mix = (from: string, to: string, t: number) =>
  formatHex(interpolate([from, to], 'rgb')(clamp01(t)))

// fade a hue toward its own rec. 601 luma grey; keep in [0, 1]: 1 untouched,
// 0 full grey
export const desaturate = (hex: string, keep: number) => {
  const c = rgb(hex)!
  const grey = 0.299 * c.r + 0.587 * c.g + 0.114 * c.b
  const toward = (x: number) => grey + keep * (x - grey)
  return formatHex({ mode: 'rgb', r: toward(c.r), g: toward(c.g), b: toward(c.b) })
}
