// Never publish a permanent or reusable download URL. Recheck the role,
// expiry, current membership and item rules before streaming private bytes.
Deno.serve(async (request) => {
  const origin = request.headers.get('origin') || ''
  if (
    origin !== 'https://geofence.chat' &&
    origin !== 'https://geofence-studio.chatgeofence.workers.dev' &&
    !/^http:\/\/(?:localhost|127\.0\.0\.1):\d{1,5}$/.test(origin)
  )
    return new Response(null, { status: 403 })
  const headers = {
    'Access-Control-Allow-Origin': origin,
    Vary: 'Origin',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'content-type, apikey',
    'Cache-Control': 'private, no-store',
    'X-Content-Type-Options': 'nosniff',
  }
  const empty = (status: number) => new Response(null, { status, headers })
  if (request.method === 'OPTIONS') return empty(204)
  if (request.method !== 'POST') return empty(405)
  if (
    !request.headers.get('content-type')?.startsWith('application/json') ||
    Number(request.headers.get('content-length')) > 512
  )
    return empty(400)
  const body = await request.json().catch(() => null)
  if (
    typeof body?.ticket !== 'string' ||
    !/^[a-f0-9-]{36}$/i.test(body.ticket) ||
    typeof body?.item_id !== 'string' ||
    !/^[a-zA-Z0-9_-]{1,64}$/.test(body.item_id)
  )
    return empty(400)
  const root = Deno.env.get('SUPABASE_URL')!
  const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
  const auth = { apikey: key, authorization: 'Bearer ' + key }
  try {
    const check = await fetch(root + '/rest/v1/rpc/walk_file', {
      method: 'POST',
      headers: { ...auth, 'Content-Type': 'application/json' },
      body: JSON.stringify({ ticket: body.ticket, item_id: body.item_id }),
      signal: AbortSignal.timeout(5000),
    })
    if (!check.ok) return empty(403)
    const path = await check.json()
    if (
      typeof path !== 'string' ||
      !/^[a-f0-9-]{36}\/[a-f0-9-]{36}$/.test(path)
    )
      return empty(403)
    const file = await fetch(
      root + '/storage/v1/object/authenticated/zone-items/' + path,
      {
        headers: auth,
        redirect: 'error',
        signal: AbortSignal.timeout(10000),
      },
    )
    if (!file.ok) return empty(404)
    const bytes = await file.arrayBuffer()
    if (bytes.byteLength < 1 || bytes.byteLength >= 500000) return empty(413)
    return new Response(bytes, {
      headers: {
        ...headers,
        'Content-Type': 'application/octet-stream',
        'Content-Disposition': 'attachment',
      },
    })
  } catch {
    return empty(503)
  }
})
