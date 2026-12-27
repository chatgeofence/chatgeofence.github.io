import {
  c,
  ink,
  cream,
  paper,
  gold,
  blush,
  teal,
  purple,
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
  grad,
  label,
  cup,
  leaf,
  fade,
} from './art.js'
import { taster, host } from './people.js'

const slope = 0.395
const shops = [
  ['#fff2ca', '#e6b479', '#007e70', '#104c4d', '#74c6ad'],
  ['#eddfff', '#a085c6', '#7350be', '#413768', '#a18ad5'],
  ['#ffe6a3', '#efaa56', '#da5b2a', '#873d36', '#f3965a'],
]
export function skyline(t) {
  box(-600, -420, 2800, 1280, grad(-75, 455, '#91d6d1', '#fff2c5'))
  dot(292, 98, 76, '#ffdc7a')
  for (let j = 0; j < 6; j++) {
    const x = ((j * 313 + t * 5) % 1940) - 265,
      y = 36 + ((j * 79) % 128)
    group(
      x,
      y,
      () => {
        oval(0, 0, 65, 11, '#fff9decf')
        path('M-54 0 Q-48 -29 -18 -18 Q0 -62 28 -19 Q45 -22 56 0', '#fff9de')
      },
      0.7 + (j % 3) * 0.19,
    )
  }
  for (let k = -2; k < 22; k++) {
    let h = 65 + 65 * (1 + sin(k * 3.43)) * 0.42
    if (k === 6 || k === 12) h += 49
    const x = k * 81,
      y = 260 - h
    const a = k % 2 ? '#87b9ad' : '#b0c7ab'
    box(x, y, 77, h, a, 3)
    if (k % 3 === 0) {
      box(x + 27, y - 18, 41, 22, a)
      line(x + 43, y, x + 43, y - 34, a, 4)
    }
    for (let i = 0; i < 3; i++)
      for (let j = 0; j < h / 26; j++)
        box(x + 11 + i * 20, y + 12 + j * 22, 9, 10, '#fffaec60')
  }
  path(
    'M-320 210 Q40 102 258 234 Q487 172 725 236 Q1102 90 1802 197 L1850 665 L-320 665',
    '#74a88a',
  )
  box(-660, 254, 2890, 780, '#a6c778')
  for (let i = 0; i < 26; i++)
    dot(
      i * 79 - 180,
      257 + sin(i * 11) * 17,
      30 + (i % 4) * 9,
      ['#82b575', '#629e70', '#548e65'][i % 3],
    )
  for (let i = 0; i < 3; i++) {
    group(
      465 + i * 54 + t * 3,
      69 + sin(i * 3 + t) * 11 + i * 10,
      () => path('M-14 -4 Q-6 -7 0 0 Q6 -8 14 -4', null, '#327775', 3),
      1 + 0.2 * sin(t * 3 + i),
    )
  }
}
export function prism(x, y, w, d, h, top, front, side) {
  const q = slope
  poly(
    [
      [x, y],
      [x + w, y + w * q],
      [x + w, y + w * q - h],
      [x, y - h],
    ],
    front,
  )
  poly(
    [
      [x + w, y + w * q],
      [x + w + d, y + (w - d) * q],
      [x + w + d, y + (w - d) * q - h],
      [x + w, y + w * q - h],
    ],
    side,
  )
  poly(
    [
      [x, y - h],
      [x + d, y - d * q - h],
      [x + d + w, y + (w - d) * q - h],
      [x + w, y + w * q - h],
    ],
    top,
  )
}
export function plane(x, y, side, fn) {
  group(x, y, () => {
    c.transform(1, side ? -slope : slope, 0, 1, 0, 0)
    fn()
  })
}
export function tree(x, y, s, t, kind = 0) {
  group(
    x,
    y,
    () => {
      oval(4, 0, 52, 14, '#36473731')
      line(0, 0, 0, -114, '#855137', 12)
      line(0, -27, -27, -67, '#855137', 7)
      line(0, -42, 24, -80, '#855137', 7)
      group(
        0,
        -32,
        () => {
          const [light, mid, dark] = [
            ['#b5d361', '#74b561', '#33825f'],
            ['#fcd165', '#f69b47', '#c66a3a'],
            ['#89c778', '#3a9f77', '#247767'],
          ][kind]
          shadow(
            () => {
              oval(3, -87, 61, 83, dark)
              dot(-32, -64, 40, dark)
              dot(34, -70, 39, dark)
            },
            5,
            6,
          )
          oval(-8, -96, 57, 73, mid)
          dot(-38, -76, 34, mid)
          dot(31, -78, 31, mid)
          path(
            'M-69 -89 Q-58 -167 -5 -170 Q29 -175 42 -132 Q-1 -159 -28 -103 Q-55 -105 -69 -89',
            light,
          )
          for (let k = 0; k < 9; k++)
            oval(
              40 * sin(k * 7.2),
              -138 + ((k * 17) % 92),
              4,
              10,
              k % 2 ? dark : light,
              k * 0.7,
            )
        },
        1,
        0.024 * sin(t * 2 + x),
      )
    },
    s,
  )
}
export function plant(x, y, s) {
  group(
    x,
    y,
    () => {
      oval(-3, 1, 32, 10, '#56372435')
      for (let i = 0; i < 7; i++)
        leaf(
          0,
          -28,
          0.46 - (i % 3) * 0.08,
          (i - 3) * 0.43,
          i % 2 ? '#469a65' : '#88b95a',
          i % 2 ? '#267952' : '#599655',
        )
      path('M-26 -35 L26 -35 L20 -3 Q0 7 -20 -3', '#be5038')
      path('M-26 -35 L9 -35 L8 -2 Q-7 3 -20 -3', '#ea7752')
      box(-30, -41, 60, 12, '#fa9569', 4)
    },
    s,
  )
}
export function windowPane(x, y, w, h, shade) {
  box(x - 5, y - 5, w + 10, h + 10, cream, 3)
  box(x, y, w, h, shade, 2)
  box(x + 5, y + 5, w - 10, h - 10, grad(y, h, '#184952', '#58a898'))
  poly(
    [
      [x + w * 0.55, y + 6],
      [x + w * 0.84, y + 6],
      [x + w * 0.29, y + h - 7],
      [x + 6, y + h - 7],
    ],
    '#fffbe928',
  )
  line(x + 4, y + h * 0.72, x + w - 4, y + h * 0.72, shade, 5)
  line(x + w * 0.5, y + 2, x + w * 0.5, y + h - 6, shade, 5)
  for (const px of [x + w * 0.25, x + w * 0.75]) {
    line(px, y + 6, px, y + 37, ink, 2)
    dot(px, y + 43, 7, '#fffab5')
    poly(
      [
        [px - 13, y + 42],
        [px - 6, y + 31],
        [px + 6, y + 31],
        [px + 13, y + 42],
      ],
      gold,
    )
  }
}
export function neighbors(t) {
  for (let j = 0; j < 3; j++) {
    const x = -685 + j * 261,
      y = slope * x - 8
    const h = [135, 180, 149][j]
    prism(
      x,
      y,
      241,
      154,
      h,
      '#f6cd97',
      j === 2 ? '#eead79' : '#c8755a',
      '#a95c50',
    )
    plane(x, y, false, () => {
      for (let i = 0; i < 4; i++) {
        box(i * 57 + 15, -h + 22, 40, 61, '#fff0c2')
        box(i * 57 + 19, -h + 26, 32, 53, '#3e7c7c')
        line(i * 57 + 21, -h + 57, i * 57 + 49, -h + 57, '#bde2cf', 4)
      }
      box(0, -h, 241, 12, cream)
      box(0, -h + 99, 241, h - 99, '#66584a50')
    })
  }
  tree(-194, -54, 1.06, t, 2)
  tree(-108, -40, 0.85, t)
  tree(608, 25, 1.17, t, 2)
  tree(707, 52, 1.23, t)
}
function shop(index, name, t, reach) {
  const [wall, side, color, dark, light] = shops[index],
    w = 366,
    d = 242,
    h = index === 2 ? 325 : 236
  const isStand = index === 2
  const q = slope
  poly(
    [
      [-78, 31],
      [w - 72, w * q + 55],
      [w + d, (w - d) * q],
      [d, -d * q],
    ],
    '#69443134',
  )
  prism(0, 0, w, d, h, light, wall, side)
  plane(w, w * q, true, () => {
    box(0, -h, d, 18, dark)
    box(0, -20, d, 20, dark)
    for (let i = 0; i < 3; i++) windowPane(24 + 70 * i, -162, 54, 110, dark)
    box(12, -48, 218, 9, cream)
  })
  plane(0, 0, false, () => box(0, -20, w, 20, dark))
  // Parapet and a small roof garden.
  prism(-11, -h + 4, w + 22, d + 22, 18, cream, color, dark)
  prism(16, -h - 14, 332, 204, 4, '#deb78d', gold, side)
  for (let k = 0; k < 6; k++)
    line(
      25 + 49 * k,
      -h - 15 + 49 * k * q,
      215 + 49 * k,
      -h - 15 + (49 * k - 190) * q,
      '#cc996e',
      3,
    )
  prism(228, -h - 51, 76, 48, 31, '#ffebbc', '#d59563', '#be7752')
  for (let j = 0; j < 5; j++)
    line(
      237 + 12 * j,
      -h - 84 + 12 * j * q,
      273 + 12 * j,
      -h - 97 + 12 * j * q,
      '#ad6e4c',
      4,
    )
  if (index === 0) {
    prism(387, -h + 5, 45, 44, 53, '#fbd49a', '#b9654e', '#914c46')
    for (let j = 0; j < 3; j++) {
      let a = (t * 0.46 + j / 3) % 1
      fade(0.52 * (1 - a), () =>
        dot(436 + 17 * sin(a * 3), -h - 53 - 68 * a, 9 + 16 * a, paper),
      )
    }
  } else if (index === 1) {
    for (let j = 0; j < 4; j++)
      plant(208 + j * 83, -h - 24 + j * 32, 0.7 + 0.19 * sin(j))
    group(306, -h - 22, () => {
      shadow(() => dot(0, 0, 73, dark, cream, 7))
      cup(0, 18, 1.09, t, color, true)
      star(-46, -21, 11, gold)
      star(43, 11, 9, gold)
    })
  } else {
    plant(369, -h - 7, 0.93)
    plant(437, -h + 22, 0.68)
  }
  plane(0, 0, false, () => {
    // Warm facade and shadow under the canopy.
    box(0, -h + 4, w, 13, '#84340a26')
    for (let k = 0; k < 10; k++) box(2 + 36 * k, -185, 2, 173, '#754b3112')
    if (isStand) {
      box(30, -239, 306, 218, dark, 8)
      box(44, -230, 278, 185, ink)
      for (let i = 0; i < 7; i++) {
        box(54 + i * 38, -141, 20, 28, i % 2 ? light : cream, 4)
        box(51 + i * 38, -145, 26, 7, blush, 2)
      }
      box(44, -115, 278, 10, '#95513d')
    } else {
      windowPane(26, -156, 92, 149, dark)
      box(103, -84, 7, 23, gold, 3)
      box(42, -101, 60, 28, cream, 5)
      label('OPEN', 72, -87, 16, dark, 800, 'center')
      windowPane(147, -153, 189, 110, dark)
      box(137, -43, 210, 10, '#a25c3d', 3)
      for (let j = 0; j < 4; j++)
        cup(169 + 44 * j, -60, 0.33, t, color, index === 1)
    }
    box(0, -h + 8, w, 75, '#703e221f')
    box(54, -h + 4, 264, 57, dark, 5)
    box(54, -h - 2, 264, 57, color, 5, cream, 3)
    label(name, 186, -h + 28, 41, paper, 700, 'center', 'Bitter', 242)
  })
  if (isStand) {
    host(211, 0, t)
    prism(-6, -47, 364, 41, 13, cream, '#bd6d47', side)
    plane(2, 0, false, () => {
      box(0, -54, 357, 53, color)
      for (let x = 10; x < 350; x += 18) box(x, -54, 3, 53, '#923a232d')
      box(104, -53, 155, 45, cream, 3)
      label('TASTING', 181, -29, 23, dark, 800, 'center')
    })
    const dx = 151 - 53 * reach,
      dy = -14 - 16 * reach
    poly(
      [
        [179, -28],
        [156, -7],
        [dx, dy],
      ],
      null,
      '#c36c45',
      17,
    )
    dot(dx, dy, 10, '#c36c45')
  }
  // Striped fold-out awning with individual scallops.
  for (let i = 0; i < 12; i++) {
    const x = i * 31 - 3,
      y = x * q - (isStand ? 89 : 0)
    const fill = i % 2 ? (index === 1 ? '#a9edd8' : cream) : color
    poly(
      [
        [x, y - 177],
        [x + 31, y - 177 + 31 * q],
        [x - 16, y - 137 + 31 * q],
        [x - 47, y - 137],
      ],
      fill,
    )
    plane(x - 47, y - 137, false, () => {
      box(0, 0, 31, 20, i % 2 ? '#ffe1af' : dark, [0, 0, 14, 14])
    })
  }
  // Projecting coffee sign
  line(6, -222, -89, -186, dark, 9)
  line(-74, -190, -74, -165, dark, 5)
  shadow(() => dot(-74, -138, 39, color, paper, 5), 6, 9)
  cup(-74, -132, 0.55, t, ink, index === 1)
  plant(w - 18, w * q + 27, 1.23)
  plant(-22, 18, 0.83)
}

