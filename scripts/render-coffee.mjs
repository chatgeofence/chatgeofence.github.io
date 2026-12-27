// Render frames offline in Chromium, with the same template model and fonts as Studio.
// node scripts/render-coffee.mjs --stills 2 8.5 14    or   node scripts/render-coffee.mjs
import { chromium } from '@playwright/test'
import { createServer } from 'vite'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdir, writeFile, copyFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const cache = resolve(root, 'node_modules/.cache/coffee-film')
const out = resolve(root, 'studio/media')
await mkdir(cache, { recursive: true })
const server = await createServer({
  root,
  configFile: false,
  server: { host: '127.0.0.1', port: 4286, hmr: false, open: false },
  optimizeDeps: { include: ['@turf/boolean-point-in-polygon', '@turf/kinks'] },
  logLevel: 'error',
})
let browser, ff
try {
  await server.listen()
  browser = await chromium.launch({
    executablePath: process.env.STUDIO_CHROME || undefined,
  })
  const page = await browser.newPage()
  page.on('pageerror', (err) => console.error(err.message))
  page.on('console', (msg) => {
    if (msg.type() === 'error') console.error(msg.text().slice(0, 180))
  })
  await page.route('**/render.html', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<canvas width="1280" height="720"></canvas>',
    }),
  )
  await page.goto(server.resolvedUrls.local[0] + 'render.html')
  await page.evaluate(async () => {
    for (const [name, url, weight] of [
      [
        'Inter',
        '/node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2',
        '100 900',
      ],
      [
        'Bitter',
        '/node_modules/@fontsource/bitter/files/bitter-latin-700-normal.woff2',
        '700',
      ],
    ]) {
      const font = new FontFace(name, 'url(' + url + ')', { weight })
      document.fonts.add(await font.load())
    }
    const { frame } = await import('/scripts/coffee/film.js')
    const canvas = document.querySelector('canvas')
    canvas.getContext('2d', { alpha: false, willReadFrequently: true })
    window.render = (t, type, width = 1280) => {
      frame(canvas, t)
      let image = canvas
      if (width !== 1280) {
        image = document.createElement('canvas')
        image.width = width
        image.height = (width * 9) / 16
        image.getContext('2d').drawImage(canvas, 0, 0, width, image.height)
      }
      return image.toDataURL(type, t === 'cover' ? 0.88 : 0.965).split(',')[1]
    }
  })
  const capture = async (t, type = 'image/png', width = 1280) =>
    Buffer.from(
      await page.evaluate((args) => window.render(...args), [t, type, width]),
      'base64',
    )
  if (process.argv[2] === '--stills') {
    for (const time of process.argv.slice(3)) {
      if (!/^\d+(\.\d+)?$/.test(time) || Number(time) > 60)
        throw Error('Choose frame times between 0 and 60 seconds.')
      await writeFile(
        resolve(cache, time + '.jpg'),
        await capture(
          +time,
          'image/jpeg',
          Number(process.env.STILL_SIZE || 800),
        ),
      )
    }
    console.log('Stills saved to', cache)
  } else {
    const fps = 24
    const temp = resolve(cache, 'coffee-passport.mp4')
    ff = spawn(
      process.env.FFMPEG || 'ffmpeg',
      [
        '-hide_banner',
        '-loglevel',
        'error',
        '-y',
        '-framerate',
        String(fps),
        '-f',
        'image2pipe',
        '-vcodec',
        'png',
        '-i',
        'pipe:0',
        '-an',
        '-c:v',
        'libx264',
        '-threads',
        '3',
        '-preset',
        'medium',
        '-tune',
        'animation',
        '-crf',
        '21',
        '-profile:v',
        'high',
        '-pix_fmt',
        'yuv420p',
        '-g',
        '48',
        '-movflags',
        '+faststart',
        temp,
      ],
      { windowsHide: true, stdio: ['pipe', 'ignore', 'inherit'] },
    )
    await once(ff, 'spawn')
    const done = once(ff, 'close')
    for (let i = 0; i < 60 * fps; i++) {
      if (i % (fps * 10) === 0) console.log('Rendering second', i / fps)
      if (!ff.stdin.write(await capture(i / fps))) await once(ff.stdin, 'drain')
    }
    ff.stdin.end()
    if ((await done)[0] !== 0) throw Error('Video encoding failed')
    await mkdir(out, { recursive: true })
    await copyFile(temp, resolve(out, 'coffee-passport.mp4'))
    await writeFile(
      resolve(out, 'coffee-passport.jpg'),
      await capture('cover', 'image/jpeg', 640),
    )
    console.log('Coffee Passport rendered.')
  }
} finally {
  if (ff && ff.exitCode === null) ff.kill()
  await browser?.close()
  await server.close()
}
