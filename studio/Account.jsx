import React, { useState, useEffect } from 'react'
import { ArrowRight, LockKeyhole, Smartphone, LogOut } from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'
import { db, result, accountName, usernameAddress } from './cloud'
import { Modal, CopyButton } from './Pages'
import { validate } from './model'
import { Dashboard, stamp } from './Dashboard'
import { EmailCheck } from './EmailCheck'

// Email signup is the default. The legacy build is only for username-only servers.
const emailAuth = import.meta.env.VITE_EMAIL_AUTH !== 'false'
const googleAuth = import.meta.env.VITE_GOOGLE_AUTH === 'true'
const redirectTo = import.meta.env.DEV
  ? location.origin + location.pathname
  : 'https://geofence.chat/'
function sendAgain(email, purpose) {
  return purpose === 'recovery'
    ? db.auth.resetPasswordForEmail(email, { redirectTo })
    : db.auth.resend({
        type: 'signup',
        email,
        options: { emailRedirectTo: redirectTo },
      })
}
const invalidLink =
  'That link expired or was opened in another browser. Request a new link and use it here.'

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
    [error, fail] = useState(mode === 'auth-error' ? invalidLink : ''),
    [notice, tell] = useState('')
  const [form, switchForm] = useState(
    mode === 'signup'
      ? 'signup'
      : mode === 'recovery' && user && emailAuth
        ? 'reset'
        : 'signin',
  )
  const [pending, check] = useState(null)
  const [list, show] = useState(null),
    [walks, update] = useState(null),
    [ticket, pick] = useState('')
  const register = form === 'signup',
    forgot = form === 'forgot',
    recover = form === 'reset',
    changing = form === 'change'
  const isNew = register || recover || changing
  const usernameOnly = register && !emailAuth
  const askEmail = forgot || (register && emailAuth)
  function change(next) {
    check(null)
    switchForm(next)
    fail('')
    tell('')
  }
  async function run(f) {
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
  function verify(address, purpose, justSent = true) {
    fail('')
    tell('')
    check({ address, purpose, waitUntil: justSent ? Date.now() + 60000 : 0 })
  }
  function signedIn(purpose) {
    change(purpose === 'recovery' ? 'reset' : 'signin')
    if (purpose === 'recovery') return
    if (mode !== 'walks') setMode('projects')
    if (
      ['signup', 'signin', 'auth-error', 'recovery'].includes(
        location.hash.slice(1),
      )
    )
      location.hash = 'dashboard'
  }
  function submit(e) {
    e.preventDefault()
    const fields = new FormData(e.currentTarget)
    const password = fields.get('password')
    run(async () => {
      if (isNew && new TextEncoder().encode(password).length > 72)
        throw Error(
          'Use a shorter password. Some characters take more than one byte.',
        )
      if (isNew && password !== fields.get('repeat'))
        throw Error('Passwords do not match.')
      if (changing || recover) {
        if (changing)
          await result(
            db.auth.signInWithPassword({
              email: user.email,
              password: fields.get('current'),
            }),
          )
        await result(
          db.auth.updateUser({
            password,
            ...(changing ? { current_password: fields.get('current') } : {}),
          }),
        )
        signedIn('changed')
        tell('Password changed.')
        return
      }
      const name = fields.get('username').trim().toLowerCase()
      const email = name.includes('@') ? name : usernameAddress(name)
      if (askEmail && email.endsWith('.invalid'))
        throw Error('Use a working email address.')
      if (forgot) {
        const { error } = await sendAgain(email, 'recovery')
        if (error && error.status !== 429)
          throw Error('Couldn’t request a reset email. Please try again later.')
        verify(email, 'recovery')
        return
      }
      const signed = register
        ? await db.auth.signUp({
            email,
            password,
            ...(emailAuth ? { options: { emailRedirectTo: redirectTo } } : {}),
          })
        : await db.auth.signInWithPassword({ email, password })
      if (emailAuth && signed.error?.code === 'email_not_confirmed') {
        verify(email, 'signup', false)
        return
      }
      if (
        emailAuth &&
        register &&
        signed.error?.code === 'user_already_exists'
      ) {
        verify(email, 'signup')
        return
      }
      if (signed.error)
        throw Error(
          signed.error.code === 'user_already_exists'
            ? 'That login is taken. Choose another or sign in.'
            : signed.error.code === 'invalid_credentials'
              ? 'Check your login and password.'
              : signed.error.message,
        )
      if (register && emailAuth && !signed.data.session) {
        verify(email, 'signup')
        return
      }
      if (!signed.data.session)
        throw Error('Unable to sign in. Please try again.')
      signedIn('login')
    })
  }
  if (pending && !user)
    return (
      <Modal
        title={
          pending.purpose === 'recovery'
            ? 'Check your email'
            : 'Confirm your email'
        }
        close={close}
      >
        <EmailCheck
          {...pending}
          resend={sendAgain}
          verified={signedIn}
          cancel={() => change('signin')}
        />
      </Modal>
    )
  const title = changing
    ? 'Change password'
    : recover
      ? 'Set a new password'
      : user
        ? mode === 'walks'
          ? 'Test on phones'
          : 'My projects'
        : forgot
          ? 'Reset password'
          : register
            ? 'Create account'
            : 'Sign in'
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
      {!user || changing || recover ? (
        <form key={form} className="stack" onSubmit={submit}>
          {!changing && !recover ? (
            <>
              <p>
                {forgot
                  ? 'Enter the email you registered with. Username-only accounts don’t have a recovery email.'
                  : register && emailAuth
                    ? 'We’ll send you a code to confirm your email. Already have a username? Sign in to keep your projects.'
                    : 'Save projects privately, test on phones and manage published maps.'}
              </p>
              <label>
                {askEmail
                  ? 'Email address'
                  : usernameOnly || !emailAuth
                    ? 'Username'
                    : 'Username or email'}
                <input
                  required
                  name="username"
                  type={askEmail ? 'email' : 'text'}
                  autoComplete={askEmail ? 'email' : 'username'}
                  minLength={3}
                  maxLength={usernameOnly ? 30 : 254}
                  pattern={
                    usernameOnly
                      ? '[A-Za-z0-9][A-Za-z0-9_\\-]{2,29}'
                      : undefined
                  }
                  autoCapitalize="none"
                  spellCheck="false"
                />
              </label>
              {usernameOnly && (
                <small>
                  Use 3–30 letters, numbers, hyphens or underscores. Start with
                  a letter or number. Usernames ignore case.
                </small>
              )}
            </>
          ) : changing ? (
            <label>
              Current password
              <input
                required
                name="current"
                type="password"
                autoComplete="current-password"
              />
            </label>
          ) : null}
          {!forgot && (
            <label>
              {changing || recover ? 'New password' : 'Password'}
              <input
                required
                minLength={isNew ? 12 : 1}
                maxLength={72}
                type="password"
                name="password"
                autoComplete={isNew ? 'new-password' : 'current-password'}
              />
            </label>
          )}
          {isNew && (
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
                manager.
                {usernameOnly || user?.email?.endsWith('@studio.invalid')
                  ? ' There’s no email recovery for username accounts.'
                  : ''}
              </small>
            </>
          )}
          <button className="primary" disabled={busy}>
            {busy ? 'Please wait…' : title}
            <ArrowRight />
          </button>
          {googleAuth && !user && !forgot && (
            <button
              className="secondary"
              type="button"
              disabled={busy}
              onClick={() =>
                run(() =>
                  result(
                    db.auth.signInWithOAuth({
                      provider: 'google',
                      options: { redirectTo },
                    }),
                  ),
                )
              }
            >
              Continue with Google
            </button>
          )}
          {emailAuth && !user && form === 'signin' && (
            <button
              type="button"
              disabled={busy}
              onClick={() => change('forgot')}
            >
              Forgot password?
            </button>
          )}
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              if (recover) close()
              else change(form === 'signin' ? 'signup' : 'signin')
            }}
          >
            {changing || recover
              ? 'Cancel'
              : register
                ? 'Already registered? Sign in'
                : forgot
                  ? 'Back to sign in'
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
              <LogOut /> Sign out
            </button>
          </div>
          {mode === 'walks' ? (
            <>
              <p>
                Create a 24-hour test of this version. Anyone with a role link
                can play as that person and unlock their items. Visibility rules
                filter names, boundaries, messages and activity for each role.
                Use nicknames and sample data.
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
            <Dashboard
              {...{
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
                Invite,
              }}
              changePassword={() => change('change')}
            />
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
