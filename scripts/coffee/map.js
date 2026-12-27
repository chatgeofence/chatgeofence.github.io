import {
  c,
  ink,
  paper,
  gold,
  teal,
  purple,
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
} from './art.js'
import { project, stops, visits } from './passport.js'
import { center } from '../../studio/model.js'
import { portrait } from './people.js'

// An illustrated street layer under the template's actual geofences.
const [x0, y0] = center(stops[0])
const projectPoint = ([a, b]) => [
  257 + (a - x0) * 98000,
  224 - (b - y0) * 113000,
]
const centers = stops.map((z) => projectPoint(center(z)))
export function blocks() {
  box(-90, 0, 1500, 800, '#f7f7ef')
  group(
    440,
    352,
    () => {
      for (let i = -5; i < 7; i++)
        for (let j = -5; j < 6; j++) {
          const x = i * 146,
            y = j * 105
          const park = (i + 10 * j + 68) % 9 === 0
          box(x, y, 126, 87, park ? '#c8e5cb' : '#e8eae3', 6)
          if (park) {
            for (let n = 0; n < 8; n++)
              dot(
                x + 19 + ((53 * n) % 90),
                y + 19 + ((n * 22) % 60),
                7 + (n % 4),
                '#aed5b7',
              )
            line(x + 2, y + 27, x + 117, y + 82, '#e0f0da', 5)
          } else {
            const cut = 31 + ((i * 7 + j * 13 + 383) % 38)
            box(x + 7, y + 7, cut, 73, '#dce1dc', 4)
            box(x + cut + 15, y + 7, 104 - cut, 33, '#dbdfdc', 3)
            box(x + cut + 15, y + 46, 104 - cut, 34, '#d8dedc', 3)
          }
        }
      line(-148, -584, -148, 521, '#fff7de', 17)
      line(-143, -584, -143, 521, '#fad795', 3)
      line(-900, 300, 1100, 300, '#fff6d5', 17)
    },
    1,
    0.26,
  )
  path(
    'M-40 548 Q120 530 189 696 Q243 797 600 791 Q970 771 1340 564',
    null,
    '#c7e2ca',
    97,
  )
  path(
    'M-40 548 Q120 530 189 696 Q243 797 600 791 Q970 771 1340 564',
    null,
    '#a2d6df',
    71,
  )
  line(79, 470, 5, 626, paper, 23)
}
function face(x, y, t, s = 1) {
  group(
    x,
    y,
    () => {
      shadow(() => dot(0, 0, 39, purple, paper, 5), 5, 9)
      c.beginPath()
      c.arc(0, 0, 36, 0, Math.PI * 2)
      c.clip()
      dot(0, 46, 31, '#986ee9')
      line(-12, 19, 20, 43, gold, 6)
      group(2, 1, () => portrait(t), 0.73)
    },
    s,
  )
}
function status(i, done, t) {
  const visit = visits[i]
  shadow(() => box(873, 122, 367, 548, '#fffefa', 28), 10, 24)
  group(901, 162, () => {
    caps('Simulation', 0, 5, 17, teal)
    face(28, 70, t, 0.7)
    label(project.people[0].name, 73, 70, 32, ink, 780)
    const points = done ? visit.score : visit.before
    box(200, 43, 110, 54, '#f1ebff', 20)
    label(points + ' pts', 255, 70, 25, purple, 790, 'center')
    line(0, 123, 303, 123, '#dbe4e0', 2)
    stops.forEach((z, k) => {
      const y = 179 + k * 63
      const active = k < i || (k === i && done)
      dot(18, y, 17, active ? z.color : paper, active ? z.color : '#b5c4bf', 3)
      if (active) check(18, y, 11, paper)
      label(z.name, 54, y, 28, k === i ? z.color : ink, active ? 750 : 520)
    })
    const first = ['Walk to', 'Next stop', 'Head to']
    const arrived = ['First stamp', 'Both stamps', 'Tasting perk']
    const subtitle = ['collected', 'collected', 'unlocked']
    const color = visit.zone.color
    box(-4, 364, 319, 118, done ? color : '#f1f4ee', 16)
    label(done ? arrived[i] : first[i], 19, 401, 31, done ? paper : night, 740)
    label(
      done ? subtitle[i] : visit.zone.name,
      19,
      442,
      31,
      done ? paper : night,
      740,
    )
  })
}
function route(start, end, color, f, dash = true) {
  const [x, y] = start,
    [a, b] = end
  const dx = a - x,
    dy = b - y
  c.save()
  if (dash) c.setLineDash([10, 10])
  line(x, y, mix(x, a, f), mix(y, b, f), color, 4)
  c.restore()
  if (f > 0.52)
    group(
      (x + a) / 2,
      (y + b) / 2,
      () => {
        dot(0, 0, 19, color, paper, 3)
        path('M-8 0 L8 0 M1 -7 L8 0 L1 7', null, '#fff', 3)
      },
      1,
      Math.atan2(dy, dx),
    )
}
export function studio(i, t, duration) {
  const visit = visits[i]
  const progress = step(t, 0.35, duration * 0.73)
  const frame = visit.frames[Math.round(progress * 100)]
  const done = frame.inside
  const [mx, my] = projectPoint(frame.at)
  const [gx, gy] = centers[i]
  const entry = visit.frames.findIndex((f) => f.inside)
  const trigger =
    0.35 +
    (duration * 0.73 - 0.35) *
      (0.5 - Math.sin(Math.asin(1 - (2 * entry) / 100) / 3))
  const pulse = step(t, trigger, trigger + 1.3)
  blocks()
  // Connection arrows mirror the project rules. The dotted purple trace follows Taster.
  for (const r of project.rules) {
    const a = stops.findIndex((s) => s.id === r.from),
      b = stops.findIndex((s) => s.id === r.to)
    const on = a < i || (a === i && done)
    route(centers[a], centers[b], on ? stops[a].color : '#9eafaf', 1)
  }
  for (let k = 0; k < 3; k++) {
    const z = stops[k],
      color = z.color
    poly(
      z.points.map(projectPoint),
      color + (k === i && done ? '69' : '32'),
      color,
      k === i ? 6 : 4,
    )
  }
  c.save()
  c.setLineDash([1, 15])
  poly(
    visit.frames
      .slice(0, Math.round(progress * 100) + 1)
      .map((f) => projectPoint(f.at)),
    null,
    purple,
    7,
  )
  c.restore()
  if (done) {
    fade(1 - pulse, () =>
      dot(gx, gy, 52 + 100 * pulse, null, visit.zone.color, 7),
    )
    fade(0.34 + 0.1 * sin(t * 6), () =>
      dot(mx, my, 52 + 4 * sin(t * 6), '#fff'),
    )
  }
  centers.forEach(([x, y], k) => {
    const z = stops[k]
    if (k === 1 && i === 0) x += 186
    const cy = y + (k === 1 ? (i === 0 ? 0 : 108) : k === 0 ? -91 : -87)
    const w = k === 2 ? 180 : 211
    shadow(() => box(x - w / 2, cy - 25, w, 50, '#fff', 17, z.color, 2.4), 3, 7)
    dot(x - w / 2 + 25, cy, 9, z.color)
    label(z.name, x + 10, cy, 26, night, 710, 'center')
  })
  face(mx, my, t, 0.95 + 0.13 * sin(pulse * Math.PI))
  if (done)
    group(
      gx + (i === 2 ? -67 : 59),
      gy - 41,
      () => {
        box(-42, -25, 84, 50, visit.zone.color, 25, paper, 3)
        label('+' + visit.reward.points, 0, 1, 29, paper, 820, 'center')
      },
      pop((t - trigger + 0.22) / 0.52),
    )
  status(i, done, t)
  shadow(() => box(-2, -5, 1284, 92, '#fffefa'), 3, 8)
  brand(38, 42, 0.98)
  line(306, 23, 306, 63, '#d7e4dd', 2)
  label('Studio', 335, 44, 27, teal, 780)
  label('Coffee passport', 641, 45, 34, ink, 700, 'center', 'Bitter')
  dot(1030, 44, 8, teal)
  label('Austin, TX', 1053, 45, 25, ink, 660)
}
