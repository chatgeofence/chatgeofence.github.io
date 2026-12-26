// Return a small, consistent result to the zone editor. No upstream URLs are user supplied.
function match(label, at, approximate) {
  if (
    typeof label !== 'string' ||
    !label.trim() ||
    !Array.isArray(at) ||
    !Number.isFinite(at[0]) ||
    !Number.isFinite(at[1]) ||
    Math.abs(at[0]) > 180 ||
    Math.abs(at[1]) > 85
  )
    return null
  return { label: label.slice(0, 240), at: at.slice(0, 2), approximate }
}

export function parseCensus(data) {
  return data.result.addressMatches
    .map((a) =>
      match(a.matchedAddress, [a.coordinates?.x, a.coordinates?.y], true),
    )
    .filter(Boolean)
    .slice(0, 5)
}

export function parsePhoton(data, query) {
  const streetNumber = query.match(/^\d+\b/)?.[0]
  const seen = new Set()
  return data.features
    .map((feature) => {
      const p = feature.properties || {}
      if (feature.geometry?.type !== 'Point') return null
      const number = String(p.housenumber || '')
      // Never silently substitute a different house, a whole city, or a street midpoint.
      if (streetNumber && number !== streetNumber) return null
      if (
        !number &&
        [
          'country',
          'state',
          'county',
          'city',
          'district',
          'locality',
          'street',
        ].includes(p.type)
      )
        return null
      const street = [number, p.street].filter(Boolean).join(' ')
      const label = [
        ...new Set(
          [
            p.name,
            street,
            p.city || p.county,
            p.state,
            p.postcode,
            p.country,
          ].filter(Boolean),
        ),
      ].join(', ')
      if (seen.has(label)) return null
      seen.add(label)
      return match(label, feature.geometry.coordinates, !number)
    })
    .filter(Boolean)
    .slice(0, 5)
}

export function searchURL(provider, query) {
  if (provider === 'census') {
    const url = new URL(
      'https://geocoding.geo.census.gov/geocoder/locations/onelineaddress',
    )
    url.search = new URLSearchParams({
      benchmark: 'Public_AR_Current',
      format: 'json',
      address: query.replace(
        /,?\s+(?:U\.?S\.?A?\.?|United States(?: of America)?)$/i,
        '',
      ),
    })
    return url
  }
  const url = new URL('https://photon.komoot.io/api/')
  url.search = new URLSearchParams({ q: query, limit: '8', lang: 'en' })
  return url
}
