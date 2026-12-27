import React from 'react'
import { Eye } from 'lucide-react'
import { configured, days, localStamp } from './visibility.js'
import './visibility.css'

function Schedule({ schedule: s, set }) {
  const change = (patch) =>
    set({
      from: '09:00',
      until: '17:00',
      days: [1, 2, 3, 4, 5],
      ...s,
      ...patch,
    })
  const zones = Intl.supportedValuesOf?.('timeZone') || []
  return (
    <div className="schedule stack">
      <label>
        Repeat
        <select
          value={s.repeat}
          onChange={(e) => change({ repeat: e.target.value })}
        >
          <option value="once">Once</option>
          <option value="daily">Every day</option>
          <option value="weekly">Selected weekdays</option>
        </select>
      </label>
      {s.repeat === 'weekly' && (
        <div className="weekdays" role="group" aria-label="Repeat on">
          {days.map((d, n) => (
            <button
              key={d}
              type="button"
              aria-pressed={s.days.includes(n)}
              onClick={() =>
                change({
                  days: s.days.includes(n)
                    ? s.days.filter((day) => day !== n)
                    : [...s.days, n],
                })
              }
            >
              {d}
            </button>
          ))}
        </div>
      )}
      {s.repeat !== 'once' && (
        <>
          <div className="time-pair">
            <label>
              Show at
              <input
                type="time"
                required
                value={s.from}
                onChange={(e) => change({ from: e.target.value })}
              />
            </label>
            <label>
              Hide at
              <input
                type="time"
                required
                value={s.until}
                onChange={(e) => change({ until: e.target.value })}
              />
            </label>
          </div>
          {s.from > s.until && <small>Closes the following day.</small>}
        </>
      )}
      <label>
        {s.repeat === 'once' ? 'Show from' : 'First possible start'}
        <input
          type="datetime-local"
          value={s.start}
          onChange={(e) => change({ start: e.target.value })}
        />
      </label>
      <label>
        {s.repeat === 'once' ? 'Hide from' : 'Stop repeating'}
        <input
          type="datetime-local"
          value={s.end}
          onChange={(e) => change({ end: e.target.value })}
        />
      </label>
      <small>Leave either date blank for no limit on that side.</small>
      <label>
        Time zone
        <select
          value={s.zone}
          onChange={(e) => change({ zone: e.target.value })}
        >
          {[...new Set([s.zone, 'UTC', ...zones])].map((z) => (
            <option key={z} value={z}>
              {z.replaceAll('_', ' ')}
            </option>
          ))}
        </select>
      </label>
      <label className="inline">
        <input
          type="checkbox"
          checked={s.alert}
          onChange={(e) => change({ alert: e.target.checked })}
        />
        Alert when it appears
      </label>
      {s.alert && (
        <small>
          Players can turn on sound. Alerts work while the Player is open and
          visible.
        </small>
      )}
    </div>
  )
}