export function lane(y, w, color) {
  plane(-1100, y - 1100 * slope, false, () => box(0, 0, 2600, w, color))
}
function patio(t, col) {
  // An outdoor table and a striped sunshade
  oval(0, 22, 86, 21, '#692c1830')
  for (const x of [-48, 48]) {
    for (const sign of [-1, 1])
      line(x + sign * 11, -6, x + sign * 15, 21, ink, 4)
    oval(x, -10, 26, 10, col)
  }
  line(0, -52, 0, 17, ink, 7)
  oval(0, -37, 62, 24, '#a56448')
  oval(0, -44, 62, 24, cream)
  cup(-21, -61, 0.48, t, blush)
  line(0, -50, 0, -168, ink, 6)
  for (let i = 0; i < 8; i++) {
    const a = (Math.PI * i) / 4,
      b = a + Math.PI / 4
    poly(
      [
        [0, -180],
        [cos(a) * 108, -143 + 32 * sin(a)],
        [cos(b) * 108, -143 + 32 * sin(b)],
      ],
      i % 2 ? cream : col,
    )
  }
  dot(0, -181, 6, ink)
}
function board(x, y, color, t) {
  group(x, y, () => {
    plane(0, 0, true, () => {
      line(-39, 0, -25, -98, '#9e543a', 8)
      line(-10, 0, -25, -98, '#9e543a', 8)
      box(-29, -98, 73, 86, ink, 3, '#cc8b59', 7)
      cup(6, -61, 0.42, t, color)
      line(-9, -36, 22, -36, cream, 3)
    })
  })
}
export function street(
  index,
  name,
  t,
  duration,
  opening = false,
  ending = false,
) {
  const isStand = index === 2
  const col = shops[index][2]
  const progress = step(t, 0.15, duration * 0.87)
  const tx = opening ? 674 : mix(index === 1 ? 720 : 789, 541, progress),
    ty = opening
      ? 396
      : (isStand ? 435 : index === 1 ? 452 : 398) + mix(70, 10, progress)
  const scale = opening
    ? 0.88
    : mix(index === 1 ? 0.93 : 1, 1.125, progress) + (ending ? 0.2 : 0)
  const u = mix(-368, isStand ? 123 : 82, progress)
  const v = mix(
    88,
    isStand ? 82 : 36,
    step(t, duration * 0.48, duration * 0.87),
  )
  const walk = clamp((1 - progress) * 9) * clamp(progress * 16)
  const clock = t + index * 8
  const reach = ending ? step(t, 0.12, 1.15) * (1 - step(t, 1.62, 2.22)) : 0
  const take = ending ? step(t, 1.53, 2.32) : 0
  skyline(clock)
  group(
    ending ? 555 : tx,
    ending ? 439 : ty,
    () => {
      lane(-34, 235, '#f2dcaf')
      lane(168, 23, '#c29779')
      lane(172, 6, '#f9ebb9')
      lane(190, 242, '#62817e')
      lane(396, 231, '#eeb686')
      lane(411, 231, '#dcb992')
      plane(0, 0, false, () => {
        for (let i = -12; i < 16; i++) {
          line(i * 90, 0, i * 90 - 212, 167, '#daba8f', 2)
          line(i * 90 - 199, 168, i * 90 - 199, 189, '#ac866c', 2)
          box(i * 119, 288, 62, 7, '#fff4c5')
        }
        line(-1320, 117, 1430, 117, '#d6b78d', 2)
        for (let i = 0; i < 7; i++)
          poly(
            [
              [-316 - i * 38, 210 + 29 * i],
              [-196 - i * 38, 210 + 29 * i],
              [-218 - i * 38, 228 + 29 * i],
              [-338 - i * 38, 228 + 29 * i],
            ],
            '#dfe3d0',
          )
      })
      neighbors(clock)
      shop(index, name, clock, reach)
      group(484, 252, () => patio(clock, index === 1 ? purple : blush), 0.85)
      if (index === 1) group(-578, -92, () => patio(clock, purple), 0.88)
      if (!opening) {
        const px = ending ? 21 : u - v,
          py = ending ? 85 : (u + v) * slope
        const lift = ending
          ? step(t, 0.45, 1.19)
          : step(t, duration * 0.68, duration * 0.9)
        if (!ending && progress > 0.6)
          fade(step(progress, 0.64, 0.97), () => {
            const pulse = sin(5 * t)
            oval(
              isStand ? 41 : 46,
              58,
              113 + pulse * 7,
              47 + pulse * 3,
              col + '38',
              0,
              col,
              3.2,
            )
            oval(isStand ? 41 : 46, 58, 101, 41, null, 0, paper, 2)
          })
        taster(
          px,
          py,
          1.1,
          clock,
          (u + 370) / 123,
          ending ? 0 : walk,
          lift,
          ending ? take + 0.001 : 0,
        )
        if (ending) {
          cup(
            mix(151 - 53 * step(t, 0.12, 1.15), 74, take),
            mix(-23 - 16 * step(t, 0.12, 1.15), -77, take),
            0.54,
            clock,
            teal,
          )
          star(94, -109, 10 * take, gold)
        } else if (lift > 0.25) {
          for (let k = 0; k < 3; k++)
            star(
              px + 66 + k * 18,
              py - 195 + sin(k * 3 + clock * 5) * 8,
              lift * (11 + k),
              gold,
            )
        }
      }
      board(284, 223, col, clock)
      if (opening) tree(-337, -8, 1.03, clock, 0)
      tree(685, 327, 1.32, clock, 0)
      tree(-700, 105, 1.45, clock, 2)
      tree(-634, 284, 1.46, clock, 0)
      tree(328, 493, 1.46, clock, 2)
    },
    scale,
  )
}
