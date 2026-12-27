import React, { useEffect, useRef, useState } from 'react'
import { MapPin, Search, Check, Pencil, Locate } from 'lucide-react'
import { MapCanvas } from './Canvas'
import { Modal } from './Pages'
import {
  coordinates,
  shapes,
  widths,
  presetPoints,
  moveProject,
} from './zoneGeometry'
import {
  parsePhoton,
  searchURL,
} from '../supabase/functions/zone-address/providers.js'
import { endpoint, publicKey } from './cloud'

// Keep a small, short-lived cache in this tab. Searches never go in the project.
const recent = new Map()
async function lookup(query, signal) {
  const at = coordinates(query)
  if (at) return { source: 'coordinates', matches: [{ label: query, at }] }
  if (!/\p{L}/u.test(query) || query.length < 3)
    throw Error(
      'Enter a street and city, or coordinates as latitude, longitude.',
    )
  const key = query.toLowerCase()
  const cached = recent.get(key)
  if (cached?.expires > Date.now()) return cached.value
  const res = await fetch(endpoint + '/functions/v1/zone-address', {
    method: 'POST',
    headers: { apikey: publicKey, 'Content-Type': 'application/json' },
    body: JSON.stringify({ address: query }),
    signal,
  })
  if (res.status === 429)
    throw Error(
      'Address search is busy. Try later or enter latitude, longitude.',
    )
  if (!res.ok)
    throw Error(
      'Search is unavailable. Try again later or enter latitude, longitude.',
    )
  const value = await res.json()
  if (value.source === 'photon') {
    const fallback = await fetch(searchURL('photon', query), {
      signal,
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
    })
    if (!fallback.ok)
      throw Error(
        'Place search is unavailable. Try a full street address or coordinates.',
      )
    value.matches = parsePhoton(await fallback.json(), query)
  }
  if (!value.matches?.length)
    throw Error(
      'No matching address. Include the street number, city, state and ZIP code, or try coordinates.',
    )
  if (recent.size >= 20) recent.delete(recent.keys().next().value)
  recent.set(key, { value, expires: Date.now() + 15 * 60 * 1000 })
  return value
}

