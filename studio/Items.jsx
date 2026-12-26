import React, { useRef, useState } from 'react'
import {
  Paperclip,
  Link2,
  Download,
  ExternalLink,
  Trash2,
  Pencil,
  StickyNote,
  X,
  FolderOpen,
  Check,
} from 'lucide-react'
import { db, endpoint, publicKey, result } from './cloud'
import { uid, attachmentType, checkItem, safeLink, fileTypes } from './model'
import { Modal } from './Pages'
import './items.css'

const store = db.storage.from('zone-items')
const fileSize = (size) =>
  size < 1000 ? size + ' B' : Math.floor(size / 100) / 10 + ' KB'
const fileInfo = 'PNG, JPG, WebP, PDF, TXT or MP3 under 500 KB.'
const emptyItem = () => ({
  id: uid(),
  note: '',
  link: '',
  file: null,
  audience: [],
  visits: [],
  points: 0,
})

function Attachment({ item, ticket, user }) {
  const [busy, wait] = useState(false)
  const [error, report] = useState('')
  async function download() {
    wait(true)
    report('')
    try {
      let blob
      if (ticket) {
        const response = await fetch(endpoint + '/functions/v1/zone-file', {
          method: 'POST',
          headers: { apikey: publicKey, 'Content-Type': 'application/json' },
          body: JSON.stringify({ ticket, item_id: item.id }),
          signal: AbortSignal.timeout(15000),
        })
        if (!response.ok) throw Error()
        blob = await response.blob()
      } else {
        blob = await result(store.download(user.id + '/' + item.file.id))
      }
      if (blob.size !== item.file.size || blob.size >= 500000) throw Error()
      const a = document.createElement('a')
      a.href = URL.createObjectURL(
        new Blob([blob], { type: 'application/octet-stream' }),
      )
      a.download = item.file.name
      a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 5000)
    } catch {
      report(
        ticket
          ? 'File unavailable. Check your location and try again.'
          : 'File unavailable. Sign in as the author or reattach it.',
      )
    } finally {
      wait(false)
    }
  }
  if (!attachmentType(item.file.name))
    return <small>Unsupported attachment</small>
  return (
    <>
      <button
        type="button"
        className="attachment"
        disabled={busy}
        onClick={download}
      >
        <Download />
        {busy
          ? 'Downloading…'
          : item.file.name + ' · ' + fileSize(item.file.size)}
      </button>
      {error && (
        <small role="alert" className="error">
          {error}
        </small>
      )}
    </>
  )
}

function ItemCard({ item, zone, ticket, user, children }) {
  return (
    <section className="zone-item">
      <div className="item-info">
        {zone && <strong>{zone}</strong>}
        {ticket && typeof item.author === 'string' && item.author && (
          <span>From {item.author}</span>
        )}
        {item.points > 0 && (
          <b>
            +{item.points} {item.points === 1 ? 'point' : 'points'}
          </b>
        )}
      </div>
      {item.note && <p>{item.note}</p>}
      {safeLink(item.link) && (
        <a
          href={item.link}
          target="_blank"
          rel="noreferrer noopener nofollow ugc"
        >
          <ExternalLink />
          {new URL(item.link).host}
        </a>
      )}
      {item.file && <Attachment {...{ item, ticket, user }} />}
      {children}
    </section>
  )
}

function Options({ title, choices, selected, change, empty }) {
  return (
    <fieldset className="item-options">
      <legend>{title}</legend>
      {choices.length ? (
        choices.map((x) => (
          <label className="inline" key={x.id}>
            <input
              type="checkbox"
              checked={selected.includes(x.id)}
              onChange={(e) =>
                change(
                  e.target.checked
                    ? [...selected, x.id]
                    : selected.filter((id) => id !== x.id),
                )
              }
            />
            {x.name}
          </label>
        ))
      ) : (
        <small>{empty}</small>
      )}
    </fieldset>
  )
}

