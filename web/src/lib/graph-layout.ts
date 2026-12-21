// generic layered graph geometry: place nodes in columns by a given layer
// index, independent of what the nodes or layers mean

// spacing for a layered layout: node radius, the gap between layers and between
// rows, and the box padding, all in the caller's units
export interface LayeredGeometry {
  nodeR: number
  layerGap: number
  rowGap: number
  padX: number
  padY: number
}

// nodes placed left-to-right in layers (e.g. by distance from a root), stacking
// within a layer in the given order and centring each layer on the tallest.
// returns each node's centre and the natural box the layout fills, which a
// caller scales and centres into its own slot
export function layeredLayout(
  ids: string[],
  layer: Map<string, number>,
  geom: LayeredGeometry,
): { pos: Map<string, { x: number; y: number }>; width: number; height: number } {
  const { nodeR, layerGap, rowGap, padX, padY } = geom
  const byLayer = new Map<number, string[]>()
  ids.forEach((id) => {
    const l = layer.get(id)!
    byLayer.set(l, [...(byLayer.get(l) ?? []), id])
  })
  const layers = [...byLayer.keys()].sort((a, b) => a - b)
  const maxRows = Math.max(...[...byLayer.values()].map((ws) => ws.length))
  const width = padX * 2 + (layers.length - 1) * layerGap + nodeR * 2
  const height = padY * 2 + (maxRows - 1) * rowGap + nodeR * 2
  const pos = new Map<string, { x: number; y: number }>()
  layers.forEach((l, li) => {
    const ws = byLayer.get(l)!
    const x = padX + nodeR + li * layerGap
    const y0 = padY + nodeR + ((maxRows - ws.length) * rowGap) / 2
    ws.forEach((id, wi) => pos.set(id, { x, y: y0 + wi * rowGap }))
  })
  return { pos, width, height }
}
