import {
  c,
  ink,
  cream,
  paper,
  gold,
  teal,
  night,
  group,
  dot,
  line,
  poly,
  path,
  box,
  sin,
  step,
  mix,
  pop,
  shadow,
  label,
  caps,
  check,
  fade,
  brand,
} from '../coffee/art.js'
import { blocks } from '../coffee/map.js'
import { portrait } from '../coffee/people.js'
import { center, twoWay } from '../../studio/model.js'
import { local } from './simulation.js'
import { clothes } from './world.js'

export function clock(at) {
  const [hours, mins] = at.split(':')
  return (+hours % 12 || 12) + ':' + mins + (+hours >= 12 ? ' PM' : ' AM')
}
export function badge(x, y, t, outfit, size = 1) {
  group(
    x,
    y,
    () => {
      shadow(() => dot(0, 0, 39, outfit.color, paper, 5), 4, 8)
      c.beginPath()
      c.arc(0, 0, 36, 0, Math.PI * 2)
      c.clip()
      dot(0, 41, 26, outfit.dark)
      line(-9, 22, 22, 38, gold, 5)
      group(2, 2, () => portrait(t, outfit), 0.75)
    },
    size,
  )
}
function link(a, b, col, both, t) {
  const [x, y] = a,
    dx = b[0] - x,
    dy = b[1] - y
  c.save()
  c.setLineDash([9, 10])
  c.lineDashOffset = -t * 16
  line(x, y, ...b, col, 4)
  c.restore()
  group(
    x + dx * 0.5,
    y + dy * 0.5,
    () => {
      dot(0, 0, 17, col, paper, 3)
      path(
        both
          ? 'M-9 0 H9 M3 -6L9 0L3 6 M-3 -6L-9 0L-3 6'
          : 'M-8 0 H8 M1 -7 L8 0 L1 7',
        null,
        paper,
        3,
      )
    },
    1,
    Math.atan2(dy, dx),
  )
}
function status(f, b, state, arrived, t) {
  const { view, person } = state
  const outfit = clothes(f, b.actor)
  shadow(() => box(848, 117, 401, 566, '#fffefa', 30), 9, 21)
  group(878, 150, () => {
    caps(
      f.template.topic === 'Security' ? 'Practice simulation' : 'Simulation',
      0,
      10,
      18,
      teal,
    )
    badge(28, 75, t, outfit, 0.76)
    label(
      b.who,
      75,
      75,
      32,
      night,
      775,
      'left',
      'Inter',
      b.time || f.template.topic === 'Games' ? 155 : 264,
    )
    const info = b.time
      ? clock(b.time)
      : f.template.topic === 'Games'
        ? person.score + ' pts'
        : ''
    if (info) {
      box(231, 48, 117, 54, cream, 16)
      label(info, 289, 76, 25, outfit.color, 780, 'center', 'Inter', 103)
    }
    line(0, 123, 340, 123, '#d2e4dd', 2)
    view.zones.forEach((zone, i) => {
      const y = 168 + 58 * i
      const visited = person.visited.includes(zone.id)
      const active = zone.id === b.zone.id
      dot(
        18,
        y,
        17,
        visited ? zone.color : paper,
        zone.active ? zone.color : '#a6acb3',
        3,
      )
      if (visited) check(18, y, 11, paper)
      if (!zone.active) line(10, y, 26, y, '#a6acb3', 4)
      label(
        zone.name,
        54,
        y,
        29,
        zone.active ? night : '#727d81',
        active ? 780 : 520,
        'left',
        'Inter',
        277,
      )
    })
    const message =
      b.departure && state === b.departure
        ? 'Transit opens'
        : arrived
          ? b.title
          : b.where
    box(-4, 388, 348, 115, arrived ? f.color : '#ecf1ed', 18)
    label(
      arrived ? b.where : 'Move to',
      15,
      420,
      23,
      arrived ? cream : teal,
      640,
    )
    label(
      message,
      15,
      462,
      31,
      arrived ? paper : ink,
      760,
      'left',
      'Inter',
      312,
    )
  })
}
export function studio(f, b, t, d) {
  const u = t / d
  const index = Math.round(step(u, 0.045, 0.57) * 80)
  const arrived = index >= b.entry
  const exit = b.departure ? step(u, 0.65, 0.94) : 0
  const state = exit > 0.65 ? b.departure : arrived ? b.after : b.before
  const { view } = state
  // Keep the projection fixed when the audience changes, or when a hidden
  // checkpoint appears. Show only the layers available to this participant.
  const pts = f.project.zones.map((z) => local(center(z)))
  const xs = pts.map((p) => p[0]),
    ys = pts.map((p) => p[1])
  const dx = (Math.max(...xs) + Math.min(...xs)) / 2,
    dy = (Math.max(...ys) + Math.min(...ys)) / 2
  const scale = Math.min(
    1.1,
    585 / (Math.max(...xs) - Math.min(...xs)),
    306 / (Math.max(...ys) - Math.min(...ys)),
  )
  const map = (pt) => {
    const [x, y] = local(pt)
    return [428 + (x - dx) * scale, 385 + (y - dy) * scale]
  }
  const places = new Map(view.zones.map((z) => [z.id, map(center(z))]))
  const position = b.pts[index].map((v, i) =>
    exit ? mix(v, b.departure.person.at[i], exit) : v,
  )
  const [x, y] = map(position)
  const arrival =
    0.045 + 0.525 * (0.5 - Math.sin(Math.asin(1 - (2 * b.entry) / 80) / 3))
  const pulse = step(u, arrival, arrival + 0.27)
  blocks()
  const pairs = new Set()
  for (const r of view.rules) {
    const a = places.get(r.from),
      z = places.get(r.to)
    if (!a || !z || pairs.has(r.from + r.to)) continue
    pairs.add(r.from + r.to)
    pairs.add(r.to + r.from)
    const reverse = view.rules.some(
      (other) => other.from === r.to && other.to === r.from,
    )
    const active = state.person.visited.includes(r.from) || r.action === 'chat'
    link(a, z, active ? teal : '#8c9f9b', twoWay(r) || reverse, t)
  }
  for (const z of view.zones) {
    const focus = z.id === b.zone.id
    c.save()
    if (!z.active) c.setLineDash([11, 9])
    const color = z.active ? z.color : '#738387'
    poly(
      z.points.map(map),
      color + (focus && arrived ? '68' : '34'),
      color,
      focus ? 6 : 4,
    )
    c.restore()
  }
  const suit = clothes(f, b.actor)
  c.save()
  c.setLineDash([1, 15])
  poly([...b.pts.slice(0, index + 1), position].map(map), null, suit.color, 7)
  c.restore()
  if (arrived)
    fade(1 - pulse, () => dot(x, y, 49 + 111 * pulse, null, suit.color, 7))
  for (const z of view.zones) {
    const [cx, cy] = places.get(z.id)
    const w = Math.max(114, Math.min(224, z.name.length * 15 + 61))
    const ly = cy + (cy > 402 ? 89 : -89)
    const lx = Math.max(w / 2 + 13, Math.min(824 - w / 2, cx))
    const color = z.active ? z.color : '#78888a'
    shadow(() => box(lx - w / 2, ly - 24, w, 48, '#fff', 16, color, 2.4), 3, 7)
    dot(lx - w / 2 + 23, ly, 9, color)
    label(z.name, lx + 11, ly + 1, 26, night, 710, 'center', 'Inter', w - 49)
  }
  const others = b.seen.filter((i) => i !== b.actor)
  for (const [j, i] of others.entries()) {
    const person = view.people[i]
    const [ax, ay] = map(person.at)
    const hidden = f.project.zones.some(
      (z) =>
        !places.has(z.id) &&
        map(center(z)).every((v, k) => Math.abs(v - [ax, ay][k]) < 1),
    )
    if (hidden) continue
    const near = 1 - step(Math.hypot(ax - x, ay - y), 24, 83)
    badge(ax + (j ? -1 : 1) * 62 * near, ay - 5, t, clothes(f, i), 0.71)
  }
  badge(x, y, t, suit, 0.93 + 0.13 * sin(pulse * Math.PI))
  const ptsWon = state.person.score - b.before.person.score
  if (ptsWon)
    group(
      x + (x > 635 ? -57 : 57),
      y - 32,
      () => {
        box(-40, -24, 80, 48, suit.color, 24, paper, 3)
        label('+' + ptsWon, 0, 1, 28, paper, 820, 'center')
      },
      pop((u - arrival + 0.03) * 9),
    )
  status(f, b, state, arrived, t)
  shadow(() => box(-2, -5, 1284, 92, '#fffefa'), 3, 8)
  brand(38, 42, 0.98)
  line(306, 23, 306, 63, '#d7e4dd', 2)
  label('Studio', 335, 44, 27, teal, 780)
  label(f.template.title, 691, 45, 34, ink, 700, 'center', 'Bitter', 450)
  dot(1030, 44, 8, teal)
  label('Austin, TX', 1053, 45, 25, ink, 660)
}