function Attach({ user, item, chosen, choose, report }) {
  const input = useRef()
  const [files, list] = useState(null)
  const [busy, wait] = useState(false)
  async function library() {
    if (files) return list(null)
    wait(true)
    try {
      list(await result(db.rpc('item_files')))
    } catch {
      report('Could not open your files. Try again.')
    } finally {
      wait(false)
    }
  }
  async function remove(f) {
    if (
      !confirm(
        'Permanently delete ' +
          f.name +
          ' from storage? All drafts, saved copies and walk tests using it will lose this file.',
      )
    )
      return
    wait(true)
    try {
      await result(store.remove([user.id + '/' + f.id]))
      if (f.id === item.file?.id) choose(null, null)
      list(files.filter((r) => r.id !== f.id))
    } catch {
      report('File deletion failed. Try again.')
    } finally {
      wait(false)
    }
  }
  return (
    <div className="attach-box">
      {user ? (
        <>
          <input
            hidden
            type="file"
            aria-label="Upload attachment"
            ref={input}
            accept={Object.values(fileTypes).join(',')}
            onChange={(e) => {
              const f = e.target.files[0]
              e.target.value = ''
              if (!f) return
              if (!attachmentType(f.name) || !f.size || f.size >= 500000)
                return report('Choose a non-empty file. ' + fileInfo)
              choose({ id: uid(), name: f.name, size: f.size }, f)
              list(null)
            }}
          />
          {item.file && (
            <div className="row">
              <span>
                {item.file.name} · {fileSize(item.file.size)}
                {chosen ? ' · pending' : ''}
              </span>
              <button
                type="button"
                title="Detach file"
                onClick={() => choose(null, null)}
              >
                <X />
              </button>
            </div>
          )}
          <div className="row">
            <button
              type="button"
              className="secondary"
              onClick={() => input.current.click()}
            >
              <Paperclip />
              {item.file ? 'Replace' : 'Choose file'}
            </button>
            <button type="button" disabled={busy} onClick={library}>
              <FolderOpen />
              {files ? 'Hide files' : 'My files'}
            </button>
          </div>
          {!files && <small>{fileInfo}</small>}
          {files && (
            <div className="item-library">
              <small>
                {files.length} of 100 files. Removing an item keeps its file
                here.
              </small>
              {files.map((f) => (
                <div className="row" key={f.id}>
                  <button
                    type="button"
                    className="attachment"
                    disabled={!attachmentType(f.name) || busy}
                    onClick={() => {
                      choose(f, null)
                      list(null)
                    }}
                  >
                    {f.name} · {fileSize(f.size)}
                  </button>
                  <button
                    type="button"
                    title="Permanently delete file"
                    className="danger"
                    disabled={busy}
                    onClick={() => remove(f)}
                  >
                    <Trash2 />
                  </button>
                </div>
              ))}
            </div>
          )}
        </>
      ) : (
        <small>
          Sign in to attach files. You can save notes and links in this browser.
        </small>
      )}
    </div>
  )
}

