import {
  c,
  ink,
  cream,
  paper,
  gold,
  blush,
  teal,
  night,
  group,
  oval,
  dot,
  line,
  poly,
  path,
  box,
  sin,
  cos,
  step,
  mix,
  clamp,
  shadow,
  star,
  label,
  fade,
  grad,
} from '../coffee/art.js'
import { taster, host } from '../coffee/people.js'
import {
  skyline,
  prism,
  plane,
  tree,
  plant,
  windowPane,
  neighbors,
  lane,
} from '../coffee/world.js'
import { emblem, flag } from './emblems.js'

const q = 0.395
function tint(a, b, v) {
  return (
    '#' +
    [1, 3, 5]
      .map((i) =>
        Math.round(
          mix(
            parseInt(a.slice(i, i + 2), 16),
            parseInt(b.slice(i, i + 2), 16),
            v,
          ),
        )
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')
  )
}
export function clothes(film, actor) {
  const [, alt, third] = [
    null,
    film.color.startsWith('#2') || film.icon === 'radio'
      ? '#b74328'
      : '#215aac',
    '#1a755c',
  ]
  const color = [film.color, alt, third][actor]
  const work = film.template.topic === 'Asset Tracking'
  const formal = work || film.template.topic === 'Security'
  const hat =
    work && film.icon === 'tool'
      ? 'hard'
      : work ||
          actor === 1 ||
          ['shield', 'gate', 'horn', 'baton', 'flag'].includes(film.icon)
        ? 'cap'
        : ''
  return {
    hat,
    skin: ['#e59562', '#a75c3d', '#edb273'][actor],
    hair: ['#382334', '#301f22', '#633728'][actor],
    color,
    dark: tint(color, night, 0.42),
    hatColor: hat === 'hard' ? gold : color,
    vest: formal,
  }
}
export function motif(film, b) {
  return (
    {
      'Bird mural': 'bird',
      'Leaf mural': 'leaf',
      Gallery: 'art',
      'Day post': 'clock',
      'Night post': 'clock',
      Packing: 'box',
      Transit: 'box',
      Venue: 'art',
    }[b.where] || film.icon
  )
}
function colors(f, b) {
  const special = {
    'Blue fountain': '#295cb4',
    'Blue bay': '#2861aa',
    'Gold bay': '#ad6509',
    'Red garden': '#bd3342',
    'Owl base': '#4d4893',
    'Fox base': '#b64520',
    'Moon garden': '#513781',
    'Day post': '#b76812',
    'Night post': '#39317e',
    'Bird mural': '#ae424c',
    'Leaf mural': '#1b7c57',
  }
  const color =
    special[b.where] ||
    (b.index === f.beats[f.cover].index
      ? f.color
      : [f.color, teal, '#a64432', '#4752a1'][b.index % 4])
  return [
    color,
    tint(color, night, 0.59),
    tint(color, cream, 0.72),
    tint(color, cream, 0.4),
  ]
}
function plaque(name, col, base = -218) {
  box(19, base, 338, 66, col, 11, cream, 5)
  label(name, 188, base + 35, 41, paper, 700, 'center', 'Bitter', 308)
}
function bunting(t, h) {
  path('M-150 ' + (h - 27) + ' q204 92 483 -15', null, ink, 3)
  for (let i = 0; i < 12; i++) {
    const f = (i + 0.5) / 12
    const x = -150 + 408 * f + 75 * f * f,
      y = h - 27 + 184 * f - 199 * f * f
    poly(
      [
        [x - 15, y - 3],
        [x + 13, y + 2],
        [x + 8 * sin(t * 4 + i), y + 33],
      ],
      [blush, gold, teal, '#9963c7'][i % 4],
    )
  }
}
function arch(f, b, t) {
  const [col, dark, light] = colors(f, b)
  tree(431, 42, 1.24, t, 1)
  tree(320, 21, 0.98, t, 2)
  for (const x of [0, 328]) {
    prism(x, x * q, 46, 58, 256, light, col, dark)
    for (let j = 0; j < 3; j++)
      prism(x - 4, x * q - 14 - j * 80, 54, 66, 13, cream, gold, col)
  }
  prism(-9, -217, 392, 73, 68, light, col, dark)
  plane(0, 0, false, () => {
    plaque(b.where, col, -284)
    for (let i = 0; i < 12; i++)
      for (let j = 0; j < 2; j++)
        box(47 + i * 23.4, -22 + j * 11, 24, 11, (i + j) % 2 ? night : paper)
    if (f.icon === 'assembly') emblem('assembly', 186, -106, 0.94, t)
    else bunting(t, -154)
  })
  flag(365, -166, t, col, 0.95)
}
function market(f, b, t) {
  const [col, dark, light] = colors(f, b)
  const truck = f.icon === 'sandwich'
  if (truck) {
    prism(360, 124, 134, 190, 171, cream, col, dark)
    plane(360, 124, false, () => {
      windowPane(18, -149, 95, 78, dark)
      box(5, -25, 122, 11, cream)
      dot(105, -36, 8, gold)
    })
    plane(494, 177, true, () => {
      box(12, -148, 164, 79, '#33616a', 5, cream, 5)
      for (const x of [22, 164]) dot(x, -39, 14, gold)
      box(-5, -27, 200, 22, ink, 5)
    })
    for (const x of [64, 409])
      plane(x, x * q, false, () => {
        dot(0, -10, 46, night)
        dot(0, -10, 28, paper)
        dot(0, -10, 14, col)
      })
  }
  const off = truck ? 46 : 0
  group(0, -off, () => {
    prism(0, 0, 370, truck ? 129 : 217, 221, light, light, col)
    plane(370, 370 * q, true, () => {
      if (!truck) windowPane(45, -164, 123, 119, dark)
    })
    plane(0, 0, false, () => {
      box(0, -210, 370, 210, col)
      box(28, -169, 314, 110, dark, 4, cream, 6)
      for (let i = 0; i < 6; i++) {
        const x = 56 + i * 51
        line(x, -166, x, -147 + (i % 2) * 9, ink, 3)
        dot(x, -145 + (i % 2) * 9, 8, gold)
      }
      if (b.time !== '14:00') group(188, -51, () => host(0, 0, t), 0.64)
      else {
        box(27, -171, 315, 113, light)
        for (let k = 0; k < 6; k++)
          line(29, -158 + k * 17, 340, -158 + k * 17, col, 2)
      }
      box(2, -68, 366, 68, col)
      box(-8, -76, 386, 15, cream, 4)
      for (let j = 0; j < 2; j++)
        emblem(motif(f, b), 83 + j * 200, -28, 0.29, t, col)
      plaque(b.where, dark, -270)
    })
    for (let i = 0; i < 12; i++) {
      const x = i * 32 - 8,
        y = x * q - 204
      const color = i % 2 ? cream : col
      poly(
        [
          [x, y],
          [x + 33, y + 33 * q],
          [x - 13, y + 33 * q + 41],
          [x - 46, y + 41],
        ],
        color,
      )
      plane(x - 46, y + 41, false, () =>
        box(0, 0, 32, 18, i % 2 ? '#ffdca2' : dark, [0, 0, 13, 13]),
      )
    }
  })
  if (!truck) bunting(t, -297)
}
function cargo(x, y, k, s = 1) {
  group(
    x,
    y,
    () => {
      const col =
        k === 'B-12' ? '#3566b1' : k === 'G-04' ? '#d5901a' : '#be703f'
      prism(
        0,
        0,
        93,
        70,
        78,
        tint(col, cream, 0.5),
        col,
        tint(col, night, 0.44),
      )
      plane(0, 0, false, () => {
        box(34, -76, 23, 76, '#f4d894')
        box(9, -59, 75, 37, cream, 3)
        label(k, 46, -39, 18, ink, 850, 'center', 'Inter', 67)
      })
      line(36, -64, 106, -92, cream, 9)
    },
    s,
  )
}
function depot(f, b, t) {
  const [col, dark, light, mid] = colors(f, b)
  const id =
    {
      tool: 'KIT-07',
      box: 'BOX-42',
      crates:
        b.who.includes('Gold') || b.where === 'Gold bay' ? 'G-04' : 'B-12',
      camera: 'CASE',
      art: 'ART',
    }[f.icon] || 'BAY'
  prism(0, 0, 384, 221, 244, cream, light, mid)
  plane(384, 384 * q, true, () => {
    for (let i = 0; i < 11; i++)
      line(14 + 19 * i, -237, 14 + 19 * i, -3, col, 3)
    for (let j = 0; j < 2; j++) windowPane(24 + 99 * j, -147, 80, 75, dark)
  })
  prism(-10, -240, 405, 240, 20, light, col, dark)
  plane(0, 0, false, () => {
    box(29, -162, 327, 162, dark, 5, cream, 7)
    for (let n = 0; n < 3; n++) {
      box(42 + 110 * n, -151, 91, 147, ink, 2)
      box(43 + 110 * n, -129, 91, 13, gold)
    }
    const h = 58 + 15 * sin(t * 0.82)
    box(28, -164, 329, h, col)
    for (let dy = 8; dy < h; dy += 13)
      line(30, -164 + dy, 356, -164 + dy, light, 3)
    plaque(b.where, col, -236)
    for (let x of [15, 369])
      for (let j = 0; j < 4; j++)
        box(x - 8, -22 * j - 21, 16, 22, j % 2 ? ink : gold)
  })
  if (f.icon === 'gate') {
    group(
      202,
      150,
      () => emblem('gate', 0, 0, 1.6, 0, col),
      1,
      b.where === 'Bay' ? -1 : 0,
    )
  } else if (f.icon === 'camera') {
    plane(198, 124, false, () => {
      box(0, -120, 149, 128, night, 15, cream, 4)
      box(47, -140, 61, 21, ink, 5)
      emblem('camera', 75, -55, 0.72, t)
    })
  } else if (f.icon === 'tool') {
    prism(195, 147, 154, 71, 78, blush, '#cf552d', '#813831')
    plane(195, 147, false, () => {
      box(42, -100, 78, 24, ink, 6)
      box(0, -58, 154, 9, night)
      box(11, -62, 23, 22, gold, 4)
      box(121, -62, 23, 22, gold, 4)
      label(id, 78, -24, 29, cream, 790, 'center')
    })
  } else {
    cargo(164, 100, id, 1.23)
    if (f.icon !== 'box') {
      cargo(292, 134, id, 0.91)
      cargo(292, 60, id, 0.86)
    }
  }
  if (f.icon === 'tool' && b.where === 'Job site') {
    for (const x of [-81, 463]) {
      group(x, x * q + 70, () => {
        oval(0, 0, 36, 9, ink)
        path('M-23 0L0 -74L23 0Z', blush)
        path('M-11 -38H11L16 -21H-16Z', paper)
      })
    }
  }
}
function building(f, b, t) {
  const [col, dark, light, mid] = colors(f, b)
  const mural = f.icon === 'wave' || b.where === 'Display'
  const tower = b.where === 'Tower' || b.where === 'Control'
  const observatory = ['Vault', 'Moon garden', 'Decoder'].includes(b.where)
  const office = f.template.topic === 'Security'
  prism(0, 0, 373, 213, 232, light, light, mid)
  plane(373, 373 * q, true, () => {
    box(0, -19, 213, 19, dark)
    for (let j = 0; j < 3; j++) windowPane(18 + 65 * j, -170, 49, 120, dark)
  })
  prism(-9, -230, 391, 231, 21, cream, col, dark)
  if (tower) {
    const x = 267
    prism(x - 59, -250, 114, 96, 38, light, col, dark)
    emblem('radio', x + 31, -339, 1.09, t, col)
    for (let i = 0; i < 2; i++)
      oval(
        x + 31,
        -382,
        92 + 26 * i,
        33 + 12 * i,
        null,
        0,
        '#ffffff95',
        3 + sin(t * 4 + i),
      )
  } else if (observatory) {
    oval(286, -250, 121, 43, dark)
    path('M165 -253 A121 113 0 0 1 407 -253 Q266 -183 165 -253', col)
    path('M183 -275 Q196 -350 278 -359 Q201 -313 234 -242', mid)
    group(
      272,
      -310,
      () => {
        box(0, -23, 144, 46, night, 7)
        box(108, -27, 32, 54, gold, 5)
        box(144, -30, 15, 60, dark, 6)
      },
      1,
      -0.46 + 0.05 * sin(t),
    )
    star(442, -377, 12 + sin(t * 3) * 4, paper)
  } else if (f.icon === 'flag') flag(264, -249, t, col)
  else {
    prism(232, -295, 86, 55, 28, cream, mid, col)
    for (let j = 0; j < 6; j++)
      line(245 + 12 * j, -324 + 5 * j, 283 + 12 * j, -339 + 5 * j, col, 4)
  }
  plane(0, 0, false, () => {
    box(0, -15, 373, 15, dark)
    if (mural) {
      box(4, -168, 365, 166, col)
      for (let i = 0; i < 5; i++)
        poly(
          [
            [i * 74, -165],
            [i * 74 + 70, -165],
            [i * 74 + 20, 0],
          ],
          i % 2 ? mid : light,
        )
      dot(189, -83, 78, cream)
      emblem(motif(f, b), 189, -81, 0.87, t, col)
    } else {
      windowPane(52, -152, 82, 143, dark)
      dot(117, -68, 6, gold)
      windowPane(162, -148, 174, 106, dark)
      if (f.icon === 'bag') {
        dot(249, -95, 57, paper)
        emblem('bag', 249, -97, 0.65, t, col)
      }
      if (office)
        for (let j = 0; j < 4; j++)
          line(179 + j * 42, -140, 179 + j * 42, -47, cream, 3)
      if (
        ['gate', 'clock', 'shield', 'badge', 'radio', 'orbit'].includes(f.icon)
      ) {
        dot(249, -95, 57, paper, cream, 3)
        emblem(motif(f, b), 249, -94, 0.58, t, col)
      }
    }
    plaque(b.where, col, -226)
  })
  if (f.icon === 'gate') {
    group(246, 151, () => emblem('gate', 0, 0, 1.29, t, col))
  }
  if (f.icon === 'bag' || f.icon === 'badge') {
    for (let j = 0; j < 11; j++) {
      const x = j * 33 - 1
      const shade = j % 2 ? cream : col
      poly(
        [
          [x, q * x - 166],
          [x + 34, q * (x + 34) - 166],
          [x - 8, q * (x + 34) - 139],
          [x - 42, q * x - 139],
        ],
        shade,
      )
      plane(x - 42, q * x - 139, false, () =>
        box(0, 0, 33, 14, j % 2 ? '#f6c5a2' : dark, [0, 0, 11, 11]),
      )
    }
  }
  if (office && f.icon !== 'gate') plant(348, 164, 1.25)
}
export function street(f, b, t, d, mode = 'walk') {
  const cover = mode === 'cover',
    title = mode === 'title',
    still = cover || title
  const [col, dark, light] = colors(f, b)
  const progress = still ? 1 : step(t, 0.08, d * 0.82)
  const u = mix(-340, 93, progress),
    v = mix(105, 66, progress)
  const stride = clamp(progress * 19) * clamp((1 - progress) * 10)
  const lift = still ? 0.76 : step(t, d * 0.64, d * 0.88)
  const late = f.icon === 'clock' && b.time >= '17:55'
  skyline(t)
  if (late) {
    box(0, 0, 1280, 720, grad(0, 486, '#333065ed', '#fb945247'))
    dot(241, 110, 54, cream)
    dot(264, 95, 51, '#52507e')
    for (let i = 0; i < 13; i++)
      star((i * 191) % 1280, 14 + ((i * 29) % 132), 5 + 2 * sin(i + t), paper)
  }
  const x = title ? 759 : cover ? 455 : mix(755, 517, progress)
  const high = [
    'Owl base',
    'Fox base',
    'Tower',
    'Control',
    'Vault',
    'Decoder',
    'Moon garden',
  ].includes(b.where)
  const y =
    (title ? 430 : cover ? 410 : mix(478, 407, progress)) +
    (high ? (title ? 0 : cover ? 72 : 62) : 0)
  const scale =
    (title ? 0.85 : cover ? 1.14 : mix(0.9, 1.09, progress)) *
    (high && !title ? 0.92 : 1)
  group(
    x,
    y,
    () => {
      lane(-51, 250, late ? '#c8b8be' : '#f1d9b3')
      lane(165, 38, '#bd9374')
      lane(171, 8, cream)
      lane(199, 219, late ? '#49536b' : '#65827e')
      lane(418, 290, '#e6b580')
      plane(0, 0, false, () => {
        for (let i = -14; i < 16; i++) {
          line(i * 87, 0, i * 87 - 209, 165, '#d6ae86', 2)
          box(i * 117, 302, 67, 8, cream)
        }
        line(-1120, 112, 1080, 112, '#d6ae86', 2)
        for (let i = 0; i < 7; i++)
          box(-327 - i * 37, 214 + i * 27, 120, 17, '#fff9debd')
      })
      neighbors(t)
      poly(
        [
          [-72, 32],
          [302, 207],
          [602, 66],
          [228, -74],
        ],
        '#69443139',
      )
      if (
        ['assembly', 'baton'].includes(f.icon) ||
        ['Red garden', 'Blue fountain', 'Lookout', 'Courtyard'].includes(
          b.where,
        )
      )
        arch(f, b, t)
      else if (f.template.topic === 'Marketing' && f.icon !== 'bag')
        market(f, b, t)
      else if (
        (f.template.topic === 'Asset Tracking' && b.where !== 'Display') ||
        ['Bay', 'Holding'].includes(b.where)
      )
        depot(f, b, t)
      else building(f, b, t)
      plant(-26, 10, 1.1)
      tree(724, 147, 1.06, t, 1)
      tree(-543, -91, 1.22, t, 1)
      if (f.icon === 'crates')
        cargo(366, 274, b.where === 'Gold bay' ? 'G-04' : 'B-12', 1.12)
      else plant(383, 248, 1.42)
      // The projecting sign carries the same illustration as the phone and closing card.
      group(-104, -174, () => {
        line(106, -41, 0, 0, dark, 10)
        line(0, -2, 0, 34, ink, 5)
        shadow(() => dot(0, 39, 61, cream, col, 6))
        emblem(motif(f, b), 0, 39, 0.58, t, col)
      })
      fade(step(progress, 0.68, 0.96), () => {
        oval(32, 66, 108 + 6 * sin(t * 4), 48, col + '55', 0, col, 4)
        oval(32, 66, 97, 40, null, 0, paper, 3)
      })
      const outfit = clothes(f, b.actor)
      if (f.icon === 'flag' && b.order > 0)
        outfit.prop = () =>
          group(
            -20,
            -101,
            () => {
              c.scale(-1, 1)
              flag(0, 0, t, '#55499a', 0.75)
            },
            1,
            -0.45,
          )
      if (f.icon === 'baton' && b.where === 'Finish')
        outfit.prop = () => box(-6, -138, 14, 84, col, 5, cream, 3)
      if (f.template.topic === 'Asset Tracking' && b.where !== 'Display')
        outfit.prop = () =>
          group(-39, -88, () => emblem(f.icon, 0, 0, 0.3, t, col), 1, 0.15)
      if (b.seen.length > 1) {
        const partner = b.seen.find(
          (k) =>
            k !== b.actor &&
            b.after.view.people[k].at.every(
              (v, j) => Math.abs(v - b.after.person.at[j]) < 0.0001,
            ),
        )
        if (partner != null)
          group(174, 129, () => {
            c.scale(-1, 1)
            taster(0, 0, 1, t + 0.2, 0, 0, 0.65, 0, clothes(f, partner))
          })
      }
      taster(
        u - v,
        (u + v) * q,
        1.14,
        t,
        (u + 350) / 125,
        stride,
        lift,
        0,
        outfit,
      )
      for (let i = 0; i < 3; i++)
        star(
          u - v + 76 + i * 17,
          (u + v) * q - 165 + 8 * sin(3 * i + t * 5),
          lift * (8 + i),
          gold,
        )
      tree(-677, 134, 1.45, t, 2)
      tree(-588, 326, 1.48, t, 0)
      tree(562, 399, 1.48, t, 2)
    },
    scale,
  )
}
