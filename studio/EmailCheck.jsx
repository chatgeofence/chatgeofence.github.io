import React, { useEffect, useState } from 'react'
import { ArrowRight, Mail } from 'lucide-react'
import { db } from './cloud'

export function EmailCheck({
  address,
  purpose,
  waitUntil,
  resend,
  cancel,
  verified,
}) {
  const [busy, setBusy] = useState(false)
  const [until, setUntil] = useState(waitUntil)
  const [seconds, countdown] = useState(() =>
    Math.max(0, Math.ceil((waitUntil - Date.now()) / 1000)),
  )
  const [error, fail] = useState('')
  const [notice, tell] = useState('')
  const signup = purpose === 'signup'
  useEffect(() => {
    if (!until) return
    const tick = () => {
      const left = Math.max(0, Math.ceil((until - Date.now()) / 1000))
      countdown(left)
      if (!left) clearInterval(timer)
    }
    const timer = setInterval(tick, 1000)
    tick()
    return () => clearInterval(timer)
  }, [until])
  async function submit(event) {
    event.preventDefault()
    if (busy) return
    const token = new FormData(event.currentTarget)
      .get('code')
      .replace(/\s+/g, '')
    if (!/^\d{8}$/.test(token))
      return fail('Enter the eight digits in your email.')
    setBusy(true)
    tell('')
    fail('')
    try {
      const { data, error } = await db.auth.verifyOtp({
        email: address,
        token,
        type: purpose,
      })
      if (error || !data?.session) {
        fail(
          error?.status === 429
            ? 'Too many attempts. Please wait and try again.'
            : 'That code is invalid or has expired. Try the most recent email or request a new code.',
        )
        return
      }
      verified(purpose)
    } catch {
      fail('Couldn’t verify your code. Check your connection and try again.')
    } finally {
      setBusy(false)
    }
  }
  async function send() {
    if (busy || seconds) return
    setBusy(true)
    fail('')
    tell('')
    try {
      const { error } = await resend(address, purpose)
      if (error && error.status !== 429) throw error
      setUntil(Date.now() + 60000)
      if (error) fail('Please wait a minute before requesting another email.')
      else tell('Check your inbox and spam folder for the latest code.')
    } catch {
      fail('Couldn’t request another email. Please try again later.')
    } finally {
      setBusy(false)
    }
  }
  return (
    <form className="stack email-check" onSubmit={submit}>
      <div className="address-notice">
        <Mail aria-hidden="true" />
        <strong>{address}</strong>
      </div>
      <p>
        {signup
          ? 'If this address needs confirmation, check your inbox to finish signing up.'
          : 'If this address has an account, check your inbox to reset your password.'}{' '}
        Enter the code below or open the link in this browser.
      </p>
      <label>
        Verification code
        <input
          name="code"
          type="text"
          required
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={15}
          placeholder="8 digits"
          autoFocus
        />
      </label>
      {error && (
        <div className="error" role="alert">
          {error}
        </div>
      )}
      {notice && (
        <div className="notice" role="status">
          {notice}
        </div>
      )}
      <button className="primary" disabled={busy}>
        {busy ? 'Please wait…' : signup ? 'Confirm email' : 'Continue'}
        <ArrowRight />
      </button>
      <button type="button" disabled={busy || seconds > 0} onClick={send}>
        {seconds > 0 ? 'Resend in ' + seconds + 's' : 'Resend email'}
      </button>
      <button type="button" disabled={busy} onClick={cancel}>
        Back to sign in
      </button>
    </form>
  )
}