function Composer({
  p,
  zone,
  user,
  initial,
  submit,
  cancel,
  player = false,
  busy,
  wait,
}) {
  const [item, set] = useState(() => initial || emptyItem())
  const [restricted, limit] = useState(!!item.audience.length)
  const [showLink, link] = useState(!!item.link)
  const [showFile, attach] = useState(!!item.file)
  const [chosen, pick] = useState(null)
  const [error, report] = useState('')
  const change = (patch) => {
    set((old) => ({ ...old, ...patch }))
    report('')
  }
  async function save(e) {
    e.preventDefault()
    if (busy) return
    wait(true)
    report('')
    let uploaded
    try {
      if (restricted && !item.audience.length)
        throw Error('Choose at least one participant or select Everyone.')
      const next = { ...item, note: item.note.trim(), link: item.link.trim() }
      if (player && !next.note && !next.link)
        throw Error('Write a note or add a link.')
      checkItem(next, p, zone.id)
      if (chosen) {
        const path = user.id + '/' + next.file.id
        const { error } = await store.upload(path, chosen, {
          contentType: attachmentType(chosen.name),
          metadata: { filename: chosen.name },
          upsert: false,
        })
        if (error)
          throw Error(
            'Upload failed. Check your connection and space under My files.',
          )
        uploaded = path
      }
      await submit(next)
    } catch (err) {
      if (uploaded) await store.remove([uploaded])
      report(err.message)
    } finally {
      wait(false)
    }
  }
  return (
    <form className="item-form" onSubmit={save}>
      <fieldset disabled={busy} className="stack">
        <label>
          Quick note
          <textarea
            rows={3}
            maxLength={500}
            placeholder="Leave a clue, a welcome or a reminder…"
            value={item.note}
            onChange={(e) => change({ note: e.target.value })}
          />
        </label>
        <div className="item-tools">
          <button
            type="button"
            aria-expanded={showLink}
            onClick={() => link(!showLink)}
          >
            <Link2 />
            {item.link ? 'Link added' : 'Add link'}
          </button>
          {!player && (
            <button
              type="button"
              aria-expanded={showFile}
              onClick={() => attach(!showFile)}
            >
              <Paperclip />
              {item.file ? 'Attached' : 'Attach file'}
            </button>
          )}
        </div>
        {showLink && (
          <label>
            HTTPS link
            <input
              type="url"
              placeholder="https://example.com"
              maxLength={500}
              value={item.link}
              onChange={(e) => change({ link: e.target.value })}
            />
          </label>
        )}
        {!player && showFile && (
          <Attach
            {...{ user, item, chosen, report }}
            choose={(file, f) => {
              pick(f)
              change({ file })
            }}
          />
        )}
        <details
          className="item-settings"
          open={
            !!initial &&
            (!!initial.audience.length ||
              !!initial.visits.length ||
              !!initial.points)
          }
        >
          <summary>
            {player
              ? 'Visibility & required visits'
              : 'Visibility, visits & points'}
          </summary>
          <div className="stack">
            <label>
              Visible to
              <select
                value={restricted ? 'some' : 'all'}
                onChange={(e) => {
                  limit(e.target.value === 'some')
                  if (e.target.value === 'all') change({ audience: [] })
                }}
              >
                <option value="all">Everyone in this zone</option>
                <option value="some">Selected participants</option>
              </select>
            </label>
            {restricted && (
              <Options
                title="Choose participants"
                choices={p.people}
                selected={item.audience}
                change={(audience) => change({ audience })}
                empty="Add a participant to the project first."
              />
            )}
            <Options
              title="Must visit first · optional"
              choices={p.zones.filter((z) => z.id !== zone.id)}
              selected={item.visits}
              change={(visits) => change({ visits })}
              empty="Add another geofence to require a visit."
            />
            {!player && (
              <label>
                Points per participant · awarded once
                <input
                  type="number"
                  min="0"
                  max="9999"
                  step="1"
                  placeholder="0"
                  value={item.points || ''}
                  onChange={(e) => change({ points: Number(e.target.value) })}
                />
              </label>
            )}
          </div>
        </details>
        <small>
          {restricted ? item.audience.length + ' selected' : 'Everyone here'}
          {item.visits.length
            ? ' · Requires ' +
              item.visits.length +
              ' prior visit' +
              (item.visits.length === 1 ? '' : 's')
            : ''}
          {item.points
            ? ' · +' + item.points + (item.points === 1 ? ' point' : ' points')
            : ''}
          {player ? ' · Until this walk ends' : ''}
          {player && restricted && (
            <>
              <br />
              Anyone with a selected role’s link can play as that person.
            </>
          )}
        </small>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <div className="row">
          {cancel && (
            <button type="button" onClick={cancel}>
              Cancel
            </button>
          )}
          <button type="submit" className="primary grow">
            {busy
              ? 'Saving…'
              : player
                ? 'Post note'
                : initial
                  ? 'Save item'
                  : 'Add item'}
          </button>
        </div>
      </fieldset>
    </form>
  )
}

