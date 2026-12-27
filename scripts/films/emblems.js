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
  star,
  leaf,
  check,
  label,
  TAU,
} from '../coffee/art.js'

const sky = '#79d9de',
  blue = '#2865be',
  peach = '#ff9160',
  plum = '#563368'
export function flag(x, y, t, color, size = 1) {
  group(
    x,
    y,
    () => {
      line(0, 0, 0, -133, night, 7)
      dot(0, -135, 8, gold)
      const f = sin(4 * t) * 7
      path(
        'M2 -126 Q29 -143 49 -128 T102 ' +
          (-123 + f) +
          ' L94 ' +
          (-66 + f) +
          ' Q77 -55 51 -68 T2 -65Z',
        color,
        paper,
        4,
      )
      star(37, -99, 19, cream)
    },
    size,
  )
}
function crate(x, y, s, color) {
  group(
    x,
    y,
    () => {
      box(-54, -48, 108, 96, cream, 9, ink, 5)
      box(-44, -38, 88, 76, color, 4)
      line(-37, 31, 37, -31, cream, 9)
      line(-37, -31, 37, 31, cream, 9)
      for (const a of [-1, 1])
        for (const b of [-1, 1]) dot(44 * a, 38 * b, 3, ink)
    },
    s,
  )
}
export function emblem(key, x, y, size, t, col) {
  group(
    x,
    y,
    () => {
      switch (key) {
        case 'orbit':
          dot(0, 0, 57, plum, paper, 5)
          for (let i = 0; i < 3; i++)
            group(
              0,
              0,
              () => {
                oval(0, 0, 86, 29, null, 0, [peach, sky, gold][i], 6)
                dot(86 * cos(t * 1.9 + i), 29 * sin(t * 1.9 + i), 9, paper)
              },
              1,
              i * 1.04 + 0.22,
            )
          star(0, 0, 32, gold)
          break
        case 'baton':
          for (const sign of [-1, 1])
            group(
              sign * 29,
              3,
              () => {
                box(-18, -74, 36, 148, sign === 1 ? blue : blush, 16, paper, 5)
                box(-13, -62, 8, 112, '#ffffff59', 5)
                for (const n of [10, 25, 40]) line(-16, n, 16, n, gold, 6)
              },
              0.98,
              sign * 0.4,
            )
          star(0, -56, 24, gold)
          break
        case 'radio':
          path(
            'M-37 68L0 -41L37 68 M-26 36L18 8 M26 36L-18 8 M-33 65L25 36 M33 65L-25 36',
            null,
            ink,
            8,
          )
          line(-52, 69, 52, 69, teal, 11)
          for (let i = 0; i < 3; i++)
            for (const s of [-1, 1])
              group(
                0,
                -39,
                () => {
                  c.scale(s, 1)
                  path(
                    'M24 -26 Q48 0 24 26',
                    null,
                    [blush, blue, teal][i],
                    5 + sin(5 * t - i),
                  )
                },
                0.86 + i * 0.48,
              )
          dot(0, -39, 14, blush, paper, 5)
          break
        case 'flag':
          flag(-44, 57, t, blush, 1.02)
          for (let i = 0; i < 6; i++)
            for (let j = 0; j < 2; j++)
              box(
                i * 21 - 62,
                49 + j * 15,
                21,
                15,
                (i + j) % 2 === 0 ? paper : night,
              )
          break
        case 'wave':
          path(
            'M-83 38 Q-41 27 -22 -21 Q14 -98 76 -29 Q27 -44 23 1 Q21 45 83 43 L73 66 Q44 43 11 66 T-52 66 L-83 55Z',
            blue,
          )
          path('M-78 42 Q-28 37 -9 -8 T56 -44 Q16 -42 3 0 T-67 61Z', sky)
          dot(48, 13, 22, peach)
          for (let i = 0; i < 4; i++)
            dot(-67 + i * 13, -14 - 12 * i + 6 * sin(t + i), 6, teal)
          break
        case 'bird':
          path(
            'M-85 -37 Q-37 -52 1 1 Q41 -53 84 -38 Q53 -24 7 38 L-6 38 Q-36 -15 -85 -37',
            cream,
          )
          path('M-60 -29 Q-22 -32 0 12 Q35 -38 62 -31 Q27 -6 0 33Z', gold)
          break
        case 'leaf':
          leaf(0, 57, 1.1, -0.85, '#75c578', '#32885b')
          leaf(0, 57, 1.27, 0.1, '#b0d958', '#6dba63')
          leaf(0, 57, 1.07, 0.96, teal, ink)
          break
        case 'shield':
          path(
            'M0 -78 Q36 -55 67 -55 L62 4 Q55 51 0 78 Q-58 49 -63 0 L-66 -55 Q-31 -54 0 -78',
            blue,
            ink,
            5,
          )
          path('M0 -70 L0 69 Q49 47 55 5 L59 -48 Q27 -54 0 -70', '#ffffff34')
          check(0, -2, 40, paper)
          star(66, -57, 18, gold)
          break
        case 'badge':
          path('M-36 -80L0 -31L38 -80', null, blush, 17)
          box(-79, -40, 158, 112, paper, 15, teal, 6)
          box(-26, -54, 52, 25, night, 8)
          box(-64, -20, 59, 73, sky, 8)
          dot(-35, 3, 15, ink)
          path('M-57 44Q-33 -5 -12 44Z', ink)
          for (let j = 0; j < 3; j++)
            line(11, -9 + j * 21, 55 - (j % 2) * 13, -9 + j * 21, teal, 7)
          break
        case 'clock':
          dot(0, 0, 75, paper, plum, 10)
          for (let i = 0; i < 12; i++)
            dot(cos((i * TAU) / 12) * 59, sin((i * TAU) / 12) * 59, 4, plum)
          line(0, 0, 3, 38, night, 10)
          group(
            0,
            0,
            () => line(0, 0, 0, -52, blush, 7),
            1,
            Math.sin(t * 0.9) * 0.7 - 0.5,
          )
          dot(0, 0, 9, gold)
          break
        case 'gate':
          box(-66, -5, 36, 77, blush, 7, ink, 4)
          box(-74, 61, 54, 13, night, 3)
          group(
            -49,
            4,
            () => {
              box(-11, -11, 148, 22, paper, 6, ink, 4)
              for (let k = 0; k < 4; k++) box(20 + 30 * k, -10, 14, 20, blush)
            },
            1,
            -0.45 + 0.36 * sin(t * 2),
          )
          dot(-48, 6, 10, night)
          break
        case 'assembly':
          for (let i = -1; i <= 1; i++) {
            const color = [teal, peach, blue][1 + i]
            dot(i * 49, -17 + Math.abs(i) * 17, 20, color)
            box(
              i * 49 - 21,
              10 + Math.abs(i) * 17,
              42,
              46,
              color,
              [19, 19, 4, 4],
            )
          }
          for (let i of [-1, 1])
            group(0, 0, () => {
              c.scale(i, 1)
              path('M83 -80L45 -43M44 -68V-42H72', null, ink, 8)
            })
          break
        case 'sandwich':
          box(-72, 30, 144, 38, '#e69239', [9, 9, 30, 30])
          box(-78, 13, 155, 23, '#883e30', 11)
          path('M-72 6 L78 6L35 32L13 15L-25 33Z', gold)
          box(-71, -10, 142, 20, blush, 10)
          for (let i = -3; i <= 3; i++)
            oval(i * 22, -7, 18, 12, i % 2 ? '#44955d' : '#72b43b', i * 0.3)
          path(
            'M-76 -18 Q-72 -71 0 -71 Q73 -71 76 -18Z',
            '#ffb847',
            '#cb6831',
            4,
          )
          for (let i = -2; i <= 2; i++)
            oval(23 * i, -51 + Math.abs(i) * 8, 6, 3, cream, i * 0.55)
          break
        case 'bag':
          path('M-34 -17 V-36 C-34 -92 34 -92 34 -36 V-20', null, plum, 10)
          path('M-57 -27L57 -27L69 69L-67 69Z', '#cd5475', plum, 5)
          path('M37 -22L52 -22L64 65L38 65Z', '#963450')
          star(-5, 17, 33, cream)
          star(56, -48, 21, gold)
          break
        case 'bulb':
          path(
            'M-25 31 C-25 7 -57 5 -57 -28 A57 57 0 1 1 57 -28 C57 6 25 7 25 31Z',
            gold,
            ink,
            6,
          )
          path('M-10 31L-17 -20L0 -8L17 -20L10 31', null, paper, 7)
          for (let i = 0; i < 3; i++)
            box(i * 4 - 32, 31 + i * 16, 64 - i * 8, 13, ink, 6)
          break
        case 'horn':
          group(
            0,
            0,
            () => {
              path('M-45 5L-31 63H-8L-14 5', ink)
              box(-81, -25, 63, 50, teal, 15)
              path('M-39 -22 L44 -60 V60 L-39 22Z', blush)
              oval(44, 0, 24, 62, cream, 0, blush, 7)
              oval(45, 0, 11, 24, ink)
              for (const i of [-1, 0, 1]) line(78, 19 * i, 95, 28 * i, teal, 7)
            },
            0.95,
            -0.3,
          )
          break
        case 'tool':
          group(
            0,
            0,
            () => {
              box(-17, -45, 34, 131, teal, 15, ink, 5)
              path(
                'M-17 -17Q-61 -50 -22 -83L-20 -46H19L21 -82Q61 -51 18 -17Z',
                sky,
                ink,
                6,
              )
              dot(0, 64, 7, cream)
            },
            1,
            0.72,
          )
          break
        case 'box':
          path('M-74 -38L0 -71L74 -38V38L0 73L-74 38Z', gold, ink, 5)
          path('M0 -2L72 -36V36L0 70Z', '#ce6b36')
          path('M-71 -37L0 -68L71 -37L0 -5Z', '#ffd18a')
          path('M-46 -48L-23 -58L48 -25V3L27 13V-14Z', cream)
          path('M-57 -6L-15 14V38L-57 19Z', paper)
          break
        case 'camera':
          box(-45, -60, 74, 42, night, 12)
          box(-78, -40, 156, 102, teal, 16, ink, 5)
          box(-73, -17, 146, 67, night, 7)
          dot(0, 12, 41, sky, cream, 7)
          dot(0, 12, 29, blue, ink, 5)
          dot(-9, 1, 10, paper)
          box(42, -30, 21, 10, gold, 4)
          break
        case 'crates':
          crate(-28, -23, 0.96, blue)
          crate(33, 29, 0.93, gold)
          break
        case 'art':
          box(-83, -65, 166, 130, gold, 6, ink, 5)
          box(-69, -50, 138, 100, sky, 2, paper, 6)
          dot(33, -24, 16, blush)
          path('M-68 30L-28 -24L36 49H-68Z', teal)
          path('M-4 49L42 -3L68 28V49Z', ink)
          break
        default:
          throw Error('Missing emblem ' + key)
      }
    },
    size,
  )
}
