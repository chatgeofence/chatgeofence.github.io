// Vector drawing primitives in a 1280 × 720 film frame. Coordinates are local to the current layer.
export let c
export const ink = '#163e40',
  cream = '#fff6df',
  paper = '#fffdf2',
  gold = '#ffbd4c',
  blush = '#e86647',
  teal = '#007e70',
  purple = '#754cc8',
  night = '#1e3343'
export const sin = Math.sin,
  cos = Math.cos,
  TAU = 2 * Math.PI
export const clamp = (x) => Math.max(0, Math.min(1, x))
export const mix = (a, b, t) => a + (b - a) * t
export function step(t, a, b) {
  const f = clamp((t - a) / (b - a))
  return f * f * (3 - 2 * f)
}
export function pop(t) {
  t = clamp(t) - 1
  return 1 + 2.6 * t * t * t + 1.6 * t * t
}
export function start(context) {
  c = context
  c.lineJoin = 'round'
  c.lineCap = 'round'
}
export function group(x, y, draw, s = 1, rotation = 0) {
  if (!s) return
  c.save()
  c.translate(x, y)
  if (rotation) c.rotate(rotation)
  c.scale(s, s)
  draw()
  c.restore()
}
export function fade(alpha, draw) {
  if (alpha <= 0) return
  c.save()
  c.globalAlpha *= clamp(alpha)
  draw()
  c.restore()
}
export function shadow(draw, depth = 8, blur = 14, color = '#19343038') {
  c.save()
  c.shadowColor = color
  c.shadowBlur = blur
  c.shadowOffsetX = -depth * 0.44
  c.shadowOffsetY = depth
  draw()
  c.restore()
}
export function shape(fill, stroke, width = 1) {
  if (fill) {
    c.fillStyle = fill
    c.fill()
  }
  if (stroke) {
    c.strokeStyle = stroke
    c.lineWidth = width
    c.stroke()
  }
}
export function box(x, y, w, h, fill, r = 0, outline, width) {
  c.beginPath()
  c.roundRect(x, y, w, h, r)
  shape(fill, outline, width)
}
export function oval(x, y, rx, ry, fill, rotation = 0, outline, width) {
  c.beginPath()
  c.ellipse(x, y, rx, ry, rotation, 0, TAU)
  shape(fill, outline, width)
}
export const dot = (x, y, r, color, outline, width) =>
  oval(x, y, r, r, color, 0, outline, width)
export function path(d, fill, stroke, width = 1) {
  const p = new Path2D(d)
  if (fill) {
    c.fillStyle = fill
    c.fill(p)
  }
  if (stroke) {
    c.strokeStyle = stroke
    c.lineWidth = width
    c.stroke(p)
  }
}
export function poly(points, color, stroke, width) {
  c.beginPath()
  points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)))
  if (color) c.closePath()
  shape(color, stroke, width)
}
export const line = (x, y, a, b, col, w = 2) =>
  poly(
    [
      [x, y],
      [a, b],
    ],
    null,
    col,
    w,
  )
