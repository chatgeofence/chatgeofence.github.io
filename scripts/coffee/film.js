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
  path,
  box,
  sin,
  step,
  mix,
  pop,
  shadow,
  star,
  label,
  caps,
  cup,
  bean,
  leaf,
  check,
  brand,
  confetti,
  start,
} from './art.js'
import { street } from './world.js'
import { visits, stops, project } from './passport.js'
import { studio } from './map.js'

function scatter(t, light = false) {
  for (let i = 0; i < 14; i++) {
    const x = 46 + ((i * 631) % 1200),
      y = 35 + ((i * 431) % 650)
    if (x > 60 && x < 634 && y > 126 && y < 564) continue
    group(x, y + sin(t * 1.84 + i) * 8, () => {
      if (i % 2)
        bean(
          0,
          0,
          0.46 + 0.1 * (i % 5),
          t * 0.22 + i,
          light ? '#fac483' : '#8f503c',
        )
      else star(0, 0, 15 + 5 * sin(i + t * 2), gold, i + t * 0.31)
    })
  }
}
function greenery(t) {
  for (let i = 0; i < 11; i++) {
    const right = i < 6
    leaf(
      right ? 1217 : 73,
      758,
      1.5 + (i % 3) * 0.75,
      (i % 6) * 0.37 - 1 + sin(i * 3 + t) * 0.052,
      ['#6ab489', '#8ec575', '#268268'][i % 3],
      ['#2a7f66', '#4f9d67', '#0f685a'][i % 3],
    )
  }
}
function intro(t, d) {
  street(0, stops[0].name, t, d, true)
  const f = step(t, 0, 0.8)
  group(-40 + 40 * f, 0, () => {
    shadow(
      () =>
        path(
          'M-110 -10 H665 Q547 94 589 235 C650 449 549 505 637 737 H-110 Z',
          cream,
        ),
      9,
      19,
    )
    brand(69, 77, 1.15)
    group(67, 187, () => {
      caps('Austin, Texas', 4, 0, 22, teal)
      label('Coffee', 0, 94, 112, ink, 700, 'left', 'Bitter')
      label('Passport', 0, 207, 105, ink, 700, 'left', 'Bitter', 494)
      group(0, 0, () => {
        label('Two cafés. Two stamps.', 0, 320, 35, ink, 650)
        label('One tasting to unlock.', 0, 368, 35, ink, 650)
      })
    })
    leaf(6, 750, 1.62, 0.7)
    leaf(55, 762, 1.77, 1.17, '#63ad69', '#9cc95d')
    bean(462, 122, 0.83, 0.7 + sin(t) * 0.17)
    star(516, 164, 23 + 4 * sin(t * 2))
    bean(393, 645, 0.99, -0.77 + sin(t) * 0.12)
    bean(478, 620, 0.65, 0.4 + sin(t) * 0.13)
    star(337, 631, 19, gold, t * 0.3)
  })
}
function streetShot(index, t, d, ending = false) {
  street(index, stops[index].name, t, d, false, ending)
  const color = stops[index].color
  if (ending) confetti(t - 0.65, 640, 336)
  group(45, (ending ? 52 : 497) + 15 * (1 - step(t, 0, 0.6)), () => {
    const caption = ending
      ? 'Tasting claimed!'
      : ['First stop', 'Second stop', 'Final stop'][index]
    const sub = ending ? '40 points earned' : stops[index].name
    shadow(() => box(0, 0, ending ? 457 : 342, 137, paper, 24), 7, 17)
    box(18, 19, 9, 99, color, 6)
    label(caption, 48, 40, ending ? 31 : 26, color, 750)
    label(
      sub,
      47,
      92,
      ending ? 40 : 45,
      ink,
      700,
      'left',
      'Bitter',
      ending ? 390 : 277,
    )
  })
}
function stamp(x, y, i, t, active) {
  const color = stops[i].color
  group(
    x,
    y,
    () => {
      c.save()
      c.setLineDash([6, 6])
      dot(0, 0, 49, null, '#c7cec3', 3)
      c.restore()
      if (!active) label(i + 1, 0, 0, 38, '#a8b9ae', 750, 'center')
      else {
        const s = pop(t / 0.43)
        group(
          0,
          0,
          () => {
            dot(0, 0, 48, '#fffaf2', color, 5)
            dot(0, 0, 40, null, color, 2)
            if (i === 2) star(0, 0, 30, color)
            else bean(0, 0, 0.88, 0.53, color)
            dot(35, 33, 16, color, paper, 2)
            check(35, 33, 9, paper)
          },
          s,
          -0.19,
        )
      }
    },
    1,
  )
}
function phone(i, t) {
  const visit = visits[i],
    color = visit.zone.color,
    perk = i === 2
  const points = Math.round(mix(visit.before, visit.score, step(t, 1.1, 1.92)))
  box(0, 0, 1280, 720, perk ? ink : ['#f3e7c7', '#ebe5f9'][i])
  dot(967, 353, 452, perk ? '#296556' : i === 0 ? '#a7d8c3' : '#c5b6ee')
  dot(967, 353, 371, perk ? '#317466' : i === 0 ? '#82c5a9' : '#b4a0e1')
  scatter(t, perk)
  greenery(t)
  const headline = [
    ['First stamp', 'collected.'],
    ['Both stamps', 'collected.'],
    ['Your tasting', 'is unlocked!'],
  ][i]
  group(65, 0, () => {
    box(0, 104, 287, 61, perk ? gold : color, 31)
    label(
      '+' + visit.reward.points + ' points',
      143,
      135,
      33,
      perk ? ink : paper,
      800,
      'center',
    )
    label(
      headline[0],
      -2,
      253,
      79,
      perk ? paper : ink,
      700,
      'left',
      'Bitter',
      554,
    )
    label(
      headline[1],
      -2,
      346,
      79,
      perk ? paper : ink,
      700,
      'left',
      'Bitter',
      554,
    )
    const lines = [
      ['Next, visit Cold brew.', 'You can start at either café.'],
      ['Tasting notes chat is open.', 'Visit Rewards for the perk.'],
      ['Show your phone to the host', 'to claim the demo tasting.'],
    ][i]
    lines.forEach((line, j) =>
      label(
        line,
        0,
        446 + j * 48,
        34,
        perk ? cream : night,
        570,
        'left',
        'Inter',
        546,
      ),
    )
  })
  confetti(t - 1.02, 811 + i * 119, 312)
  const y =
    353 +
    5 * sin(1.5 * t) +
    36 * (1 - step(t, 0, 0.55)) +
    6 * sin(step(t, 1.05, 1.37) * Math.PI)
  group(
    929,
    y,
    () => {
      shadow(() => box(-213, -317, 426, 634, night, 54), 20, 31, '#14333255')
      box(-201, -305, 402, 610, paper, 44)
      box(-62, -294, 124, 22, night, 14)
      box(-183, -246, 366, 69, '#ffe5c5', 18)
      label('Coffee passport', 0, -210, 33, ink, 700, 'center', 'Bitter')
      label(project.people[0].name, -165, -131, 27, ink, 680)
      label(points + ' pts', 166, -131, 32, color, 830, 'right')
      for (let j = 0; j < 3; j++)
        stamp(
          (j - 1) * 119,
          -41,
          j,
          j === i ? t - 1 : 1,
          j < i || (j === i && t > 1),
        )
      group(0, 12 * (1 - step(t, 0.4, 1)), () => {
        box(-173, 39, 346, 144, '#fff', 18, '#d1dfdc', 2)
        label(visit.zone.name, -151, 76, 29, color, 790)
        const lines = perk
          ? ['Sample perk unlocked.', 'Show this to your host.']
          : ['Passport stamp from', visit.zone.name + '.']
        lines.forEach((line, j) =>
          label(line, -151, 119 + j * 34, 25, night, 530),
        )
      })
      if (visit.rooms.length) {
        box(-172, 205, 344, 53, teal, 18)
        path('M-135 220 H-106 V239 H-125 L-133 246 V239 H-135Z', null, paper, 3)
        label(visit.rooms[0].title, -88, 232, 26, paper, 680)
      } else label('1 of 2 stamps', 0, 231, 25, ink, 630, 'center')
      box(-55, 279, 110, 6, night, 5)
    },
    0.99,
    0.024 * sin(t * 1.2),
  )
}
function outro(t) {
  box(0, 0, 1280, 720, cream)
  dot(1057, 333, 404, '#fbd69c')
  scatter(t + 2)
  greenery(t)
  brand(73, 101, 1.28)
  label('Coffee', 67, 244, 96, ink, 700, 'left', 'Bitter')
  label('Passport', 67, 344, 96, ink, 700, 'left', 'Bitter')
  label('Bring the route to your town.', 72, 452, 36, ink, 600)
  group(74, 519, () => {
    box(0, 0, 406, 75, teal, 38)
    label('Use template', 43, 38, 35, paper, 750)
    group(344 + 6 * sin(t * 4), 38, () =>
      path('M-16 0 H15 M2 -13 L16 0 L2 13', null, paper, 5),
    )
  })
  group(
    942,
    348 + 6 * sin(2 * t),
    () => {
      shadow(() => box(-191, -174, 382, 348, paper, 27), 11, 27)
      dot(0, -48, 96, '#f9dfbc')
      for (let i = 0; i < 3; i++) stamp(-116 + i * 116, 103, i, t + 1, true)
      cup(0, -26, 1.62, t)
    },
    1,
    -0.12,
  )
  star(1129, 124, 36 + sin(t * 2) * 8, paper)
  star(732, 185, 33, gold)
}
const shots = [
  [0, intro],
  [4.5, (t, d) => streetShot(0, t, d)],
  [10.2, (t, d) => studio(0, t, d)],
  [15.6, (t) => phone(0, t)],
  [20.9, (t, d) => streetShot(1, t, d)],
  [26.4, (t, d) => studio(1, t, d)],
  [31.4, (t) => phone(1, t)],
  [36.8, (t, d) => studio(2, t, d)],
  [42.4, (t, d) => streetShot(2, t, d)],
  [47.6, (t) => phone(2, t)],
  [52.2, (t, d) => streetShot(2, t, d, true)],
  [55.8, outro],
]
export function frame(canvas, time) {
  start(canvas.getContext('2d'))
  if (time === 'cover') {
    street(0, stops[0].name, 4.95, 5.7)
    return
  }
  const i = shots.findLastIndex(([start]) => time >= start)
  const [begin, paint] = shots[i],
    end = shots[i + 1]?.[0] || 60
  const t = time - begin,
    d = end - begin
  c.save()
  c.scale(canvas.width / 1280, canvas.height / 720)
  paint(t, d)
  // A folded paper edge conceals the cut between street, Studio and phone.
  const cut = 0.235
  if ((i > 0 && t < cut) || (i < shots.length - 1 && d - t < cut)) {
    const x =
      t < cut
        ? mix(-110, 1440, step(t, 0, cut))
        : mix(-1550, -110, step(t, d - cut, d))
    group(x, 0, () => {
      c.transform(1, 0, 0.14, 1, 0, 0)
      box(0, 0, 1530, 720, '#f9e6b8')
      box(0, 0, 1500, 720, teal)
      box(0, 0, 126, 720, '#59b59a')
    })
  }
  c.restore()
}
