import sizes from './scripts/film-sizes.json' with { type: 'json' }
// Some static asset responses ignore Range. Mobile players need byte
// ranges to seek.
export function rangeOf(header, size) {
  const parts = /^bytes=(\d*)-(\d*)$/i.exec(header.trim())
  if (!parts || !(parts[1] || parts[2])) return null
  const start = parts[1]
    ? Number(parts[1])
    : Math.max(0, size - Number(parts[2]))
  const end =
    parts[1] && parts[2] ? Math.min(size - 1, Number(parts[2])) : size - 1
  return start <= end ? [start, end] : false
}

// Copy only the requested bytes without buffering each film in worker memory.
async function sendBytes(body, writer, start, end) {
  const reader = body.getReader()
  let offset = 0
  try {
    while (offset <= end) {
      const { done, value } = await reader.read()
      if (done) break
      if (offset + value.length > start)
        await writer.write(
          value.subarray(Math.max(0, start - offset), end + 1 - offset),
        )
      offset += value.length
    }
    await writer.close()
  } catch (e) {
    await writer.abort(e).catch(() => {})
  } finally {
    await reader.cancel().catch(() => {})
  }
}

export default {
  async fetch(request, env, ctx) {
    // Keep drafts, sign-in callbacks and invitations on the original origin.
    // The browser carries the fragment through this redirect.
    const url = new URL(request.url)
    if (
      url.hostname === 'www.geofence.chat' ||
      (url.hostname === 'geofence.chat' && url.protocol === 'http:')
    ) {
      url.protocol = 'https:'
      url.hostname = 'geofence.chat'
      url.port = ''
      return Response.redirect(url.href, 301)
    }
    const file = await env.ASSETS.fetch(request)
    if (
      file.status !== 200 ||
      !file.headers.get('content-type')?.startsWith('video/mp4')
    )
      return file
    const size =
      Number(file.headers.get('content-length')) || sizes[url.pathname]
    if (
      !size ||
      !Number.isSafeInteger(size) ||
      file.headers.has('content-encoding')
    )
      return file
    const headers = new Headers(file.headers)
    headers.set('Accept-Ranges', 'bytes')
    const match = request.headers.get('If-Range')
    const range =
      request.method === 'GET' && (!match || match === headers.get('ETag'))
        ? rangeOf(request.headers.get('Range') || '', size)
        : null
    if (range === null) return new Response(file.body, { headers })
    if (!range) {
      ctx.waitUntil(file.body.cancel())
      headers.set('Content-Range', 'bytes */' + size)
      headers.delete('Content-Length')
      return new Response(null, { status: 416, headers })
    }
    const [start, end] = range
    headers.set('Content-Range', 'bytes ' + start + '-' + end + '/' + size)
    headers.set('Content-Length', String(end - start + 1))
    const { readable, writable } = new FixedLengthStream(end - start + 1)
    ctx.waitUntil(sendBytes(file.body, writable.getWriter(), start, end))
    return new Response(readable, { status: 206, headers })
  },
}
