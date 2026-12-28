import { Checklists } from './Checklists.jsx'
import React, { useState, useEffect, useRef } from 'react'
import {
  Volume2,
  VolumeX,
  Bell,
  LocateFixed,
  Pause,
  Clock,
  Activity,
  LockKeyhole,
} from 'lucide-react'
import { Chat } from './Chats'
import { GameHeading } from './ProjectStyle'
import { checkAppearance, appearanceVars } from './appearance'
import { Brand } from './Pages'
import { Discoveries, LeaveNote } from './Items'
import { db, result } from './cloud'
import { MapCanvas } from './Canvas'
import { contains, palette, checkShape, center } from './model'

function checked(data) {
  if (
    !Array.isArray(data?.zones) ||
    !Array.isArray(data.activity) ||
    !data.activity.every((x) => typeof x === 'string') ||
    typeof data.name !== 'string' ||
    typeof data.participant !== 'string'
  )
    throw Error('Invalid test.')
  for (const zone of data.zones) {
    if (
      !palette.includes(zone.color) ||
      typeof zone.id !== 'string' ||
      typeof zone.name !== 'string' ||
      typeof zone.active !== 'boolean'
    )
      throw Error('Invalid zone.')
    checkShape(zone.points)
  }
  checkAppearance(data.appearance)
  return data
}
function beep(context) {
  if (!context || context.state !== 'running' || document.hidden) return
  const tone = context.createOscillator(),
    volume = context.createGain()
  const t = context.currentTime
  tone.frequency.value = 740
  volume.gain.setValueAtTime(0, t)
  volume.gain.linearRampToValueAtTime(0.08, t + 0.012)
  volume.gain.exponentialRampToValueAtTime(0.0001, t + 0.36)
  tone.connect(volume).connect(context.destination)
  tone.start(t)
  tone.stop(t + 0.37)
}

// Resolve earlier announcements from the current filtered response.
function Announcement({ walk, current, audio }) {
  const before = useRef(null)
  const [notice, announce] = useState([])
  const labels = new Map()
  for (const z of walk.zones) if (z.alert) labels.set('z' + z.id, z.name)
  for (const a of walk.peers || []) if (a.alert) labels.set('p' + a.id, a.name)
  for (const r of walk.rules || [])
    if (r.alert)
      labels.set(
        'r' + r.id,
        'Connection to ' + walk.zones.find((z) => z.id === r.to)?.name,
      )
  if (current)
    for (const item of walk.items || [])
      if (item.alert)
        labels.set(
          'i' + item.id,
          'Item in ' + walk.zones.find((z) => z.id === item.zone)?.name,
        )
  if (current)
    for (const list of walk.checklists || [])
      if (list.alert) labels.set('list:' + list.zone, list.title)
  for (const room of walk.chats || [])
    if (room.alert && (room.scope === 'map' || current))
      labels.set('c' + room.id, room.title || 'Chat room')
  const keys = JSON.stringify([...labels.keys()])
  useEffect(() => {
    const ids = JSON.parse(keys)
    const added =
      before.current && ids.filter((k) => !before.current.includes(k))
    before.current = ids
    if (added?.length) {
      announce(added)
      beep(audio.current)
    }
  }, [keys])
  useEffect(() => {
    if (!notice.length) return
    const timer = setTimeout(() => announce([]), 12000)
    return () => clearTimeout(timer)
  }, [notice])
  const text = [
    ...new Set(notice.map((key) => labels.get(key)).filter(Boolean)),
  ].join(', ')
  return text ? (
    <div className="announcement" role="status">
      <Bell />
      Now visible · {text}
    </div>
  ) : null
}