export function ZoneItems({ p, zone, user, save, close }) {
  const [editing, edit] = useState(null)
  const [busy, wait] = useState(false)
  const [version, refresh] = useState(0)
  const items = zone.items || []
  const update = (next) => {
    save(next)
    edit(null)
    refresh((v) => v + 1)
  }
  return (
    <Modal
      title={'Items · ' + zone.name}
      close={() => {
        if (!busy) close()
      }}
    >
      <Composer
        key={editing?.id || version}
        {...{ p, zone, user, busy, wait }}
        initial={editing}
        cancel={editing ? () => edit(null) : null}
        submit={(next) =>
          update(
            editing
              ? items.map((i) => (i.id === next.id ? next : i))
              : [next, ...items],
          )
        }
      />
      {!editing && items.length > 0 && (
        <>
          <h3>{items.length === 1 ? '1 item' : items.length + ' items'}</h3>
          {items.map((i) => (
            <ItemCard key={i.id} item={i} user={user}>
              <div className="row">
                <small>
                  {!i.audience.length
                    ? 'Everyone'
                    : p.people
                        .filter((x) => i.audience.includes(x.id))
                        .map((x) => x.name)
                        .join(', ')}
                  {i.visits.length
                    ? ' · After ' +
                      p.zones
                        .filter((z) => i.visits.includes(z.id))
                        .map((z) => z.name)
                        .join(', ')
                    : ''}
                </small>
                <div className="row">
                  <button
                    disabled={busy}
                    type="button"
                    title="Edit item"
                    onClick={(e) => {
                      e.currentTarget.closest('dialog').scrollTop = 0
                      edit(i)
                    }}
                  >
                    <Pencil />
                  </button>
                  <button
                    disabled={busy}
                    type="button"
                    className="danger"
                    title="Remove item"
                    onClick={() => {
                      if (
                        confirm(
                          i.file
                            ? 'Remove this item? The file stays in My files.'
                            : 'Remove this item from the geofence?',
                        )
                      )
                        update(items.filter((x) => x.id !== i.id))
                    }}
                  >
                    <Trash2 />
                  </button>
                </div>
              </div>
            </ItemCard>
          ))}
        </>
      )}
      <small>
        Items appear inside active zones. Project JSON includes all notes, links
        and file references. Keep it private.
      </small>
    </Modal>
  )
}

export function Discoveries({ items, score, zones, user, ticket }) {
  if (!items.length && !score) return null
  return (
    <div className="discoveries">
      <div className="row">
        {items.length > 0 && <h3>Items here</h3>}
        {score > 0 && (
          <strong>
            {score} {score === 1 ? 'point' : 'points'} earned
          </strong>
        )}
      </div>
      {items.map((i) => (
        <ItemCard
          key={i.id}
          item={i}
          zone={zones.find((z) => z.id === i.zone)?.name}
          {...{ ticket, user }}
        />
      ))}
    </div>
  )
}

export function LeaveNote({ walk, here, ticket, refresh }) {
  const [place, choose] = useState('')
  const [busy, wait] = useState(false)
  const [posted, postedNote] = useState(false)
  const zone = here.find((z) => z.id === place)
  async function submit(item) {
    await result(
      db.rpc('leave_note', {
        ticket,
        place: zone.id,
        message: item.note,
        url: item.link,
        recipients: item.audience,
        required_visits: item.visits,
      }),
    )
    choose('')
    postedNote(true)
    refresh()
  }
  return (
    <div className="leave-note">
      <button
        className="secondary"
        onClick={() => {
          postedNote(false)
          choose(here[0].id)
        }}
      >
        <StickyNote />
        Leave a note
      </button>
      {posted && (
        <small role="status">
          <Check /> Note posted
        </small>
      )}
      {zone && (
        <Modal
          title="Leave a note"
          close={() => {
            if (!busy) choose('')
          }}
        >
          {here.length > 1 ? (
            <label>
              Geofence
              <select
                value={place}
                onChange={(e) => choose(e.target.value)}
                disabled={busy}
              >
                {here.map((z) => (
                  <option key={z.id} value={z.id}>
                    {z.name}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <strong>{zone.name}</strong>
          )}
          <Composer
            key={zone.id}
            player
            p={{ zones: walk.zones, people: walk.peers }}
            {...{ zone, busy, wait, submit }}
          />
        </Modal>
      )}
    </div>
  )
}
