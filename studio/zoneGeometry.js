import { center, checkShape, validate } from './model.js'

export const widths = [50, 100, 200, 500, 1000, 2640]
export const shapes = {
  circle: 'Circle',
  square: 'Square',
  wide: 'Wide rectangle',
  tall: 'Tall rectangle',
}

export function coordinates(input) {
  const parts = input
    .trim()
    .match(/^([+-]?\d+(?:\.\d+)?)\s*,\s*([+-]?\d+(?:\.\d+)?)$/)
  if (!parts) return null
  const lat = Number(parts[1]),
    lon = Number(parts[2])
  if (Math.abs(lat) > 85 || Math.abs(lon) > 180)
    throw Error('Use latitude from −85 to 85 and longitude from −180 to 180.')
  return [lon, lat]
}

// Local east/north metres per degree on WGS84. Intended for neighbourhood-scale zones.
function scale(lat) {
  const rad = Math.PI / 180,
    phi = lat * rad
  const e2 = 0.00669437999014
  const w = 1 - e2 * Math.sin(phi) ** 2
  const n = (6378137 * rad) / Math.sqrt(w)
  return [n * Math.cos(phi), (n * (1 - e2)) / w]
}

export function presetPoints(at, shape, feet, existing) {
  const [lon, lat] = at,
    [east, north] = scale(lat)
  let offsets
  if (shape === 'keep' && existing) {
    const [x, y] = center(existing)
    const [sx, sy] = scale(y)
    offsets = existing.points.map(([u, v]) => [(u - x) * sx, (v - y) * sy])
  } else {
    if (!widths.includes(feet) || !Object.hasOwn(shapes, shape))
      throw Error('Choose a shape and size.')
    const half = (feet * 0.3048) / 2
    if (shape === 'circle') {
      offsets = Array.from({ length: 32 }, (_, i) => {
        const angle = (i * Math.PI) / 16
        return [half * Math.cos(angle), half * Math.sin(angle)]
      })
    } else {
      const x = shape === 'tall' ? half / 2 : half
      const y = shape === 'wide' ? half / 2 : half
      offsets = [
        [-x, -y],
        [x, -y],
        [x, y],
        [-x, y],
      ]
    }
  }
  const points = offsets.map(([x, y]) => [lon + x / east, lat + y / north])
  if (points.some(([x, y]) => Math.abs(x) > 180 || Math.abs(y) > 85))
    throw Error(
      'The zone crosses the map edge. Try a smaller size or another location.',
    )
  checkShape(points)
  return points
}

// Keep local east/north distances in metres, including at other latitudes.
export function localPoint(at, east, north) {
  const [sx, sy] = scale(at[1])
  const point = [at[0] + east / sx, at[1] + north / sy]
  if (
    !point.every(Number.isFinite) ||
    Math.abs(point[0]) > 180 ||
    Math.abs(point[1]) > 85
  )
    throw Error(
      'Part of the layout would cross the map edge. Choose a location farther from the edge.',
    )
  return point
}
export function moveProject(project, at, anchorId = project.zones[0]?.id) {
  const anchor = project.zones.find((z) => z.id === anchorId)
  if (!anchor) throw Error('Choose a geofence to place at this location.')
  const [x, y] = center(anchor)
  const [sx, sy] = scale(y)
  const translate = ([u, v]) => localPoint(at, (u - x) * sx, (v - y) * sy)
  return validate({
    ...project,
    zones: project.zones.map((z) => ({
      ...z,
      points: z.points.map(translate),
    })),
    people: project.people.map((a) => ({ ...a, at: translate(a.at) })),
  })
}
