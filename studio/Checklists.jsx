import React, { useState, useEffect, useRef } from 'react'
import { ListChecks, Plus, Trash2, X } from 'lucide-react'
import { Visibility } from './Visibility.jsx'
import { uid } from './model'
import { maxRows, validEntry } from './checklists'
import './checklists.css'

export function ChecklistEditor({ list, p, change }) {
  const patch = (values) => change({ ...list, ...values })
  const edit = (id, values) =>
    patch({
      rows: list.rows.map((row) =>
        row.id === id ? { ...row, ...values } : row,
      ),
    })
  return (
    <details className="visibility checklist-design">
      <summary>
        <ListChecks />
        Shared checklist {list && <b>· {list.rows.length}</b>}
      </summary>
      <div className="stack">
        {!list ? (
          <>
            <p>
              Show a shared table when someone enters this geofence. Start empty
              or add rows in advance.
            </p>
            <button
              type="button"
              className="secondary"
              onClick={() => change({ title: 'Deliveries', rows: [] })}
            >
              <Plus />
              Create checklist
            </button>
          </>
        ) : (
          <>
            <label>
              List title
              <input
                maxLength={64}
                value={list.title}
                onChange={(e) => patch({ title: e.target.value })}
              />
            </label>
            <p>
              Everyone with access inside this zone can add items and check or
              uncheck any row. Automatic check-in records a phone arriving. Use
              Manual to confirm a handoff.
            </p>
            {list.rows.map((row, i) => (
              <div className="checklist-editor-row" key={row.id}>
                <div className="checklist-fields">
                  <label>
                    Item {i + 1}
                    <input
                      maxLength={100}
                      value={row.label}
                      placeholder="Oat milk"
                      onChange={(e) => edit(row.id, { label: e.target.value })}
                    />
                  </label>
                  <label>
                    Qty
                    <input
                      type="number"
                      inputMode="numeric"
                      min="1"
                      max="9999"
                      value={row.quantity || ''}
                      onChange={(e) =>
                        edit(row.id, { quantity: Number(e.target.value) })
                      }
                    />
                  </label>
                  <button
                    type="button"
                    title={'Remove row ' + (i + 1)}
                    onClick={() =>
                      patch({ rows: list.rows.filter((r) => r.id !== row.id) })
                    }
                  >
                    <X />
                  </button>
                </div>
                <label>
                  Check-in for row {i + 1}
                  <select
                    value={row.onEntry}
                    onChange={(e) => edit(row.id, { onEntry: e.target.value })}
                  >
                    <option value="">Manual</option>
                    {p.people.map((person) => (
                      <option key={person.id} value={person.id}>
                        On entry · {person.name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            ))}
            {!p.people.length && (
              <small>Add a participant to enable automatic check-in.</small>
            )}
            {list.rows.length < maxRows && (
              <button
                className="secondary"
                type="button"
                onClick={() =>
                  patch({
                    rows: [
                      ...list.rows,
                      { id: uid(), label: '', quantity: 1, onEntry: '' },
                    ],
                  })
                }
              >
                <Plus />
                Add row
              </button>
            )}
            <Visibility item={list} kind="items" p={p} change={patch} />
            <button
              type="button"
              onClick={() => {
                if (confirm('Remove this checklist from the design?'))
                  change(undefined)
              }}
            >
              <Trash2 />
              Remove checklist
            </button>
            <small>Choose Save changes below to keep this checklist.</small>
          </>
        )}
      </div>
    </details>
  )
}

function Table({ list, zone, change, reveal }) {
  const panel = useRef(null)
  useEffect(() => {
    if (!reveal) return
    const el = panel.current
    const rect = el.getBoundingClientRect()
    if (
      rect.top < 0 ||
      rect.top + Math.min(rect.height, 250) > window.innerHeight
    )
      el.scrollIntoView({
        block: rect.height > window.innerHeight * 0.8 ? 'start' : 'center',
      })
  }, [reveal])
  const [adding, add] = useState(false),
    [busy, wait] = useState(false),
    [error, report] = useState('')
  const [label, name] = useState(''),
    [qty, quantity] = useState('1'),
    [done, mark] = useState(false)
  const [id, nextId] = useState(uid)
  const count = list.rows.filter((r) => r.checked).length
  async function submit(action) {
    if (busy) return
    report('')
    wait(true)
    try {
      await change(list.zone, action)
      if (action.kind === 'add') {
        name('')
        quantity('1')
        mark(false)
        nextId(uid())
        add(false)
      }
    } catch (err) {
      report(err.message || 'Could not save. Try again.')
    } finally {
      wait(false)
    }
  }
  return (
    <section
      ref={panel}
      aria-busy={busy}
      className="zone-table"
      aria-label={list.title}
    >
      <div className="checklist-heading">
        <ListChecks />
        <div>
          <small>{zone.name}</small>
          <strong>{list.title}</strong>
        </div>
        <span role="status">
          {busy ? 'Saving...' : count + '/' + list.rows.length}
        </span>
      </div>
      {list.rows.length ? (
        <table>
          <thead>
            <tr>
              <th scope="col">Item</th>
              <th scope="col">Qty</th>
            </tr>
          </thead>
          <tbody>
            {list.rows.map((r) => (
              <tr key={r.id} className={r.checked ? 'done' : ''}>
                <td>
                  <label>
                    <input
                      type="checkbox"
                      disabled={busy}
                      checked={r.checked}
                      aria-label={r.label}
                      onChange={(e) =>
                        submit({
                          kind: 'set',
                          id: r.id,
                          version: r.version,
                          checked: e.target.checked,
                        })
                      }
                    />
                    <span>
                      {r.label}
                      {r.automatic && (
                        <small>
                          On entry{r.participant ? ' · ' + r.participant : ''}
                        </small>
                      )}
                    </span>
                  </label>
                </td>
                <td>{r.quantity}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p>No items yet. Add the first one here.</p>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {adding ? (
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault()
            submit({
              kind: 'add',
              id,
              label: label.trim(),
              quantity: Number(qty),
              checked: done,
            })
          }}
        >
          <div className="checklist-fields">
            <label>
              Item
              <input
                required
                maxLength={100}
                value={label}
                placeholder="Paper cups"
                onChange={(e) => name(e.target.value)}
              />
            </label>
            <label>
              Qty
              <input
                type="number"
                inputMode="numeric"
                required
                min="1"
                max="9999"
                value={qty}
                onChange={(e) => quantity(e.target.value)}
              />
            </label>
          </div>
          <label className="inline">
            <input
              type="checkbox"
              checked={done}
              onChange={(e) => mark(e.target.checked)}
            />
            Already checked in
          </label>
          <div className="row">
            <button
              type="submit"
              className="primary grow"
              disabled={busy || !validEntry(label.trim(), Number(qty))}
            >
              Save item
            </button>
            <button type="button" disabled={busy} onClick={() => add(false)}>
              Cancel
            </button>
          </div>
        </form>
      ) : list.rows.length < maxRows ? (
        <button
          type="button"
          className="add-list-row"
          disabled={busy}
          onClick={() => add(true)}
        >
          <Plus />
          Add item
        </button>
      ) : (
        <small>Checklist full · 50 rows</small>
      )}
    </section>
  )
}
export function Checklists({ lists = [], zones, change, live = false }) {
  return lists.map((list, index) => {
    const zone = zones.find((z) => z.active && z.id === list.zone)
    return zone ? (
      <Table
        reveal={index === 0 && live}
        key={zone.id}
        {...{ zone, list, change }}
      />
    ) : null
  })
}