export function Player({ ticket }) {
  const [walk, set] = useState(null),
    [error, fail] = useState(''),
    [active, track] = useState(false),
    [position, place] = useState(null),
    [hint, say] = useState(''),
    [focus, pan] = useState(null)
  const gameTitle = walk?.appearance?.title?.trim() || walk?.name
  useEffect(() => {
    if (!gameTitle) return
    const before = document.title
    document.title = gameTitle + ' · Geofence.chat'
    return () => {
      document.title = before
    }
  }, [gameTitle])
  const audio = useRef(null)
  const [sound, enableSound] = useState(false)
  async function toggleSound() {
    if (audio.current) {
      audio.current.close().catch(() => {})
      audio.current = null
      enableSound(false)
      return
    }
    try {
      const ctx = new AudioContext()
      audio.current = ctx
      await ctx.resume()
      if (audio.current === ctx) enableSound(true)
    } catch {
      audio.current?.close().catch(() => {})
      audio.current = null
      say('Sound unavailable. Visual alerts are still on.')
    }
  }
  useEffect(
    () => () => {
      audio.current?.close().catch(() => {})
    },
    [],
  )
  const queue = useRef(null),
    confirmed = useRef(null),
    poll = useRef(null)
  useEffect(() => {
    let closed = false,
      busy = false,
      revision = null
    const sync = async () => {
      if (closed || busy || document.hidden) return
      if (!/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(ticket)) {
        closed = true
        fail('This invitation link is invalid.')
        return
      }
      busy = true
      const sample = queue.current
      try {
        const raw = await result(
          db.rpc('walk_step', {
            ticket,
            inside_ids: sample,
            known: sample === confirmed.current ? revision : null,
          }),
        )
        if (raw.unchanged) {
          if (!closed) fail('')
          return
        }
        const data = checked(raw)
        revision = data.revision
        if (closed) return
        confirmed.current = sample
        // The walk design is immutable and arrives on the opening request.
        set((old) => ({
          ...data,
          sample,
          appearance: data.appearance ?? old?.appearance,
        }))
        fail('')
      } catch (e) {
        if (closed) return
        if (/not started yet/i.test(e.message)) {
          track(false)
          set(null)
          fail(
            'This experience hasn’t started yet. This page will check again automatically.',
          )
        } else if (/ended|invalid/i.test(e.message)) {
          set(null)
          track(false)
          closed = true
          fail('This experience has ended or the link is invalid.')
        } else {
          queue.current = null
          place(null)
          track(false)
          say('Location paused after a connection error.')
          fail(
            'Can’t refresh this experience. Check your connection. Retrying…',
          )
        }
      } finally {
        busy = false
        if (queue.current !== sample) sync()
      }
    }
    const visible = () => {
      if (document.hidden) {
        queue.current = null
        track(false)
        place(null)
        say('Location paused while the page was hidden.')
      } else sync()
    }
    document.addEventListener('visibilitychange', visible)
    poll.current = sync
    sync()
    const timer = setInterval(sync, 5000)
    return () => {
      closed = true
      clearInterval(timer)
      document.removeEventListener('visibilitychange', visible)
    }
  }, [ticket])
  const zones = useRef()
  zones.current = walk?.zones
  useEffect(() => {
    if (!active) return
    if (!navigator.geolocation) {
      say('This browser does not support location.')
      track(false)
      return
    }
    let stopped = false
    const id = navigator.geolocation.watchPosition(
      ({ coords }) => {
        if (stopped || document.hidden || !zones.current) return
        const at = [coords.longitude, coords.latitude]
        if (coords.accuracy > 60 || Math.abs(at[1]) > 85) {
          queue.current = null
          place(null)
          say('Waiting for a more precise location. Try moving outdoors.')
          return
        }
        place(at)
        say('GPS accuracy about ' + Math.round(coords.accuracy) + ' m')
        const ids = zones.current
          .filter((z) => contains(z, at))
          .map((z) => z.id)
        if (JSON.stringify(queue.current) === JSON.stringify(ids)) return
        queue.current = ids
        poll.current()
      },
      (e) => {
        if (stopped) return
        queue.current = null
        place(null)
        say(
          e.code === 1
            ? 'Location blocked. Allow location for this site in your browser to start.'
            : 'Waiting for GPS. Check location settings and try again.',
        )
        if (e.code === 1) track(false)
      },
      { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 },
    )
    return () => {
      stopped = true
      navigator.geolocation.clearWatch(id)
      queue.current = null
      confirmed.current = null
    }
  }, [active])
  // A timed reveal or another participant's rule can change the set of
  // polygons without a GPS event. Resample the last good point locally.
  useEffect(() => {
    if (!active || !position || !walk || document.hidden) return
    const ids = walk.zones.filter((z) => contains(z, position)).map((z) => z.id)
    if (JSON.stringify(ids) === JSON.stringify(queue.current)) return
    queue.current = ids
    poll.current()
  }, [active, position, walk?.zones])
  const here =
    position && walk ? walk.zones.filter((z) => contains(z, position)) : []
  const current =
    active &&
    position &&
    !error &&
    walk?.sample &&
    walk.sample === queue.current
  const openZones = here.filter((z) => z.active)
  return (
    <div
      className={walk?.appearance ? 'player styled-player' : 'player'}
      style={walk?.appearance ? appearanceVars(walk.appearance) : undefined}
    >
      <header>
        <Brand />
        <small>Player</small>
        {walk && typeof AudioContext !== 'undefined' && (
          <button
            className="alarm-sound"
            aria-label="Alarm sound"
            aria-pressed={sound}
            title={
              sound
                ? 'Mute scheduled alerts'
                : 'Play a sound for scheduled alerts'
            }
            onClick={toggleSound}
          >
            {sound ? <Volume2 /> : <VolumeX />}
            {sound ? 'Sound on' : 'Sound off'}
          </button>
        )}
      </header>
      {!walk || error ? (
        <article className="waiting" role="status">
          {error || 'Opening your invitation…'}
        </article>
      ) : (
        <article>
          <h3>
            <Clock />
            Until{' '}
            {new Date(walk.expires).toLocaleString(undefined, {
              month: 'short',
              day: 'numeric',
              hour: 'numeric',
              minute: '2-digit',
            })}
          </h3>
          {walk.appearance ? (
            <GameHeading name={walk.name} appearance={walk.appearance} />
          ) : (
            <h1>{walk.name}</h1>
          )}
          <div className="row player-role">
            <p>
              Playing as <b>{walk.participant}</b>
            </p>
            <Chat
              rooms={(walk.chats || []).filter(
                (r) => r.scope === 'map' || current,
              )}
              zones={walk.zones}
              ticket={ticket}
              refresh={() => poll.current()}
              revision={walk.revision}
            />
          </div>
          <Announcement walk={walk} current={current} audio={audio} />
          {!walk.zones.length && <p>No zones are visible to you right now.</p>}
          <section className="walkmap">
            <MapCanvas
              p={{
                zones: walk.zones,
                rules: (walk.rules || []).filter(
                  (r) => r.line && (!r.chat || current),
                ),
                people: position
                  ? [{ at: position, id: 'self', name: 'You', team: '' }]
                  : [],
              }}
              tool="view"
              selected={null}
              select={() => {}}
              clickMap={() => {}}
              draw={[]}
              sim={null}
              fitId={walk.zones.map((z) => z.id).join(',')}
              focus={focus}
              notify={say}
              readOnly
            />
            {position && (
              <button
                className="floating recenter"
                title="Center on me"
                onClick={() => pan({ at: position })}
              >
                <LocateFixed />
              </button>
            )}
          </section>
          <div className="zones">
            {walk.zones.map((z) => (
              <button key={z.id} onClick={() => pan({ at: center(z) })}>
                {!z.active ? (
                  <LockKeyhole />
                ) : (
                  <span style={{ background: z.color }} />
                )}
                {z.name}
              </button>
            ))}
          </div>
          <p>
            {active
              ? here.length
                ? 'Inside ' + here.map((z) => z.name).join(', ')
                : position
                  ? 'Outside the zones'
                  : 'Finding your location…'
              : 'Start to check your location on this phone. Visibility settings control who sees your name and activity. Your GPS coordinates stay on this device.'}
          </p>
          <button
            className={active ? 'secondary' : 'primary'}
            onClick={() => {
              place(null)
              if (active) {
                queue.current = null
                poll.current()
              }
              say('')
              track(!active)
            }}
          >
            {active ? <Pause /> : <LocateFixed />}
            {active ? 'Stop location' : 'Start location'}
          </button>
          <small role="status">
            {hint ||
              'Keep this page visible while walking. Hiding it pauses location.'}
          </small>
          {current && (
            <>
              <Checklists
                live
                lists={walk.checklists}
                zones={openZones}
                change={async (place, action) => {
                  if (
                    document.hidden ||
                    !queue.current?.includes(place) ||
                    queue.current !== confirmed.current
                  )
                    throw Error('Check your location and try again.')
                  try {
                    const fresh = await result(
                      db.rpc('walk_checklist', { ticket, place, action }),
                    )
                    set((old) =>
                      old && old.sample === queue.current && old.checklists
                        ? {
                            ...old,
                            checklists: old.checklists.map((list) =>
                              list.zone === place ? fresh : list,
                            ),
                          }
                        : old,
                    )
                  } finally {
                    poll.current()
                  }
                }}
              />
              <Discoveries
                items={walk.items || []}
                score={walk.score}
                zones={walk.zones}
                ticket={ticket}
              />
              {openZones.length > 0 && walk.peers?.length > 0 && (
                <LeaveNote
                  key={openZones.map((z) => z.id).join(',')}
                  walk={walk}
                  here={openZones}
                  ticket={ticket}
                  refresh={() => poll.current()}
                />
              )}
            </>
          )}
          <h2>
            <Activity />
            Shared activity
          </h2>
          <section aria-live="polite">
            {walk.activity.length === 0 ? (
              <p>No visits yet.</p>
            ) : (
              walk.activity.map((v, i) => (
                <div className="event" key={i}>
                  {v}
                </div>
              ))
            )}
          </section>
        </article>
      )}
    </div>
  )
}