function dimensions(shape, size) {
  if (shape === 'circle') return size + ' ft diameter'
  if (shape === 'square') return size + ' ft per side'
  return (
    (shape === 'wide' ? size + ' × ' + size / 2 : size / 2 + ' × ' + size) +
    ' ft'
  )
}
export default function Address({
  existing,
  project,
  initialName,
  color,
  complete,
  close,
}) {
  const [anchor, anchorAt] = useState(project?.zones[0]?.id)
  const [query, write] = useState(''),
    [results, show] = useState(null),
    [index, choose] = useState(0)
  const [name, rename] = useState(initialName),
    [shape, reshape] = useState(existing ? 'keep' : 'circle'),
    [size, resize] = useState(200)
  const [busy, wait] = useState(false),
    [error, report] = useState('')
  const pending = useRef(),
    field = useRef()
  useEffect(() => {
    field.current?.focus()
    return () => pending.current?.abort()
  }, [])
  const [adjusted, adjust] = useState(null)
  const match = results?.matches[index]
  const at = adjusted ?? match?.at
  let points, moved, geometryError
  if (match) {
    try {
      if (project) moved = moveProject(project, at, anchor)
      else points = presetPoints(at, shape, size, existing)
    } catch (e) {
      geometryError = e.message
    }
  }
  async function search(e) {
    e.preventDefault()
    if (busy) return
    const controller = new AbortController()
    pending.current = controller
    wait(true)
    report('')
    const timer = setTimeout(() => controller.abort(), 21000)
    try {
      const value = await lookup(
        query.trim().replace(/\s+/g, ' '),
        controller.signal,
      )
      if (!controller.signal.aborted) {
        adjust(null)
        choose(0)
        show(value)
        field.current?.blur()
      }
    } catch (e) {
      report(
        controller.signal.aborted
          ? 'Search timed out. Try again.'
          : e instanceof TypeError
            ? 'Check your connection and try again.'
            : e.message,
      )
    } finally {
      clearTimeout(timer)
      wait(false)
    }
  }
  function locate() {
    report('')
    if (!navigator.geolocation)
      return report('Location is unavailable in this browser.')
    wait(true)
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        wait(false)
        adjust(null)
        choose(0)
        show({
          source: 'device',
          matches: [
            {
              label: 'Current location',
              at: [coords.longitude, coords.latitude],
            },
          ],
        })
      },
      () => {
        wait(false)
        report(
          'Could not find your location. Try a street address or coordinates.',
        )
      },
      { timeout: 12000, enableHighAccuracy: true },
    )
  }
  function place(e) {
    e.preventDefault()
    if (project ? !moved : !points || !name.trim()) return
    try {
      if (project) complete({ project: moved, anchor })
      else complete({ name: name.trim(), points, at })
    } catch (e) {
      report(e.message)
    }
  }
  return (
    <Modal
      title={
        project
          ? 'Move project'
          : existing
            ? 'Move by address'
            : 'Add by address'
      }
      close={close}
    >
      <div className="address-flow">
        {project && (
          <div className="stack move-all">
            <label>
              Geofence to place here
              <select value={anchor} onChange={(e) => anchorAt(e.target.value)}>
                {project.zones.map((z) => (
                  <option key={z.id} value={z.id}>
                    {z.name}
                  </option>
                ))}
              </select>
            </label>
            <p>
              All geofences and participant markers move together. Review the
              boundaries before sharing.
            </p>
          </div>
        )}
        {!match ? (
          <form className="stack" onSubmit={search}>
            <label>
              Street address or place
              <input
                ref={field}
                autoComplete="off"
                inputMode="search"
                enterKeyHint="search"
                required
                maxLength={180}
                value={query}
                onChange={(e) => {
                  write(e.target.value)
                  report('')
                }}
                readOnly={busy}
                placeholder="301 W 2nd St, Austin, TX 78701"
              />
            </label>
            <p>Include the city and state, or enter latitude, longitude.</p>
            <button className="primary" disabled={busy || !query.trim()}>
              <Search />
              {busy ? 'Searching…' : 'Search'}
            </button>
            {project && (
              <button
                type="button"
                className="secondary"
                disabled={busy}
                onClick={locate}
              >
                <Locate />
                Use my location
              </button>
            )}
            <small>
              Search uses the U.S. Census Bureau and Photon. Avoid confidential
              addresses. Typed coordinates stay on this device during lookup.
            </small>
          </form>
        ) : (
          <form className="stack" onSubmit={place}>
            <div className="address-match">
              <MapPin />
              <div>
                {results.matches.length > 1 ? (
                  <label>
                    Choose a match
                    <select
                      value={index}
                      onChange={(e) => {
                        adjust(null)
                        choose(Number(e.target.value))
                      }}
                    >
                      {results.matches.map((m, i) => (
                        <option key={i} value={i}>
                          {m.label}
                        </option>
                      ))}
                    </select>
                  </label>
                ) : null}
                <strong>{match.label}</strong>
                {adjusted ? (
                  <small>
                    Center adjusted.{' '}
                    <button
                      type="button"
                      className="restore"
                      onClick={() => adjust(null)}
                    >
                      Reset center
                    </button>
                  </small>
                ) : (
                  <small>
                    {match.approximate ? 'Approximate location. ' : ''}Tap the
                    preview to adjust the center.
                  </small>
                )}
              </div>
              <button
                type="button"
                title="Change address"
                onClick={() => {
                  show(null)
                  report('')
                  requestAnimationFrame(() => field.current?.focus())
                }}
              >
                <Pencil />
              </button>
            </div>
            {(points || moved) && (
              <div className="address-preview">
                <MapCanvas
                  p={
                    moved
                      ? {
                          zones: moved.zones,
                          people: [{ id: 'anchor', at }],
                          rules: [],
                        }
                      : {
                          zones: [
                            {
                              id: 'preview',
                              name: '',
                              color,
                              points,
                              active: true,
                            },
                          ],
                          people: [],
                          rules: [],
                        }
                  }
                  readOnly
                  preview
                  tool="view"
                  draw={[]}
                  fitId={[index, shape, size, adjusted, anchor].join('-')}
                  clickMap={adjust}
                  select={() => {}}
                />
              </div>
            )}
            {project ? (
              <small>
                The blue dot marks the chosen location. Tap the map to adjust
                it. Schedules keep their current time zones.
              </small>
            ) : (
              <>
                <div className="shape-row">
                  <label>
                    Shape
                    <select
                      value={shape}
                      onChange={(e) => reshape(e.target.value)}
                    >
                      {existing && (
                        <option value="keep">Keep current shape</option>
                      )}
                      {Object.entries(shapes).map(([key, label]) => (
                        <option value={key} key={key}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </label>
                  {shape !== 'keep' && (
                    <label>
                      Size
                      <select
                        value={size}
                        onChange={(e) => resize(Number(e.target.value))}
                      >
                        {widths.map((n) => (
                          <option value={n} key={n}>
                            {dimensions(shape, n)}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                </div>
                <label>
                  Zone name
                  <input
                    required
                    value={name}
                    maxLength={100}
                    onChange={(e) => rename(e.target.value)}
                    onFocus={(e) => e.target.select()}
                  />
                </label>
              </>
            )}
            {geometryError && (
              <div role="alert" className="error">
                {geometryError}
              </div>
            )}
            <div className="address-actions">
              {!project && !existing && (
                <button
                  type="button"
                  className="secondary"
                  onClick={() => complete({ at })}
                >
                  Center map only
                </button>
              )}
              <button
                disabled={project ? !moved : !points || !name.trim()}
                className="primary grow"
              >
                <Check />
                {project
                  ? 'Move layout'
                  : existing
                    ? 'Save and move'
                    : 'Add geofence'}
              </button>
            </div>
            {results.source === 'photon' && (
              <small>
                Search by{' '}
                <a
                  href="https://github.com/komoot/photon"
                  target="_blank"
                  rel="noreferrer"
                >
                  Photon
                </a>{' '}
                ·{' '}
                <a
                  href="https://www.openstreetmap.org/copyright"
                  target="_blank"
                  rel="noreferrer"
                >
                  © OpenStreetMap contributors
                </a>
              </small>
            )}
            {results.source === 'census' && (
              <small>Address from the U.S. Census Bureau Geocoder</small>
            )}
          </form>
        )}
        {error && (
          <div role="alert" className="error">
            {error}
          </div>
        )}
      </div>
    </Modal>
  )
}
