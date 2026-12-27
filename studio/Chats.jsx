import React, { useEffect, useRef, useState } from 'react'
import {
  Plus,
  Pencil,
  Trash2,
  MessagesSquare,
  Send,
  LockKeyhole,
} from 'lucide-react'
import { Modal } from './Pages'
import { Options } from './Items'
import { VisibilityFields } from './Visibility.jsx'
import { configured } from './visibility.js'
import { rule, uid } from './model'
import { db, result } from './cloud'
import './chats.css'

function route(room, zones) {
  const name = (id) => zones.find((z) => z.id === id)?.name || ''
  if (room.scope === 'map') return 'Whole map'
  if (room.scope === 'zone') return name(room.from)
  return name(room.from) + (room.both ? ' ↔ ' : ' → ') + name(room.to)
}
function description(r, zones) {
  return route(
    { ...r, scope: r.chatScope || 'pair', both: r.chatDirection !== 'forward' },
    zones,
  )
}

export function ChatFields({ p, item, change }) {
  const pair = !item.chatScope || item.chatScope === 'pair'
  const writers = item.chatWriters
  return (
    <>
      {pair && (
        <label>
          Chat direction
          <select
            value={item.chatDirection || 'both'}
            onChange={(e) => change({ chatDirection: e.target.value })}
          >
            <option value="both">Two-way · either zone</option>
            <option value="forward">One-way · starting zone sends</option>
          </select>
        </label>
      )}
      <small>
        {item.chatScope === 'map'
          ? 'Eligible players can chat anywhere in this walk, even with location off.'
          : !pair
            ? 'Players must be inside this active geofence.'
            : item.chatDirection === 'forward'
              ? 'Only players in the starting zone can send. Players in the destination can read.'
              : 'Players in either zone can read and reply. Both zones must be active and visible.'}
      </small>
      <label>
        Room name
        <input
          maxLength={64}
          value={item.chatTitle || ''}
          placeholder={description(item, p.zones)}
          onChange={(e) => change({ chatTitle: e.target.value })}
        />
      </label>
      <label>
        Room rules · optional
        <textarea
          maxLength={500}
          rows={2}
          placeholder="Shown above the conversation"
          value={item.chatGuide || ''}
          onChange={(e) => change({ chatGuide: e.target.value })}
        />
      </label>
      <details className="visibility chat-settings">
        <summary>
          Access & schedule
          {(configured(item) ||
            item.team ||
            writers ||
            item.visits?.length > 0) && <b>•</b>}
        </summary>
        <div className="stack">
          <VisibilityFields p={p} item={item} change={change} kind="chats" />
          <label>
            Team filter
            <input
              maxLength={100}
              value={item.team}
              placeholder="Any team"
              onChange={(e) => change({ team: e.target.value })}
            />
          </label>
          <Options
            title="Must visit first · optional"
            choices={p.zones}
            selected={item.visits || []}
            change={(visits) => change({ visits })}
            empty="Add a geofence to require a visit."
          />
          <label>
            Who can send
            <select
              value={writers ? 'some' : 'all'}
              onChange={(e) =>
                change({
                  chatWriters: e.target.value === 'some' ? [] : undefined,
                })
              }
            >
              <option value="all">Anyone with access</option>
              <option value="some">Selected senders</option>
            </select>
          </label>
          {writers && (
            <Options
              title="Allow sending for"
              choices={p.people}
              selected={writers}
              change={(chatWriters) => change({ chatWriters })}
              empty="Add participants first."
            />
          )}
          <small>
            Only eligible players can send. Other players with access can read.
            Messages from hidden participants stay hidden.
          </small>
          {pair && (
            <label className="inline">
              <input
                type="checkbox"
                checked={!!item.visibility?.line}
                onChange={(e) =>
                  change({
                    visibility: { ...item.visibility, line: e.target.checked },
                  })
                }
              />
              Show line on phones
            </label>
          )}
        </div>
      </details>
    </>
  )
}

