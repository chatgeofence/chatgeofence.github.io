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
  box,
  sin,
  path,
  step,
  mix,
  pop,
  shadow,
  star,
  label,
  caps,
  check,
  brand,
  confetti,
  start,
  leaf,
  fade,
} from '../coffee/art.js'
import { walkthrough } from './simulation.js'
import { emblem } from './emblems.js'
import { street, clothes, motif } from './world.js'
import { studio, badge, clock } from './map.js'

function words(
  text,
  x,
  y,
  width,
  size,
  lineHeight,
  max,
  font = 'Inter',
  weight = 600,
) {
  for (let pt = size; pt >= 22; pt--) {
    const lines = []
    c.font = weight + ' ' + pt + 'px ' + font
    for (const word of text.split(' ')) {
      const last = lines.at(-1)
      if (!last || c.measureText(last + ' ' + word).width > width)
        lines.push(word)
      else lines[lines.length - 1] += ' ' + word
    }
    if (lines.length > max) continue
    lines.forEach((v, i) =>
      label(v, x, y + i * lineHeight, pt, ink, weight, 'left', font, width),
    )
    return lines.length
  }
  throw Error('Text overflow: ' + text)
}
function fronds(t, offset = 0) {
  for (const s of [-1, 1])
    group(s === 1 ? 0 : 1280, 740 + offset, () => {
      c.scale(s, 1)
      leaf(22, 18, 2.8, 0.07 + 0.04 * sin(2 * t), '#217c67', ink)
      leaf(58, 34, 2.2, 0.7 + 0.06 * sin(t), '#77ba7c', '#409668')
    })
}
function heading(f, t, end) {
  const b = f.beats[f.cover]
  if (!end) {
    street(f, b, t, 4.5, 'title')
    path('M0 0H689Q563 172 621 380Q657 582 550 720H0Z', cream)
  } else {
    box(0, 0, 1280, 720, cream)
    dot(1061, 357, 413, f.color + '34')
    group(
      934,
      352 + sin(t * 2) * 6,
      () => {
        shadow(() => box(-196, -191, 392, 382, paper, 34), 13, 29)
        dot(0, -48, 111, f.color + '25')
        emblem(f.icon, 0, -46, 1.06, t, f.color)
        for (let i = 0; i < 3; i++)
          group(
            (i - 1) * 105,
            117,
            () => {
              dot(0, 0, 36, [teal, f.color, '#b64d20'][i])
              check(0, 0, 22, cream)
            },
            0.97 + 0.05 * sin(4 * t - i),
          )
      },
      1,
      -0.12,
    )
    fronds(t, 135)
    star(1138, 120, 36 + sin(3 * t) * 7, paper)
    star(728, 163, 32, gold)
  }
  brand(67, 78, 1.18)
  const [head, ...tail] = f.template.title.split(' ')
  const second = tail.map((w) => w[0].toUpperCase() + w.slice(1)).join(' ')
  const theme =
    f.template.topic === 'Security'
      ? 'Practice drill'
      : f.template.topic === 'Asset Tracking'
        ? 'Phone check-ins'
        : f.template.topic
  caps(theme + '  /  Austin', 68, 169, 21, f.color)
  const rise = end ? 0 : 21 * (1 - step(t, 0, 0.72))
  label(head, 62, 266 + rise, 98, ink, 700, 'left', 'Bitter', 512)
  label(second, 62, 365 + rise, 96, ink, 700, 'left', 'Bitter', 515)
  if (!end) {
    words(f.hook, 68, 490, 478, 39, 49, 3)
    star(513, 102, 27 + sin(3 * t) * 5, gold)
  } else {
    label(f.outro, 70, 452, 36, ink, 600, 'left', 'Inter', 552)
    group(74, 519, () => {
      box(0, 0, 406, 75, teal, 38)
      label('Use template', 43, 38, 35, paper, 750)
      group(344 + 6 * sin(t * 4), 38, () =>
        path('M-16 0 H15 M2 -13 L16 0 L2 13', null, paper, 5),
      )
    })
  }
}
function world(f, b, t, d) {
  street(f, b, t, d)
  const signature = b.time ? b.who + '  •  ' + clock(b.time) : b.who
  const context = !b.shots.includes('P')
  group(45, 543 + 28 * (1 - step(t, 0, 0.5)), () => {
    shadow(() => box(0, 0, context ? 1190 : 423, 135, paper, 20))
    if (context) {
      line(425, 20, 425, 115, '#d7e4dd', 3)
      words(b.caption, 454, 43, 713, 30, 43, 2)
    }
    box(0, 10, 10, 115, f.color, 5)
    label(signature, 32, 39, 26, f.color, 780, 'left', 'Inter', 365)
    label(b.where, 30, 88, 45, ink, 700, 'left', 'Bitter', 363)
  })
  if (b.order === f.beats.length - 1 && f.template.topic === 'Games')
    confetti(t - d * 0.56, 622, 210)
}
function phone(f, b, t, d) {
  const { person, notes, rooms } = b.after
  const room = b.who === 'Manager' ? rooms[0] : rooms.at(-1)
  const item = notes.at(-1)
  const color = f.color
  const outfit = clothes(f, b.actor)
  const final = b.order === f.beats.length - 1
  const chatOnly = !item && room
  const dialog = {
    Tower: 'MOON. What is your word?',
    Library: 'GARDEN. Meet at Moon garden!',
    Control: 'Driver, please wait in Holding.',
    Booth: 'Both teams, invite visitors to Booth.',
    Hub: 'I’m at Hub with BOX-42.',
  }
  // These bubbles illustrate messages typed by the person who can write here.
  const chat =
    room?.canSend && (chatOnly || f.icon === 'radio') && dialog[b.where]
  const body =
    chat ||
    item?.note ||
    (b.time === '14:00'
      ? 'Lunch hours have ended.'
      : b.where === 'Night post'
        ? 'Night post check-in sent to Desk.'
        : b.title)
  box(0, 0, 1280, 720, cream)
  dot(989, 364, 493, color + '26')
  dot(1002, 351, 396, color + '33')
  fronds(t, 153)
  for (let i = 0; i < 4; i++)
    star(
      733 + i * 158,
      125 + (i % 2) * 470,
      16 + sin(3 * t + i) * 5,
      i % 2 ? gold : paper,
    )
  brand(63, 74, 1.09)
  const tag = b.time
    ? clock(b.time)
    : f.template.topic === 'Games'
      ? person.score + ' points'
      : f.template.topic === 'Security'
        ? 'Practice drill'
        : 'On the phone'
  group(
    65,
    155,
    () => {
      box(0, 0, 247, 56, color, 28)
      label(tag, 124, 29, 27, paper, 775, 'center')
    },
    0.95 + 0.05 * pop(t / 0.55),
  )
  const n = words(b.title, 61, 296, 552, 65, 74, 2, 'Bitter', 700)
  words(b.caption, 65, n === 2 ? 456 : 416, 574, 33, 43, 4)
  group(
    951,
    360 + 16 * (1 - step(t, 0, 0.66)),
    () => {
      shadow(() => box(-224, -320, 448, 640, night, 54), 18, 29, '#14333255')
      box(-212, -308, 424, 616, paper, 44)
      box(-62, -296, 124, 22, night, 14)
      box(-195, -249, 390, 65, color + '22', 17)
      label(f.template.title, 0, -215, 33, ink, 700, 'center', 'Bitter', 364)
      badge(-152, -121, t, outfit, 0.77)
      label(b.who, -101, -121, 30, ink, 730, 'left', 'Inter', 240)
      group(
        139,
        -123,
        () => emblem(motif(f, b), 0, 0, 0.56, t, color),
        pop((t - 0.24) / 0.54),
      )
      group(0, 18 * (1 - step(t, 0.18, 0.75)), () => {
        box(-184, -60, 368, 236, chat ? color + '15' : '#fff', 20, '#d1dfdc', 2)
        label(
          chat ? 'You  •  ' + room.title : b.where,
          -164,
          -20,
          29,
          color,
          800,
          'left',
          'Inter',
          330,
        )
        words(body, -164, 30, 324, 27, 31, 5, 'Inter', 540)
      })
      if (room) {
        box(-184, 199, 368, 59, teal, 17)
        path('M-160 217H-132V236H-150L-157 244V236H-160Z', null, paper, 3)
        label(room.title, -109, 229, 26, paper, 685, 'left', 'Inter', 272)
      } else {
        const hint = b.time
          ? clock(b.time)
          : f.template.topic === 'Games'
            ? person.score + ' points'
            : final
              ? 'Final stop'
              : 'Check-in'
        label(hint, 0, 231, 27, color, 740, 'center')
      }
      box(-56, 278, 112, 6, night, 5)
    },
    0.99,
    0.025 * sin(t * 1.4),
  )
  if (final && f.template.topic === 'Games') confetti(t - 0.16, 666, 112)
}

