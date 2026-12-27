import test from 'node:test'
import assert from 'node:assert/strict'
import worker, { rangeOf } from '../worker.js'
test('public links use the secure apex and keep their query parameters', async () => {
  for (const origin of [
    'http://geofence.chat',
    'http://www.geofence.chat',
    'https://www.geofence.chat',
  ]) {
    const response = await worker.fetch(
      new Request(origin + '/?code=a%2Bb&from=studio'),
    )
    assert.equal(response.status, 301)
    assert.equal(
      response.headers.get('location'),
      'https://geofence.chat/?code=a%2Bb&from=studio',
    )
  }
})
test('the secure apex and Cloudflare preview serve the site without a redirect', async () => {
  const env = { ASSETS: { fetch: () => new Response('home') } }
  for (const name of [
    'geofence.chat',
    'geofence-studio.chatgeofence.workers.dev',
  ]) {
    const response = await worker.fetch(
      new Request('https://' + name + '/'),
      env,
    )
    assert.equal(response.status, 200)
    assert.equal(await response.text(), 'home')
  }
})
test('single ranges, suffix, open end, clipping and invalid ranges', () => {
  assert.deepEqual(rangeOf('bytes=0-1', 10), [0, 1])
  assert.deepEqual(rangeOf('bytes=-3', 10), [7, 9])
  assert.deepEqual(rangeOf('bytes=3-', 10), [3, 9])
  assert.deepEqual(rangeOf('bytes=3-80', 10), [3, 9])
  assert.equal(rangeOf('bytes=10-', 10), false)
  assert.equal(rangeOf('bytes=-0', 10), false)
  assert.equal(rangeOf('bytes=5-1', 10), false)
  assert.equal(rangeOf('bytes=1-2,5-7', 10), null)
  assert.equal(rangeOf('bytes=-', 10), null)
})
test('video seeking uses the correct bytes across chunk boundaries', async () => {
  const source = 'abcdefghij'
  const env = {
    ASSETS: {
      fetch: () =>
        new Response(
          new ReadableStream({
            start(ctrl) {
              for (const s of ['ab', 'cdef', 'ghij'])
                ctrl.enqueue(new TextEncoder().encode(s))
              ctrl.close()
            },
          }),
          {
            headers: {
              'content-type': 'video/mp4',
              'content-length': '10',
              etag: '"current"',
            },
          },
        ),
    },
  }
  const ops = []
  const run = (headers) =>
    worker.fetch(
      new Request('https://example.org/test.mp4', { headers }),
      env,
      { waitUntil: (job) => ops.push(job) },
    )
  globalThis.FixedLengthStream = class extends TransformStream {
    constructor() {
      super()
    }
  }
  try {
    const result = await run({ Range: 'bytes=3-7' })
    assert.equal(result.status, 206)
    assert.equal(result.headers.get('Content-Range'), 'bytes 3-7/10')
    assert.equal(await result.text(), source.slice(3, 8))
    assert.equal((await run({ Range: 'bytes=11-' })).status, 416)
    assert.equal(
      await (await run({ Range: 'bytes=1-2', 'If-Range': '"old"' })).text(),
      source,
    )
    await Promise.all(ops)
  } finally {
    delete globalThis.FixedLengthStream
  }
})
