export const titleFonts = {
  inter: { label: 'Inter', family: 'Inter, sans-serif' },
  fredoka: { label: 'Fredoka', family: 'Fredoka, Inter, sans-serif' },
  bitter: { label: 'Bitter', family: 'Bitter, Georgia, serif' },
  barlow: {
    label: 'Barlow Condensed',
    family: '"Barlow Condensed", Inter, sans-serif',
  },
  mono: {
    label: 'Monospace',
    family: 'ui-monospace, "Courier New", monospace',
  },
}

export const defaults = {
  title: '',
  font: 'inter',
  size: 30,
  background: '#e4f5ef',
  color: '#172c38',
  accent: '#007b69',
  logo: '',
}
const prefix = 'data:image/png;base64,'
const signature = [
  137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82, 0, 0, 1, 0, 0,
  0, 1, 0,
]
const end = [0, 0, 0, 0, 73, 69, 78, 68, 174, 66, 96, 130]
export function validLogo(logo) {
  if (
    typeof logo !== 'string' ||
    !logo.startsWith(prefix) ||
    logo.length > 400022
  )
    return false
  const data = logo.slice(prefix.length)
  if (
    data.length < 60 ||
    data.length % 4 ||
    !/^[A-Za-z0-9+/]+={0,2}$/.test(data)
  )
    return false
  // The exported PNG must declare a 256 × 256 canvas. Only inspect its
  // ends here so regular project edits don't keep decoding the logo.
  const start = atob(data.slice(0, 32)),
    tail = atob(data.slice(-20)).slice(-12)
  return (
    signature.every((byte, n) => start.charCodeAt(n) === byte) &&
    end.every((byte, n) => tail.charCodeAt(n) === byte)
  )
}
function luminance(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
export function contrast(a, b) {
  const x = luminance(a),
    y = luminance(b)
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)
}
export const ink = (background) =>
  contrast(background, '#ffffff') >= 4.5 ? '#ffffff' : '#000000'

export function checkAppearance(style) {
  if (style === undefined) return
  if (
    !style ||
    typeof style !== 'object' ||
    Array.isArray(style) ||
    Object.keys(style).some((k) => !Object.hasOwn(defaults, k)) ||
    typeof style.title !== 'string' ||
    style.title.length > 80 ||
    typeof style.font !== 'string' ||
    !Object.hasOwn(titleFonts, style.font) ||
    !Number.isInteger(style.size) ||
    style.size < 20 ||
    style.size > 44 ||
    ![style.background, style.color, style.accent].every(
      (c) => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c),
    )
  )
    throw Error('Check the project title, font, size and colors.')
  if (style.logo !== '' && !validLogo(style.logo))
    throw Error('Choose a valid project logo.')
  if (contrast(style.background, style.color) < 3)
    throw Error('Use more contrast between the banner and title colors.')
}

export function appearanceVars(style) {
  return {
    '--game-background': style.background,
    '--game-color': style.color,
    '--game-accent': style.accent,
    '--game-ink': ink(style.accent),
    '--game-font': titleFonts[style.font].family,
    '--game-size': style.size + 'px',
  }
}

export async function prepareLogo(file) {
  if (!file.size || file.size > 500000)
    throw Error('Choose a nonempty logo up to 500 KB (500,000 bytes).')
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type))
    throw Error('Choose a PNG, JPEG or WebP image.')
  // Decode as a raster image and export just one static frame, with no
  // external URL, original filename or photo metadata in the project.
  let picture
  try {
    picture = await createImageBitmap(file)
  } catch {
    throw Error(
      'This image could not be read. Try a different PNG, JPEG or WebP.',
    )
  }
  try {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 256
    const ctx = canvas.getContext('2d')
    if (!ctx) throw Error('Image processing is unavailable in this browser.')
    ctx.imageSmoothingQuality = 'high'
    const scale = 256 / Math.max(picture.width, picture.height)
    const w = picture.width * scale,
      h = picture.height * scale
    ctx.drawImage(picture, (256 - w) / 2, (256 - h) / 2, w, h)
    const logo = canvas.toDataURL('image/png')
    if (!validLogo(logo))
      throw Error('Unable to prepare this logo. Try a simpler image.')
    return logo
  } finally {
    picture.close()
  }
}