export function VisibilityFields({ item, p, change, kind, player = false }) {
  const v = item.visibility || {},
    audience = item.audience || []
  const scope = audience.length ? 'selected' : v.scope || 'all'
  const update = (patch) => change({ visibility: { ...v, ...patch } })
  const c = v.condition
  const condition = (patch) => update({ condition: { ...c, ...patch } })
  const source = p.zones.find((z) => z.id === c?.zone)
  const choices = p.people.filter((a) => kind !== 'people' || a.id !== item.id)
  const keys =
    c?.source === 'zone'
      ? Object.keys(source?.vars || {})
      : [...new Set(p.people.flatMap((a) => Object.keys(a.vars || {})))]
  return (
    <>
      <label>
        Visible to
        <select
          value={scope}
          onChange={(e) =>
            change({
              audience: [],
              visibility: { ...v, scope: e.target.value },
            })
          }
        >
          <option value="all">
            {kind === 'items' ? 'Everyone in this zone' : 'Everyone'}
          </option>
          <option value="selected">Selected participants</option>
          {!player && (
            <option value="none">
              {kind === 'people' ? 'Only themselves' : 'Nobody'}
            </option>
          )}
        </select>
      </label>
      {scope === 'selected' && (
        <div className="visibility-choices">
          {choices.length ? (
            choices.map((a) => (
              <label className="inline" key={a.id}>
                <input
                  type="checkbox"
                  checked={audience.includes(a.id)}
                  onChange={(e) =>
                    change({
                      audience: e.target.checked
                        ? [...audience, a.id]
                        : audience.filter((id) => id !== a.id),
                      visibility: { ...v, scope: 'selected' },
                    })
                  }
                />
                {a.name}
              </label>
            ))
          ) : (
            <small>Add another participant first.</small>
          )}
        </div>
      )}
      {kind === 'people' && (
        <small>
          Controls who sees this name, activity, notes and chat messages.
          Players always see themselves.
        </small>
      )}
      {kind === 'rules' && (
        <>
          <label className="inline">
            <input
              type="checkbox"
              checked={!!v.line}
              onChange={(e) => update({ line: e.target.checked })}
            />
            Show line on phones
          </label>
          <small>
            Only eligible players can trigger this connection. Both ends must be
            visible to see the line.
          </small>
        </>
      )}
      {kind === 'zones' && (
        <small>Hidden zones do not register visits or show their items.</small>
      )}
      {(scope !== 'none' || c || v.schedule) && (
        <>
          {!player && (
            <label className="inline">
              <input
                type="checkbox"
                checked={!!c}
                onChange={(e) =>
                  update({
                    condition: e.target.checked
                      ? { source: 'player', key: '', op: 'is', value: '' }
                      : undefined,
                  })
                }
              />
              Require a condition
            </label>
          )}
          {!player && c && (
            <div className="stack condition">
              <label>
                Check
                <select
                  value={c.source}
                  onChange={(e) =>
                    condition({
                      source: e.target.value,
                      zone:
                        e.target.value === 'zone' ? p.zones[0]?.id : undefined,
                      key: '',
                    })
                  }
                >
                  <option value="player">Viewing player’s variable</option>
                  <option value="team">Viewing player’s team</option>
                  {p.zones.length > 0 && (
                    <option value="zone">Geofence variable</option>
                  )}
                </select>
              </label>
              {c.source === 'zone' && (
                <label>
                  Variable source
                  <select
                    value={c.zone}
                    onChange={(e) =>
                      condition({ zone: e.target.value, key: '' })
                    }
                  >
                    {p.zones.map((z) => (
                      <option key={z.id} value={z.id}>
                        {z.name}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {c.source !== 'team' && (
                <label>
                  Variable name
                  <input
                    value={c.key}
                    maxLength={64}
                    required
                    list={'vars-' + item.id}
                    placeholder="e.g. code"
                    onChange={(e) => condition({ key: e.target.value })}
                  />
                  <datalist id={'vars-' + item.id}>
                    {keys.map((k) => (
                      <option key={k} value={k} />
                    ))}
                  </datalist>
                </label>
              )}
              <label>
                Comparison
                <select
                  value={c.op}
                  onChange={(e) => condition({ op: e.target.value })}
                >
                  <option value="is">Equals</option>
                  <option value="not">Does not equal</option>
                  <option value="set">Has a value</option>
                  <option value="gte">At least</option>
                  <option value="lte">At most</option>
                </select>
              </label>
              {c.op !== 'set' && (
                <label>
                  Compare with
                  <input
                    value={c.value}
                    maxLength={500}
                    onChange={(e) => condition({ value: e.target.value })}
                  />
                </label>
              )}
              <small>Missing variables keep this hidden.</small>
            </div>
          )}
          <label className="inline">
            <input
              type="checkbox"
              checked={!!v.schedule}
              onChange={(e) =>
                update({
                  schedule: e.target.checked
                    ? {
                        zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
                        repeat: 'once',
                        start: localStamp(Date.now()),
                        end: '',
                        from: '09:00',
                        until: '17:00',
                        days: [1, 2, 3, 4, 5],
                        alert: true,
                      }
                    : undefined,
                })
              }
            />
            Set a schedule
          </label>
          {v.schedule && (
            <Schedule
              schedule={v.schedule}
              set={(schedule) => update({ schedule })}
            />
          )}
        </>
      )}
    </>
  )
}

export function Visibility(props) {
  return (
    <details className="visibility">
      <summary>
        <Eye />
        Visibility & schedule
        {configured(props.item) && <b title="Customized">•</b>}
      </summary>
      <div className="stack">
        <VisibilityFields {...props} />
      </div>
    </details>
  )
}