const shotsByType = { W: world, M: studio, P: phone }
export function createFilm(slug) {
  const film = walkthrough(slug)
  const body = film.beats.flatMap((b) =>
    [...b.shots].map((type) => ({
      weight: type === 'P' ? 1.25 : type === 'M' ? 1 : 0.86,
      paint: (t, d) => shotsByType[type](film, b, t, d),
    })),
  )
  const total = body.reduce((sum, b) => sum + b.weight, 0)
  let elapsed = 4.5
  const shots = [
    { begin: 0, length: 4.5, paint: (t) => heading(film, t, false) },
  ]
  for (const shot of body) {
    const length = (51.3 * shot.weight) / total
    shots.push({ ...shot, length, begin: elapsed })
    elapsed += length
  }
  shots.push({ begin: 55.8, length: 4.2, paint: (t) => heading(film, t, true) })
  function frame(canvas, time) {
    start(canvas.getContext('2d'))
    if (time === 'cover') {
      street(film, film.beats[film.cover], 3, 4, 'cover')
      return
    }
    const { begin, length, paint } = shots.findLast((s) => time >= s.begin)
    const t = time - begin
    c.save()
    paint(t, length)
    const cut = 0.205
    if ((begin && t < cut) || (begin < 55.8 && length - t < cut)) {
      const x =
        t < cut
          ? mix(-110, 1440, step(t, 0, cut))
          : mix(-1550, -110, step(t, length - cut, length))
      group(x, 0, () => {
        c.transform(1, 0, 0.14, 1, 0, 0)
        box(0, 0, 1530, 720, gold)
        box(0, 0, 1500, 720, film.color)
        box(0, 0, 126, 720, '#ffffff40')
      })
    }
    c.restore()
  }
  return { shots, frame }
}
