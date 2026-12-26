import React, { useState, useEffect } from 'react'
import {
  CloudUpload,
  ArrowRight,
  LockKeyhole,
  Smartphone,
  Trash2,
  LogOut,
  Play,
} from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'
import { db, result, accountName, usernameAddress } from './cloud'
import { Modal, CopyButton } from './Pages'
import { validate } from './model'

const stamp = (t) =>
  new Date(t).toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  })

export function Account({
  user,
  mode,
  setMode,
  p,
  openProject,
  close,
  logout,
}) {
  const [busy, setBusy] = useState(false),
    [error, fail] = useState(''),
    [notice, tell] = useState('')
  const [register, change] = useState(mode === 'signup'),
    [list, show] = useState(null),
    [walks, update] = useState(null),
    [ticket, pick] = useState(''),
    [changing, toggle] = useState(false)
  const run = async (f) => {
    setBusy(true)
    fail('')
    tell('')
    try {
      await f()
    } catch (e) {
      fail(e.message || 'Please check your connection and try again.')
    } finally {
      setBusy(false)
    }
  }
  async function refresh() {
    if (mode === 'walks') update(await result(db.rpc('walk_list')))
    else
      show(
        await result(
          db
            .from('projects')
            .select('id,title,created_at')
            .order('created_at', { ascending: false })
            .limit(100),
        ),
      )
  }
  useEffect(() => {
    if (user) run(refresh)
  }, [user?.id, mode])
  function submit(e) {
    e.preventDefault()
    const fields = new FormData(e.currentTarget)
    const password = fields.get('password')
    run(async () => {
      if ((register || changing) && password !== fields.get('repeat'))
        throw Error('Passwords do not match.')
      if (changing) {
        await result(
          db.auth.signInWithPassword({
            email: user.email,
            password: fields.get('current'),
          }),
        )
        await result(
          db.auth.updateUser({
            password,
            current_password: fields.get('current'),
          }),
        )
        toggle(false)
        tell('Password changed.')
        return
      }
      const credentials = {
        email: usernameAddress(fields.get('username')),
        password,
      }
      const signed =
        await db.auth[register ? 'signUp' : 'signInWithPassword'](credentials)
      if (signed.error)
        throw Error(
          signed.error.code === 'user_already_exists'
            ? 'That username is taken. Choose another or sign in.'
            : signed.error.code === 'invalid_credentials'
              ? 'Check your username and password.'
              : signed.error.message,
        )
      if (!signed.data.session)
        throw Error('Unable to sign in. Please try again.')
      if (mode === 'signup' || mode === 'account') setMode('projects')
      tell(register ? 'Your account is ready.' : 'Signed in.')
    })
  }
  const title = !user
    ? register
      ? 'Create account'
      : 'Sign in'
    : changing
      ? 'Change password'
      : mode === 'walks'
        ? 'Test on phones'
        : 'My projects'
  return (
    <Modal title={title} close={close}>
      {notice && (
        <div role="status" className="notice">
          {notice}
        </div>
      )}
      {error && (
        <div role="alert" className="error">
          {error}
        </div>
      )}
      {!user || changing ? (
        <form onSubmit={submit} className="stack">
          {!changing ? (
            <>
              <p>
                Save private project copies and start walk tests with your own
                phone.
              </p>
              <label>
                Username
                <input
                  required
                  name="username"
                  autoComplete="username"
                  minLength={3}
                  maxLength={30}
                  pattern="[A-Za-z0-9][A-Za-z0-9_\-]{2,29}"
                  title="Start with a letter or number. Use 3–30 letters, numbers, hyphens or underscores."
                  autoCapitalize="none"
                  spellCheck="false"
                />
              </label>
              {register && (
                <small>
                  Use 3–30 letters, numbers, hyphens or underscores. Start with
                  a letter or number. Usernames ignore case.
                </small>
              )}
            </>
          ) : (
            <label>
              Current password
              <input
                required
                name="current"
                type="password"
                autoComplete="current-password"
              />
            </label>
          )}
          <label>
            {changing ? 'New password' : 'Password'}
            <input
              required
              minLength={12}
              maxLength={72}
              type="password"
              name="password"
              autoComplete={
                register || changing ? 'new-password' : 'current-password'
              }
            />
          </label>
          {(register || changing) && (
            <>
              <label>
                Repeat password
                <input
                  required
                  type="password"
                  name="repeat"
                  minLength={12}
                  maxLength={72}
                  autoComplete="new-password"
                />
              </label>
              <small>
                Use at least 12 characters. Save your login in a password
                manager. There’s no email recovery for these accounts.
              </small>
            </>
          )}
          <button disabled={busy} className="primary">
            {busy ? 'Please wait…' : title}
            <ArrowRight />
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              fail('')
              if (changing) toggle(false)
              else change(!register)
            }}
          >
            {changing
              ? 'Cancel'
              : register
                ? 'Already registered? Sign in'
                : 'Create account'}
          </button>
        </form>
      ) : (
        <>
          <div className="row user">
            <span>
              <LockKeyhole />
              {accountName(user)}
            </span>
            <button disabled={busy} onClick={() => run(logout)}>
              <LogOut />
              Sign out
            </button>
          </div>
          {mode === 'walks' ? (
            <>
              <p>
                Create a 24-hour test of this version. Anyone with a role link
                can play as that person and unlock their items. Participants see
                role names, shared activity, messages, copied values and zone
                boundaries. Use nicknames and sample data.
              </p>
              <button
                className="primary"
                disabled={busy || !p.zones.length || !p.people.length}
                onClick={() =>
                  run(async () => {
                    const id = await result(
                      db.rpc('walk_start', { project: validate(p) }),
                    )
                    const latest = await result(db.rpc('walk_list'))
                    update(latest)
                    pick(
                      latest.find((w) => w.id === id)?.roles[0]?.invite || '',
                    )
                  })
                }
              >
                <Smartphone />
                Create walk test
              </button>
              {(!p.zones.length || !p.people.length) && (
                <small>Add a zone and a participant to start a test.</small>
              )}
              {walks?.map((w) => (
                <section className="run" key={w.id}>
                  <div className="row">
                    <strong>{w.name}</strong>
                    <button
                      className="danger"
                      disabled={busy}
                      onClick={() => {
                        if (
                          confirm(
                            'End this test and revoke all of its invitations?',
                          )
                        )
                          run(async () => {
                            await result(db.rpc('walk_end', { run_id: w.id }))
                            await refresh()
                          })
                      }}
                    >
                      End test
                    </button>
                  </div>
                  <small>Expires {stamp(w.expires)}</small>
                  <p>Choose a role. Give each player a different link.</p>
                  <div className="roles">
                    {w.roles.map((role) => (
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
                  {w.roles.some((r) => r.invite === ticket) && (
                    <Invite ticket={ticket} />
                  )}
                </section>
              ))}
              <button onClick={() => setMode('projects')}>My projects</button>
            </>
          ) : (
            <>
              <div className="savecopy">
                <small>Current draft</small>
                <strong>{p.name}</strong>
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
                  <CloudUpload />
                  Save a copy
                </button>
              </div>
              <p>
                Save a version to your account to open it on another device.
                Later edits stay in this browser until you save again. You can
                keep up to 100 copies.
              </p>
              <h3>Recent copies</h3>
              {list?.length === 0 && <small>No copies yet.</small>}
              {list?.map((c) => (
                <div className="row copy" key={c.id}>
                  <div className="grow">
                    <strong>{c.title}</strong>
                    <small>{stamp(c.created_at)}</small>
                  </div>
                  <button
                    disabled={busy}
                    className="secondary"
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
                    disabled={busy}
                    title="Delete copy"
                    onClick={() => {
                      if (confirm('Permanently delete this saved copy?'))
                        run(async () => {
                          await result(
                            db.from('projects').delete().eq('id', c.id),
                          )
                          await refresh()
                        })
                    }}
                  >
                    <Trash2 />
                  </button>
                </div>
              ))}
              <div className="row">
                <button onClick={() => setMode('walks')}>
                  <Play />
                  Test on phones
                </button>
                <button
                  onClick={() => {
                    change(false)
                    toggle(true)
                    fail('')
                    tell('')
                  }}
                >
                  Change password
                </button>
              </div>
            </>
          )}
        </>
      )}
    </Modal>
  )
}
function Invite({ ticket }) {
  const url = location.origin + location.pathname + '#play/' + ticket
  return (
    <div className="invite">
      <QRCodeSVG size={164} value={url} level="M" marginSize={2} />
      <div className="row">
        <a href={url} target="_blank" rel="noreferrer">
          Open player
        </a>
        <CopyButton value={url} />
      </div>
    </div>
  )
}