export function RoomEditor({ p, save, close }) {
  const rooms = [
    ...(p.chats || []),
    ...p.rules.filter((r) => r.action === 'chat'),
  ]
  const [draft, set] = useState(null)
  const [error, fail] = useState('')
  const change = (patch) => {
    fail('')
    set((old) => ({ ...old, ...patch }))
  }
  const edit = (r) => {
    set(r)
    fail('')
  }
  function apply(id, next) {
    const pair = next && (!next.chatScope || next.chatScope === 'pair')
    const update = (list, include) => {
      if (!include) return list.filter((r) => r.id !== id)
      return list.some((r) => r.id === id)
        ? list.map((r) => (r.id === id ? next : r))
        : [...list, next]
    }
    try {
      const project = {
        ...p,
        rules: update(p.rules, pair),
        chats: update(p.chats || [], next && !pair),
      }
      if (!project.chats.length) delete project.chats
      save(project)
      edit(null)
    } catch (e) {
      fail(e.message)
    }
  }
  const scope = draft?.chatScope || 'pair'
  function selectPlace(label, field) {
    return (
      <label>
        {label}
        <select
          value={draft[field]}
          onChange={(e) => change({ [field]: e.target.value })}
        >
          {p.zones.map((z) => (
            <option key={z.id} value={z.id}>
              {z.name}
            </option>
          ))}
        </select>
      </label>
    )
  }
  return (
    <Modal title={draft ? 'Room settings' : 'Chat rooms'} close={close}>
      {!draft ? (
        <div className="stack">
          <p>
            Open a conversation for the whole map, one geofence or two connected
            geofences.
          </p>
          <button
            className="primary"
            onClick={() =>
              edit({ ...rule('', ''), action: 'chat', chatScope: 'map' })
            }
          >
            <Plus />
            New chat room
          </button>
          {rooms.map((r) => (
            <div key={r.id} className="row room-entry">
              <div className="grow">
                <strong>
                  {r.chatTitle?.trim() || description(r, p.zones)}
                </strong>
                <small>
                  {r.chatTitle?.trim()
                    ? description(r, p.zones)
                    : r.chatScope === 'map'
                      ? 'All locations'
                      : r.chatScope === 'zone'
                        ? 'One geofence'
                        : r.chatDirection === 'forward'
                          ? 'One-way'
                          : 'Two-way'}
                </small>
              </div>
              <button title="Edit room" onClick={() => edit(r)}>
                <Pencil />
              </button>
              <button
                className="danger"
                title="Delete room"
                onClick={() => {
                  if (confirm('Remove this chat room from the draft?'))
                    apply(r.id, null)
                }}
              >
                <Trash2 />
              </button>
            </div>
          ))}
          <small>
            Each walk has separate conversations. Eligible players can read up
            to 30 recent messages. Messages disappear when the walk ends.
          </small>
        </div>
      ) : (
        <form
          className="stack chat-editor"
          onSubmit={(e) => {
            e.preventDefault()
            if (scope === 'pair' && draft.from === draft.to)
              return fail('Choose two different geofences.')
            const next = {
              ...draft,
              chatTitle: draft.chatTitle?.trim(),
              chatGuide: draft.chatGuide?.trim(),
            }
            if (scope !== 'pair') {
              next.to = ''
              next.chatDirection = 'both'
              if (scope === 'map') next.from = ''
              delete next.requires
              delete next.equals
            }
            apply(next.id, next)
          }}
        >
          <label>
            Room scope
            <select
              value={scope}
              onChange={(e) => {
                const from = draft.from || p.zones[0]?.id || ''
                change({
                  chatScope: e.target.value,
                  from,
                  to: draft.to || p.zones.find((z) => z.id !== from)?.id || '',
                })
              }}
            >
              <option value="map">Whole map</option>
              <option disabled={!p.zones.length} value="zone">
                One geofence
              </option>
              <option disabled={p.zones.length < 2} value="pair">
                Two connected geofences
              </option>
            </select>
          </label>
          {scope !== 'map' &&
            selectPlace(scope === 'pair' ? 'From' : 'Geofence', 'from')}
          {scope === 'pair' && selectPlace('To', 'to')}
          <ChatFields {...{ p, change }} item={draft} />
          {scope === 'pair' && draft.requires && (
            <small>
              Starting zone also requires {draft.requires} = {draft.equals}.
              Edit the connection to change it.
            </small>
          )}
          <div className="row">
            <button type="button" onClick={() => edit(null)}>
              Cancel
            </button>
            <button className="primary grow">Save room</button>
          </div>
        </form>
      )}
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
    </Modal>
  )
}

