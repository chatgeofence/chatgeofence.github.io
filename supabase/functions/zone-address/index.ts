import { parseCensus, searchURL } from './providers.js'

async function reserve(source: string) {
  const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
  const res = await fetch(
    Deno.env.get('SUPABASE_URL') + '/rest/v1/rpc/reserve_address_search',
    {
      method: 'POST',
      headers: {
        apikey: key,
        authorization: 'Bearer ' + key,
        'content-type': 'application/json',
      },
      body: JSON.stringify({ source }),
      signal: AbortSignal.timeout(3500),
    },
  )
  if (!res.ok) throw new Error('Budget unavailable')
  return (await res.json()) === true
}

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
    'Cache-Control': 'no-store',
  }
  const respond = (data: unknown, status = 200) =>
    Response.json(data, { status, headers })
  if (request.method === 'OPTIONS')
    return new Response(null, { status: 204, headers })
  if (request.method !== 'POST') return respond({}, 405)
  if (
    !request.headers.get('content-type')?.startsWith('application/json') ||
    Number(request.headers.get('content-length')) > 1600
  )
    return respond({}, 400)
  let query = ''
  try {
    const raw = await request.text()
    const body = raw.length <= 1600 && JSON.parse(raw)
    if (typeof body?.address === 'string')
      query = body.address.trim().replace(/\s+/g, ' ')
  } catch {
    return respond({}, 400)
  }
  if (query.length < 3 || query.length > 180 || !/\p{L}/u.test(query))
    return respond({}, 400)

  try {
    if (/^\d/.test(query)) {
      if (!(await reserve('census'))) return respond({}, 429)
      try {
        const response = await fetch(searchURL('census', query), {
          headers: {
            Accept: 'application/json',
            'User-Agent':
              'Geofence.chat Studio/1.0 (https://geofence.chat/#contact)',
          },
          redirect: 'error',
          signal: AbortSignal.timeout(6500),
        })
        if (response.ok) {
          const matches = parseCensus(await response.json())
          if (matches.length) return respond({ matches, source: 'census' })
        }
      } catch {
        // The street lookup can time out. The interactive fallback has its own budget.
      }
    }
    // Photon provides CORS for interactive browser searches. No automatic retries.
    if (!(await reserve('photon'))) return respond({}, 429)
    return respond({ source: 'photon' })
  } catch {
    return respond({}, 503)
  }
})
