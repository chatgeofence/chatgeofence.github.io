import React, { useState, useEffect } from 'react'
import {
  CloudUpload,
  CalendarClock,
  Ticket,
  Play,
  Trash2,
  RefreshCw,
  ArrowRight,
  Radio,
  FolderClosed,
} from 'lucide-react'
import { db, result } from './cloud'
import { validate } from './model'
import { Interest } from './Landing'
import './dashboard.css'

export const stamp = (t) =>
  new Date(t).toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  })
const duration = 30 * 24 * 3600 * 1000
const tabs = [
  ['Saved copies', FolderClosed],
  ['Published', Radio],
  ['Passes', Ticket],
]

export function Dashboard({
  user,
  p,
  list,
  busy,
  run,
  refresh,
  tell,
  openProject,
  close,
  setMode,
  changePassword,
  Invite,
}) {
  const [tab, select] = useState(0)
  const [data, load] = useState(null)
  const [target, choose] = useState(null)
  const [ask, request] = useState(false)
  const [when, schedule] = useState('')
  const [timed, setTimed] = useState(false)
  const [ticket, pick] = useState('')
  const reload = async () => load(await result(db.rpc('creator_dashboard')))
  useEffect(() => {
    run(reload)
  }, [user.id])
  function go(index) {
    choose(null)
    schedule('')
    setTimed(false)
    pick('')
    select(index)
  }
  // Status changes are enforced by the database even if this tab is asleep.
  useEffect(() => {
    if (!data || tab !== 1 || target) return
    const next = data.publications
      .flatMap((pub) =>
        pub.status === 'Scheduled'
          ? [pub.starts, pub.expires]
          : pub.status === 'Live'
            ? [pub.expires]
            : [],
      )
      .map(Date.parse)
    if (!next.length) return
    const timer = setTimeout(
      () => run(reload),
      Math.min(
        2147483647,
        Math.max(15000, Math.min(...next) - Date.now() + 500),
      ),
    )
    return () => clearTimeout(timer)
  }, [tab, data, target])
  const pass = data?.passes[0]
  const start = target?.run
    ? Date.parse(target.expires)
    : timed
      ? Date.parse(when)
      : Date.now()
  const available = data?.passes.length
  const action = target?.run ? 'Extend' : 'Publish'
  function publish(e) {
    e.preventDefault()
    run(async () => {
      if (
        timed &&
        (!Number.isFinite(start) ||
          start < Date.now() ||
          start > Date.now() + duration * 3)
      )
        throw Error('Select a future start within 90 days.')
      const id = await result(
        db.rpc('redeem_pass', {
          pass_id: pass.id,
          ...(target.run
            ? { extend_id: target.id }
            : {
                copy_id: target.id,
                start_time: timed ? new Date(start).toISOString() : null,
              }),
        }),
      )
      go(1)
      load(null)
      const fresh = await result(db.rpc('creator_dashboard'))
      load(fresh)
      pick(
        fresh.publications.find((pub) => pub.id === id)?.roles[0]?.invite || '',
      )
      tell(
        target.run
          ? 'Extended by 30 days. Your invitations still work.'
          : timed
            ? 'Scheduled. You can share the invitations now.'
            : 'Published for 30 days.',
      )
    })
  }
  const requestButton = (
    <button className="secondary" onClick={() => request(true)} type="button">
      Join early access <ArrowRight />
    </button>
  )
  return (
    <div className="dashboard stack">
      <nav aria-label="Creator dashboard">
        {tabs.map(([name, Icon], i) => (
          <button
            key={name}
            disabled={busy}
            aria-pressed={i === tab}
            onClick={() => go(i)}
          >
            <Icon />
            {name}
            {i === 2 && data && <b>{available}</b>}
          </button>
        ))}
      </nav>
      {target ? (
        <form className="stack" onSubmit={publish}>
          <div className="row">
            <h3>
              {action} · {target.title || target.name}
            </h3>
            <button type="button" disabled={busy} onClick={() => go(tab)}>
              Cancel
            </button>
          </div>
          <p>
            {target.run
              ? 'Keep the same invitations and progress for another 30 days.'
              : 'Players get a fixed version of this saved copy. Later Studio edits won’t affect it. Include at least one zone and 1–24 participants.'}
          </p>
          {pass ? (
            <div className="run">
              {!target.run && (
                <>
                  <label>
                    Start
                    <select
                      value={timed ? 'later' : 'now'}
                      onChange={(e) => setTimed(e.target.value === 'later')}
                    >
                      <option value="now">Immediately</option>
                      <option value="later">Schedule a start</option>
                    </select>
                  </label>
                  {timed && (
                    <label>
                      Local start time ·{' '}
                      {Intl.DateTimeFormat().resolvedOptions().timeZone}
                      <input
                        type="datetime-local"
                        required
                        value={when}
                        onChange={(e) => schedule(e.target.value)}
                      />
                    </label>
                  )}
                </>
              )}
              <strong>
                <CalendarClock />{' '}
                {Number.isFinite(start)
                  ? 'Ends ' + stamp(start + duration)
                  : 'Choose a start within 90 days'}
              </strong>
              <small>
                Uses one of your {available} passes. There’s no payment or
                automatic renewal. Ending early won’t restore the pass.
              </small>
              <button
                className="primary"
                disabled={busy || !Number.isFinite(start)}
              >
                {action} for 30 days <ArrowRight />
              </button>
            </div>
          ) : data ? (
            <div className="run">
              <strong>Publishing is in early access</strong>
              <p>
                You’ll need a publishing pass. You can still run free 24-hour
                phone tests from Studio.
              </p>
              {requestButton}
            </div>
          ) : (
            <p>Checking passes…</p>
          )}
        </form>
      ) : tab === 0 ? (
        <>
          <div className="savecopy">
            <div className="grow">
              <small>Current draft</small>
              <strong>{p.name}</strong>
            </div>
            <button
              className="primary"
              disabled={busy}
              onClick={() =>
                run(async () => {
                  await result(
                    db.from('projects').insert({ definition: validate(p) }),
                  )
                  await refresh()
                  tell('Private copy saved.')
                })
              }
            >
              <CloudUpload /> Save a copy
            </button>
          </div>
          <p>
            Save up to 100 private copies. Later edits stay in this browser
            until you save again.
          </p>
          <div className="row">
            <h3>Recent copies</h3>
            <button onClick={() => setMode('walks')}>
              <Play /> Test on phones
            </button>
          </div>
          {list?.length === 0 && <small>No copies yet.</small>}
          {list?.map((c) => (
            <div className="row copy" key={c.id}>
              <div className="grow">
                <strong>{c.title}</strong>
                <small>{stamp(c.created_at)}</small>
              </div>
              <button
                disabled={busy}
                onClick={() =>
                  run(async () => {
                    const { definition } = await result(
                      db
                        .from('projects')
                        .select('definition')
                        .eq('id', c.id)
                        .single(),
                    )
                    if (openProject(validate(definition))) close()
                  })
                }
              >
                Open
              </button>
              <button
                disabled={busy || !data}
                className="secondary"
                onClick={() => choose(c)}
              >
                Publish
              </button>
              <button
                disabled={busy}
                title="Delete copy"
                onClick={() => {
                  if (
                    confirm(
                      'Permanently delete this saved copy? Active publications will continue.',
                    )
                  )
                    run(async () => {
                      await result(db.from('projects').delete().eq('id', c.id))
                      await refresh()
                    })
                }}
              >
                <Trash2 />
              </button>
            </div>
          ))}
        </>
      ) : tab === 1 ? (
        <>
          <div className="row">
            <h3>Published projects</h3>
            <button disabled={busy} onClick={() => run(reload)}>
              <RefreshCw /> Refresh
            </button>
          </div>
          {data?.publications.length === 0 && (
            <div className="run">
              <strong>No published projects yet</strong>
              <p>Select Publish next to a saved copy to get started.</p>
              <button onClick={() => go(0)}>View saved copies</button>
            </div>
          )}
          {data?.publications.map((pub) => (
            <section className="run" key={pub.id}>
              <div className="row">
                <strong>{pub.name}</strong>
                <span className={'pub-status ' + pub.status}>{pub.status}</span>
              </div>
              <small>
                {stamp(pub.starts)} – {stamp(pub.expires)} · local time
              </small>
              {['Scheduled', 'Live'].includes(pub.status) && (
                <>
                  <p>
                    Give each player a different private link. Anyone with it
                    can act as that player.
                    {pub.status === 'Scheduled'
                      ? ' Links unlock at the scheduled start.'
                      : ''}
                  </p>
                  <div className="roles">
                    {pub.roles.map((role) => (
                      <button
                        key={role.invite}
                        className={
                          role.invite === ticket ? 'active' : 'secondary'
                        }
                        onClick={() => pick(role.invite)}
                      >
                        {role.name}
                      </button>
                    ))}
                  </div>
                  {pub.roles.some((role) => role.invite === ticket) && (
                    <Invite ticket={ticket} />
                  )}
                  <div className="row">
                    <button
                      className="secondary"
                      disabled={busy}
                      onClick={() => choose(pub)}
                    >
                      Extend
                    </button>
                    <button
                      className="danger"
                      disabled={busy}
                      onClick={() => {
                        if (
                          confirm(
                            'End this publication and revoke every invitation now? Progress will be deleted and the pass won’t be restored.',
                          )
                        )
                          run(async () => {
                            await result(
                              db.rpc('walk_end', { run_id: pub.run }),
                            )
                            pick('')
                            await reload()
                          })
                      }}
                    >
                      End publication
                    </button>
                  </div>
                </>
              )}
            </section>
          ))}
        </>
      ) : (
        <>
          <div className="run">
            <strong>
              {available ?? '…'} publishing{' '}
              {available === 1 ? 'pass' : 'passes'} available
            </strong>
            <p>
              One pass publishes one saved copy for 30 days or extends a current
              publication by 30 days. During the preview, passes are by
              invitation. No automatic charges.
            </p>
            {pass ? (
              <button onClick={() => go(0)} className="primary">
                Choose a saved copy
              </button>
            ) : (
              requestButton
            )}
          </div>
          <div className="row">
            <h3>Pass history</h3>
            <button onClick={() => run(reload)} disabled={busy}>
              <RefreshCw /> Refresh
            </button>
          </div>
          {data?.history.length === 0 && <small>No passes issued yet.</small>}
          {data?.history.map((item, i) => (
            <div className="row copy" key={i}>
              <div className="grow">
                <strong>
                  {item.title ||
                    (item.source === 'pilot'
                      ? 'Early access'
                      : 'Publishing pass')}
                </strong>
                <small>Issued {stamp(item.issued)}</small>
              </div>
              <small>
                {item.used ? 'Used ' + stamp(item.used) : 'Available'}
              </small>
            </div>
          ))}
        </>
      )}
      {!data && !busy && (
        <button onClick={() => run(reload)}>Retry loading passes</button>
      )}
      {!target && (
        <div className="row account-links">
          <button onClick={changePassword}>Change password</button>
          <a href="mailto:chatgeofence@gmail.com?subject=Account%20removal">
            Request account removal
          </a>
        </div>
      )}
      {ask && <Interest user={user} close={() => request(false)} />}
    </div>
  )
}
