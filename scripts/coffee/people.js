import {
  ink,
  cream,
  teal,
  paper,
  gold,
  blush,
  purple,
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
  TAU,
  check,
} from './art.js'

const hair = '#382334',
  skin = '#c36c45',
  sun = '#e59562',
  shade = '#a5543d'
export function portrait(t, outfit) {
  const sun = outfit?.skin || '#e59562',
    hair = outfit?.hair || '#382334'
  // Profile of Taster. The same silhouette is used on the Studio map.
  dot(-7, -6, 31, hair)
  if (!outfit?.hat) {
    dot(-28, -31, 17, hair)
    dot(-22, -37, 14, hair)
    oval(-26, -36, 10, 6, '#58343e', -0.5)
    path('M-26 -21 Q-18 -33 -6 -31', null, gold, 6)
  }
  path(
    'M-14 -18 Q3 -33 20 -18 Q26 -14 26 0 L32 6 Q33 10 26 10 Q23 28 8 28 Q-9 28 -15 8Z',
    sun,
  )
  path(
    'M-19 14 Q-22 7 -18 -17 Q-6 -41 22 -23 Q14 -13 -4 -12 Q-5 0 -15 6Z',
    hair,
  )
  if (outfit?.hat) {
    const helmet = outfit.hat === 'hard'
    path('M-38 -10 Q-36 -43 -8 -44 Q21 -44 26 -12Z', outfit.hatColor)
    path('M-28 -14 Q-23 -37 -10 -41 Q-13 -31 -11 -13Z', '#ffffff3a')
    if (helmet) box(-20, -47, 13, 31, gold, 5)
    box(helmet ? -39 : -8, -16, helmet ? 77 : 52, 9, outfit.hatColor, 5)
    line(-8, -12, 34, -12, '#ffffff69', 3)
    if (outfit.hat === 'cap') dot(-8, -44, 4, paper)
  }
  dot(-9, 5, 7, skin)
  dot(-8, 13, 3, gold)
  oval(7, 10, 7, 4, '#d85e43', 0.12)
  if ((t + 0.2) % 3.5 < 0.14) line(13, 0, 19, 0, hair, 2)
  else oval(16, 0, 2.55, 3.55, hair)
  path('M12 -8 Q17 -11 21 -8 M15 14 Q19 17 23 13', null, hair, 2.1)
}
function shoe(x, y, rotation, back) {
  group(
    x,
    y,
    () => {
      path(
        'M-9 -12 L8 -12 L10 -6 L24 -2 Q29 2 26 6 L-10 6 Z',
        back ? '#eb9747' : '#ffbd44',
      )
      box(-11, 4, 39, 5, paper, 2)
      line(12, -5, 8, -2, paper, 2)
      line(18, -3, 14, 0, paper, 2)
    },
    1,
    rotation,
  )
}
export function taster(
  x,
  y,
  s,
  t,
  phase = 0,
  stride = 0,
  raise = 0,
  handoff = 0,
  outfit,
) {
  const sun = outfit?.skin || '#e59562'
  const jacket = outfit?.color || purple
  // The stance foot travels back at a constant speed and the swing foot clears the ground.
  group(
    x,
    y,
    () => {
      oval(0, 0, 54, 11, '#29404435')
      const a = TAU * phase,
        bob = -Math.cos(2 * a) * 2.5 * stride + sin(t * 3) * 1.2
      function leg(back) {
        const f = (phase + (back ? 0.5 : 0)) % 1
        const swing = step(f, 0.5, 1),
          lift = f < 0.5 ? 0 : sin((f - 0.5) * TAU)
        const dx = f < 0.5 ? 28 - f * 112 : mix(-28, 28, swing)
        const foot = (back ? -8 : 8) + stride * dx
        const high = -9 + stride * (-17 * lift + dx * 0.24)
        const col = back ? '#183345' : '#284f65'
        const kneeX = foot * 0.48 + stride * (7 + 15 * lift)
        const kneeY = (-82 + bob + high) * 0.5
        poly(
          [
            [back ? -5 : 5, -83 + bob],
            [kneeX, kneeY],
            [foot, high - 6],
          ],
          null,
          col,
          19,
        )
        shoe(foot, high, Math.max(0, -dx) * stride * 0.012, back)
      }
      leg(true)
      leg(false)
      group(0, bob, () => {
        const arm = sin(a + Math.PI * 0.5) * stride
        function sleeve(back) {
          const sign = back ? -1 : 1,
            hand = back ? 0 : raise
          const ox = back ? 12 : -12
          const ex = ox - arm * sign * 13 + hand * 15,
            ey = -105 - 6 * hand
          const lift = back ? 0 : handoff
          const hx = mix(
              ox + 9 - arm * sign * 28,
              lift ? 60 - 15 * lift : 48,
              hand,
            ),
            hy = mix(
              -80 - Math.abs(arm * 12),
              lift ? -104 - 38 * lift : -136,
              hand,
            )
          poly(
            [
              [ox, -134],
              [ex, ey],
              [hx, hy],
            ],
            null,
            outfit
              ? back
                ? outfit.dark
                : jacket
              : back
                ? '#593398'
                : '#966cdd',
            17,
          )
          if (!back && !handoff && hand > 0.05)
            group(
              hx + 4,
              hy - 8,
              () => {
                box(-9, -19, 19, 38, night, 4)
                box(-6, -16, 13, 30, '#c4f3df', 2)
                dot(0, -1, 5, '#00816e')
                check(0, -1, 3, paper)
              },
              hand,
              0.25,
            )
          dot(hx, hy, 7.3, sun)
        }
        sleeve(true)
        box(-6, -165, 19, 30, skin, 8)
        path(
          'M-6 -149 Q18 -150 22 -132 L28 -80 Q1 -70 -28 -82 L-21 -128 Q-21 -142 -6 -149',
          jacket,
        )
        path(
          'M-14 -143 L14 -135 L23 -87 Q8 -81 -12 -88',
          outfit ? '#ffffff26' : '#8761d8',
        )
        path('M-15 -147 L22 -87', null, '#532c41', 5)
        box(1, -107, 32, 28, '#c56827', 7)
        box(0, -109, 34, 14, gold, 6)
        dot(17, -96, 2.7, paper)
        sleeve(false)
        group(5, -175, () => portrait(t, outfit), 1, 0.07 * arm + 0.21 * raise)
        if (outfit?.vest) {
          path('M-20 -147 Q0 -139 20 -146 L20 -137 Q3 -131 -20 -139Z', paper)
          box(-17, -132, 13, 18, cream, 2)
          line(-14, -126, -8, -126, teal, 2)
          line(-14, -121, -9, -121, teal, 2)
        } else {
          path(
            'M-22 -148 Q1 -135 20 -147 L21 -138 Q2 -126 -24 -138Z',
            '#ff8863',
          )
          path(
            'M-17 -139 Q-37 -128 -57 -139 L-48 -147 L-52 -155 Q-39 -143 -19 -148',
            blush,
          )
        }
        if (outfit?.prop) outfit.prop()
      })
    },
    s,
  )
}
export function host(x, y, t) {
  group(
    x,
    y,
    () => {
      const wave = sin(t * 3)
      path('M-46 49 Q-43 -36 -28 -45 Q0 -57 28 -47 Q45 -43 52 49', paper)
      path(
        'M-29 -40 L-18 -40 L-18 -16 L15 -16 L17 -40 L28 -40 L34 55 L-30 55Z',
        ink,
      )
      dot(0, 8, 10, gold)
      box(-10, -69, 21, 30, shade, 5)
      group(
        0,
        -78 + wave,
        () => {
          oval(0, -9, 34, 32, hair)
          box(-29, -25, 56, 54, skin, 24)
          dot(27, 0, 7, skin)
          path('M-29 5 Q-12 23 15 7 L25 -8 L24 16 Q-8 55 -29 18', hair)
          path('M-21 14 Q-13 21 -6 14', null, paper, 2.5)
          dot(-20, -3, 3, hair)
          dot(0, -3, 3, hair)
          path('M-11 0 L-16 7 L-10 7', null, shade, 3)
          path('M-34 -22 Q-31 -52 4 -47 Q30 -46 34 -18', blush)
          box(-51, -25, 85, 10, '#ff9360', 5)
        },
        1,
        -0.1,
      )
      poly(
        [
          [30, -34],
          [48, -4],
          [60, -26 + wave * 9],
        ],
        null,
        skin,
        14,
      )
      dot(60, -26 + wave * 9, 9, skin)
    },
    1.09,
  )
}