function Conversation({
  room,
  zones,
  hasPicker,
  ticket,
  refresh,
  sendLocal,
  mark,
  revision,
}) {
  const [messages, load] = useState(null)
  const [text, setText] = useState('')
  const [busy, wait] = useState(false)
  const [error, fail] = useState('')
  const log = useRef(null),
    serial = useRef(0),
    nonce = useRef(null)
  const list = ticket ? messages : room.messages
  const request = (body = null, request_id = null) =>
    result(db.rpc('walk_chat', { ticket, room_id: room.id, body, request_id }))
  function display(data) {
    load(data)
    mark(room.id, data.at(-1)?.id || null)
  }
  useEffect(() => {
    if (!ticket) {
      mark(room.id, room.last)
      return
    }
    const call = ++serial.current
    request()
      .then((rows) => {
        if (call === serial.current) {
          display(rows)
          fail('')
        }
      })
      .catch(() => {
        if (call === serial.current) {
          load([])
          fail('Chat unavailable. Check your connection and room access.')
        }
      })
    return () => {
      serial.current++
    }
  }, [room.id, room.last, revision])
  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight
  }, [list?.at(-1)?.id])
  async function send(e) {
    e.preventDefault()
    const message = text.trim()
    if (!message || busy || !room.canSend) return
    wait(true)
    fail('')
    try {
      if (ticket) {
        nonce.current ??= uid()
        const rows = await request(message, nonce.current)
        ++serial.current
        display(rows)
        refresh()
      } else sendLocal(room, message)
      nonce.current = null
      setText('')
    } catch (err) {
      fail(err.message || 'Unable to send. Please try again.')
      refresh?.()
    } finally {
      wait(false)
    }
  }
  return (
    <>
      <div className="chat-info">
        {!hasPicker && <b>{room.title || route(room, zones)}</b>}
        {room.title && <small>{route(room, zones)}</small>}
        {room.guide && <p>{room.guide}</p>}
      </div>
      <div className="chat-log" role="log" aria-label="Conversation" ref={log}>
        {!list ? (
          <p>Opening chat…</p>
        ) : !list.length ? (
          <p>No messages yet.</p>
        ) : (
          list.map((m) => (
            <div key={m.id} className={'chat-bubble' + (m.mine ? ' mine' : '')}>
              <small>
                {m.mine ? 'You' : m.name}
                {m.origin
                  ? ' · ' + zones.find((z) => z.id === m.origin)?.name
                  : ''}{' '}
                ·{' '}
                {new Date(m.sent).toLocaleTimeString(undefined, {
                  hour: 'numeric',
                  minute: '2-digit',
                })}
              </small>
              <p>{m.message}</p>
            </div>
          ))
        )}
      </div>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {room.canSend ? (
        <form className="row chat-type" onSubmit={send}>
          <textarea
            aria-label="Chat message"
            placeholder="Write a message…"
            value={text}
            maxLength={500}
            rows={2}
            readOnly={busy}
            onChange={(e) => {
              nonce.current = null
              setText(e.target.value)
            }}
            onKeyDown={(e) => {
              if (
                e.key === 'Enter' &&
                !e.shiftKey &&
                !e.nativeEvent.isComposing
              ) {
                e.preventDefault()
                e.currentTarget.form.requestSubmit()
              }
            }}
          />
          <button className="primary" disabled={busy || !text.trim()}>
            <Send />
            Send
          </button>
        </form>
      ) : (
        <small className="chat-read">
          <LockKeyhole />
          Read only
          {room.scope === 'pair' && !room.both && room.origin === room.to
            ? ' · Messages come from ' +
              zones.find((z) => z.id === room.from)?.name
            : ''}
        </small>
      )}
      <small>
        {ticket
          ? 'Eligible players can read up to 30 recent messages until this walk ends.'
          : 'Simulation only. Switch players to test a reply.'}
      </small>
    </>
  )
}

export function Chat({ rooms, zones, ...props }) {
  const [selected, choose] = useState('')
  const [seen, remember] = useState({})
  const mark = (id, last) =>
    remember((old) => (old[id] === last ? old : { ...old, [id]: last }))
  const unread = (room) => room.last && room.last !== seen[room.id]
  const room = rooms.find((r) => r.id === selected)
  useEffect(() => {
    if (!room && selected) choose('')
  }, [selected, room])
  if (!rooms.length) return null
  const fresh = rooms.find(unread)
  return (
    <>
      <button
        className="secondary open-chat"
        type="button"
        onClick={() => choose((fresh || rooms[0]).id)}
      >
        <MessagesSquare />
        Chat {fresh && <span className="dot" aria-label="New messages" />}
      </button>
      {room && (
        <Modal title="Chat" close={() => choose('')}>
          {rooms.length > 1 && (
            <label>
              Room
              <select value={room.id} onChange={(e) => choose(e.target.value)}>
                {rooms.map((r) => (
                  <option value={r.id} key={r.id}>
                    {unread(r) ? '● ' : ''}
                    {r.title || route(r, zones)}
                  </option>
                ))}
              </select>
            </label>
          )}
          <Conversation
            hasPicker={rooms.length > 1}
            key={room.id}
            {...props}
            {...{ room, zones, mark }}
          />
        </Modal>
      )}
    </>
  )
}
