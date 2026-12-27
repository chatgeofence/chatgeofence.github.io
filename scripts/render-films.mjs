// Render the template gallery locally. Requires Playwright Chromium with AVC
// encoding and FFmpeg for lossless remuxing into seekable MP4s.
import { walkthroughs } from '../studio/walkthroughs.js'
import { chromium } from '@playwright/test'
import { createServer } from 'vite'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdir, writeFile, copyFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const cache = resolve(root, 'node_modules/.cache/template-films')
const out = resolve(root, 'studio/media')
await mkdir(cache, { recursive: true })
const server = await createServer({
  root,
  configFile: false,
  server: {
    host: '127.0.0.1',
    port: 4286,
    watch: null,
    hmr: false,
    open: false,
  },
  optimizeDeps: { include: ['@turf/boolean-point-in-polygon', '@turf/kinks'] },
  logLevel: 'error',
})
let browser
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

    const { createFilm } = await import('/scripts/films/film.js')
    const canvas = document.querySelector('canvas')
    canvas.getContext('2d', { alpha: false, willReadFrequently: true })
    window.prepare = (slug) => {
      window.film = createFilm(slug)
    }
    window.preview = (t, width) => {
      const out = document.createElement('canvas')
      const times =
        t === 'sheet' ? film.shots.map((s) => s.begin + s.length * 0.82) : [t]
      const cols = t === 'sheet' ? 3 : 1
      out.width = width * cols
      const height = (width * 9) / 16
      out.height = height * Math.ceil(times.length / cols)
      const ctx = out.getContext('2d')
      ctx.imageSmoothingQuality = 'high'
      times.forEach((v, i) => {
        film.frame(canvas, v)
        ctx.drawImage(
          canvas,
          (i % cols) * width,
          Math.floor(i / cols) * height,
          width,
          height,
        )
      })
      return out.toDataURL('image/jpeg', 0.9).split(',')[1]
    }
    window.encode = async (fps) => {
      const settings = {
        codec: 'avc1.42001f',
        width: 1280,
        height: 720,
        framerate: fps,
        bitrate: 1150000,
        avc: { format: 'annexb' },
        hardwareAcceleration: 'prefer-software',
      }
      if (!(await VideoEncoder.isConfigSupported(settings)).supported)
        throw Error('AVC not supported')
      let fail
      const chunks = []
      const encoder = new VideoEncoder({
        error: (e) => {
          fail = e
        },
        output: (chunk) => {
          const data = new Uint8Array(chunk.byteLength)
          chunk.copyTo(data)
          chunks.push(data)
        },
      })
      encoder.configure(settings)
      for (let i = 0; i < fps * 60; i++) {
        if (fail) throw fail
        film.frame(canvas, i / fps)
        const frame = new VideoFrame(canvas, {
          timestamp: Math.round((i * 1e6) / fps),
        })
        encoder.encode(frame, { keyFrame: i % (fps * 2) === 0 })
        frame.close()
        while (encoder.encodeQueueSize > 5 && !fail)
          await new Promise((done) => setTimeout(done, 2))
      }
      await encoder.flush()
      encoder.close()
      if (chunks.length !== fps * 60)
        throw Error('Unexpected frame count ' + chunks.length)
      const reader = new FileReader()
      const data = new Promise((ok, bad) => {
        reader.onload = () => ok(reader.result.split(',')[1])
        reader.onerror = bad
      })
      reader.readAsDataURL(new Blob(chunks))
      return data
    }
  })
  const options = process.argv.slice(2)
  const pick = options.filter((arg) => !arg.startsWith('--'))
  const list = pick.length ? pick : Object.keys(walkthroughs)
  for (const slug of list) {
    if (!Object.hasOwn(walkthroughs, slug))
      throw Error('Unknown walkthrough ' + slug)
    await page.evaluate((s) => window.prepare(s), slug)
    async function still(name, time, width) {
      const data = await page.evaluate(
        ([time, width]) => window.preview(time, width),
        [time, width],
      )
      await writeFile(name, Buffer.from(data, 'base64'))
    }
    if (options.includes('--sheet')) {
      await still(
        resolve(cache, slug + '-sheet.jpg'),
        'sheet',
        Number(process.env.STILL_SIZE || 384),
      )
      await still(resolve(cache, slug + '.jpg'), 'cover', 480)
      console.log('Checked', slug)
      continue
    }
    const fps = 24
    console.time(slug)
    const raw = resolve(cache, slug + '.h264')
    const temp = resolve(cache, slug + '.mp4')
    const bytes = await page.evaluate((fps) => window.encode(fps), fps)
    await writeFile(raw, Buffer.from(bytes, 'base64'))
    const ff = spawn(
      process.env.FFMPEG || 'ffmpeg',
      [
        '-hide_banner',
        '-loglevel',
        'error',
        '-y',
        '-r',
        String(fps),
        '-f',
        'h264',
        '-i',
        raw,
        '-an',
        '-c:v',
        'copy',
        '-movflags',
        '+faststart',
        temp,
      ],
      { windowsHide: true, stdio: ['ignore', 'ignore', 'inherit'] },
    )
    if ((await once(ff, 'close'))[0] !== 0)
      throw Error('Unable to create ' + temp)
    await mkdir(out, { recursive: true })
    await copyFile(temp, resolve(out, slug + '.mp4'))
    await still(resolve(out, slug + '.jpg'), 'cover', 640)
    console.timeEnd(slug)
  }
} finally {
  await browser?.close()
  await server.close()
}
