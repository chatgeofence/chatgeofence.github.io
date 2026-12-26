import React, { useState, useEffect, useRef } from 'react'
import { LocateFixed, Pause, Clock, Activity, LockKeyhole } from 'lucide-react'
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
  return data
}
export function Player({ ticket }) {
  const [walk, set] = useState(null),
    [error, fail] = useState(''),
    [active, track] = useState(false),
    [position, place] = useState(null),
    [hint, say] = useState(''),
    [focus, pan] = useState(null)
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
        set({ ...data, sample })
        fail('')
      } catch (e) {
        if (closed) return
        if (/ended|invalid/i.test(e.message)) {
          set(null)
          track(false)
          closed = true
          fail('This walk test has ended or the link is invalid.')
        } else
          fail('Can’t refresh the walk test. Check your connection. Retrying…')
      } finally {
        busy = false
        if (queue.current !== sample && queue.current !== null) sync()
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
    <div className="player">
      <header>
        <Brand />
        <small>Walk test</small>
      </header>
      {!walk ? (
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
          <h1>{walk.name}</h1>
          <p>
            Playing as <b>{walk.participant}</b>
          </p>
          <section className="walkmap">
            <MapCanvas
              p={{
                zones: walk.zones,
                rules: [],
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
              fitId={0}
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
              : 'Start to check your location on this phone. Other players see zone activity and your role name. Your GPS coordinates stay on this device.'}
          </p>
          <button
            className={active ? 'secondary' : 'primary'}
            onClick={() => {
              place(null)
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
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          {current && (
            <>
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