export function label(
  text,
  x,
  y,
  size,
  color = ink,
  weight = 700,
  align = 'left',
  font = 'Inter',
  max = 1250,
) {
  c.font = weight + ' ' + size + 'px ' + font
  c.textAlign = align
  c.textBaseline = 'middle'
  c.fillStyle = color
  c.fillText(text, x, y, max)
}
export function caps(text, x, y, size, color, align = 'left') {
  c.letterSpacing = size * 0.12 + 'px'
  label(text.toUpperCase(), x, y, size, color, 800, align)
  c.letterSpacing = '0px'
}
export function grad(y, h, a, b) {
  const g = c.createLinearGradient(0, y, 0, y + h)
  g.addColorStop(0, a)
  g.addColorStop(1, b)
  return g
}
export function star(x, y, r, color = gold, rot = 0) {
  group(
    x,
    y,
    () =>
      path(
        'M0 -1 Q.12 -.11 .86 0 Q.11 .1 0 1 Q-.12 .12 -.86 0 Q-.12 -.12 0 -1',
        color,
      ),
    r,
    rot,
  )
}
export function bean(x, y, s, rot, color = '#86482e') {
  group(
    x,
    y,
    () => {
      oval(0, 0, 21, 31, color)
      path('M1 -30 C-17 -9 14 7 -3 30 C22 4 -9 -9 1 -30', '#ffdcaa')
      path('M-9 -18 Q-18 -11 -15 3', null, '#ffffff45', 3)
    },
    s,
    rot,
  )
}
export function leaf(x, y, s, rot, color = '#399975', back = '#197462') {
  group(
    x,
    y,
    () => {
      path('M0 0 Q-63 -41 0 -104 Q59 -43 0 0', color)
      path('M0 0 Q-8 -51 0 -104 Q59 -43 0 0', back)
      line(0, 4, -1, -76, '#f3fbc380', 2)
    },
    s,
    rot,
  )
}
export function cup(x, y, s, t, color = teal, cold = false) {
  group(
    x,
    y,
    () => {
      if (!cold) {
        for (let i = 0; i < 3; i++) {
          const f = (t * 0.6 + i * 0.33) % 1
          fade(sin(Math.PI * f) * 0.88, () =>
            group(-14 + i * 14 + sin(f * 6) * 3, -71 - 38 * f, () =>
              path('M0 0 C-13 -12 14 -18 0 -29', null, '#fffef0', 4),
            ),
          )
        }
      } else {
        line(9, -50, 16, -97, color, 6)
      }
      poly(
        [
          [-32, -49],
          [32, -49],
          [24, 29],
          [-24, 29],
        ],
        cold ? '#e4aa70' : paper,
      )
      poly(
        [
          [15, -49],
          [32, -49],
          [24, 29],
          [10, 29],
        ],
        '#56251b1e',
      )
      poly(
        [
          [-30, -29],
          [30, -29],
          [26, 15],
          [-26, 15],
        ],
        color,
      )
      bean(0, -7, 0.46, 0.48, cream)
      box(-35, -56, 70, 12, cold ? '#dae9da' : ink, 4)
      box(-31, -63, 62, 10, cold ? '#fcfde6' : '#315659', 4)
      if (cold) {
        box(-16, -44, 12, 11, '#fff6d8bb', 3)
        box(7, -42, 15, 9, '#fff6d8bb', 2)
      }
    },
    s,
  )
}
export function check(x, y, r, color) {
  group(x, y, () => path('M-10 0 L-3 7 L11 -8', null, color, 4), r / 12)
}
export function brand(x, y, s = 1, light = false) {
  group(
    x,
    y,
    () => {
      box(0, -22, 44, 44, light ? cream : teal, 12)
      const color = light ? teal : paper
      poly(
        [
          [11, 7],
          [24, -11],
          [34, 1],
          [11, -4],
          [26, 11],
        ],
        null,
        color,
        2,
      )
      for (const [a, b] of [
        [11, 7],
        [24, -11],
        [34, 1],
        [11, -4],
        [26, 11],
      ])
        dot(a, b, 3.2, color)
      label('Geofence.chat', 55, 1, 27, light ? cream : ink, 830)
    },
    s,
  )
}
export function confetti(t, x, y) {
  if (t < 0 || t > 3) return
  fade(1 - step(t, 1.65, 2.88), () => {
    for (let i = 0; i < 64; i++) {
      const a = i * 2.39996,
        rx = cos(a) * (180 + (i % 11) * 26),
        ry = sin(a) * (160 + (i % 7) * 30) - 179
      const k = 1 - Math.exp(-2.8 * t)
      group(
        x + rx * k,
        y + ry * k + 93 * t * t,
        () =>
          box(-5, -9, 10, 18, [blush, gold, teal, '#9c7aea', paper][i % 5], 2),
        0.78 + sin(i) * 0.24,
        a + t * 5,
      )
    }
  })
}
