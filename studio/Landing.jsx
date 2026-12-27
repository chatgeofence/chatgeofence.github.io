import React, { useEffect, useRef, useState } from 'react'
import {
  ArrowRight,
  ArrowUpRight,
  Play,
  Check,
  ChevronLeft,
  ChevronRight,
  Gamepad2,
  Boxes,
  ShieldCheck,
  Megaphone,
  Mail,
  MessagesSquare,
  Menu,
  X,
} from 'lucide-react'
import { Brand, Modal } from './Pages'
import { db, result } from './cloud'
import './landing.css'
const covers = import.meta.glob('./media/*.jpg', {
  query: '?url',
  import: 'default',
  eager: true,
})
const features = [
  ['Games', 'Cipher trail', 'cipher-trail', Gamepad2, '#7046ba'],
  ['Security', 'Shift handover', 'shift-handover', ShieldCheck, '#2765a1'],
  ['Marketing', 'Coffee passport', 'coffee-passport', Megaphone, '#ab511a'],
  ['Asset Tracking', 'Parcel relay', 'parcel-relay', Boxes, '#007966'],
]
const stops = [
  ['Archive', 'Collect the code ORBIT and earn 10 points.', '#007b69'],
  ['Decoder', 'Match the code to reveal the hidden Vault.', '#7451c0'],
  ['Vault', 'Find the star chart and finish with 75 points.', '#ba5425'],
]
function Neighborhood() {
  const host = useRef(null),
    model = useRef(null),
    [ready, show] = useState(false)
  const [step, select] = useState(0)
  useEffect(() => {
    let cancelled = false
    import('./Town')
      .then(({ createTown }) => {
        if (cancelled) return
        model.current = createTown(host.current, select, () => show(false))
        model.current.setStep(host.current.dataset.step * 1)
        show(true)
      })
      .catch(() => show(false))
    return () => {
      cancelled = true
      model.current?.dispose()
    }
  }, [])
  useEffect(() => {
    model.current?.setStep(step)
  }, [step])
  const change = (delta) => select((n) => (n + 3 + delta) % 3)
  return (
    <div className="neighborhood" style={{ '--stop': stops[step][2] }}>
      <div
        className={'town' + (ready ? ' rendered' : '')}
        data-step={step}
        ref={host}
        aria-label="Explore the Cipher trail game"
      >
        {stops.map(([name, , color], i) => (
          <button
            className={'stop-pin pin-' + i}
            key={name}
            style={{ '--pin': color }}
            aria-pressed={i === step}
            onClick={() => select(i)}
          >
            <span>{i < step ? <Check /> : i + 1}</span>
            {name}
          </button>
        ))}
      </div>
      <div className="town-caption">
        <button onClick={() => change(-1)} aria-label="Previous stop">
          <ChevronLeft />
        </button>
        <div aria-live="polite">
          <small>
            Cipher trail <i /> Stop {step + 1} of 3
          </small>
          <strong>{stops[step][1]}</strong>
        </div>
        <button onClick={() => change(1)} aria-label="Next stop">
          <ChevronRight />
        </button>
      </div>
    </div>
  )
}
export function Interest({ kind = 'pilot', close, user }) {
  const feedback = kind === 'feedback'
  const [status, set] = useState(''),
    [error, fail] = useState('')
  async function submit(e) {
    e.preventDefault()
    if (status === 'busy') return
    const f = new FormData(e.currentTarget)
    if (f.get('website')) return
    set('busy')
    fail('')
    try {
      await result(
        db.rpc('submit_interest', {
          kind,
          email: f.get('email').trim(),
          message: f.get('message').trim(),
          consent: f.has('consent'),
        }),
      )
      set('done')
    } catch (e) {
      set('')
      fail(
        'Couldn’t save your request. Try again or email chatgeofence@gmail.com.',
      )
    }
  }
  return (
    <Modal
      title={feedback ? 'Send feedback' : 'Join early access'}
      close={close}
    >
      {status === 'done' ? (
        <div className="stack" role="status">
          <p>
            {feedback
              ? 'Thank you. Your feedback was saved.'
              : 'You’re on the list. We’ll use your email to get in touch about early access to publishing.'}
          </p>
          <button className="primary" onClick={close}>
            Done <Check />
          </button>
        </div>
      ) : (
        <form className="stack launch-form" onSubmit={submit}>
          <p>
            {feedback
              ? 'What worked well, or what would you change?'
              : 'Tell us about a route you want to run for 30 days. We’re inviting a small group of creators to test publishing.'}
          </p>
          <label>
            Email address
            <input
              required
              type="email"
              placeholder="you@example.com"
              name="email"
              maxLength="254"
              defaultValue={
                user?.email && !user.email.endsWith('.invalid')
                  ? user.email
                  : ''
              }
              autoComplete="email"
            />
          </label>
          <input
            hidden
            type="text"
            tabIndex="-1"
            name="website"
            autoComplete="off"
          />
          <label>
            {feedback ? 'Your feedback' : 'What would you build? (optional)'}
            <textarea
              name="message"
              rows="3"
              minLength={feedback ? 3 : 0}
              maxLength="900"
              required={feedback}
            />
          </label>
          <small>
            Leave out private locations, passwords and player links.
          </small>
          <label className="agree">
            <input type="checkbox" name="consent" required />I agree to
            Geofence.chat storing my submission and contacting me about{' '}
            {feedback ? 'my feedback' : 'early access'}. I can request removal
            at chatgeofence@gmail.com.
          </label>
          {error && (
            <div className="error" role="alert">
              {error}
            </div>
          )}
          <button className="primary" disabled={status === 'busy'}>
            {status === 'busy'
              ? 'Saving…'
              : feedback
                ? 'Send feedback'
                : 'Join the list'}
            <ArrowRight />
          </button>
        </form>
      )}
    </Modal>
  )
}
export default function Landing({ user, page }) {
  const [menu, toggle] = useState(false)
  return (
    <div className="landing">
      <header>
        <div className="land-wrap land-nav">
          <Brand />
          <nav className={menu ? 'expanded' : ''} onClick={() => toggle(false)}>
            <a href="#templates">Templates</a>
            <a href="#tutorial">Tutorial</a>
            <a href="#contact">Contact</a>
            <a className="member" href={user ? '#dashboard' : '#signin'}>
              {user ? 'My projects' : 'Sign in'}
            </a>
          </nav>
          <a className="land-button small" href="#studio">
            Open Studio <ArrowUpRight />
          </a>
          <button
            className="mobile-nav"
            aria-label="Menu"
            aria-expanded={menu}
            onClick={() => toggle(!menu)}
          >
            {menu ? <X /> : <Menu />}
          </button>
        </div>
      </header>
      <div className="hero-bg">
        <div className="land-wrap hero-layout">
          <section className="hero-copy">
            <div className="intro-tag">
              <i />
              Public preview
            </div>
            <h1>
              Turn real places
              <br />
              into <span>interactive</span>
              <br />
              <span>experiences.</span>
            </h1>
            <p>
              Draw geofences on a map. Connect them with rules. Let people
              discover clues, unlock rewards and chat as they move.
            </p>
            <div className="land-actions">
              <a className="land-button" href="#studio">
                Try the Studio <ArrowRight />
              </a>
              <a
                className="land-button light"
                href="#templates/cipher-trail/demo"
              >
                <Play fill="currentColor" /> Watch demo
              </a>
            </div>
            <div className="hero-note">
              <Check /> Free to design <span /> <Check /> No coding needed
            </div>
          </section>
          <Neighborhood />
        </div>
      </div>
      <section className="land-wrap showcase">
        <div className="show-title">
          <div>
            <h2>Start with a template</h2>
            <p>Pick a route, move it to your neighborhood and make it yours.</p>
          </div>
          <a href="#templates">
            View all 20 <ArrowRight />
          </a>
        </div>
        <div className="show-grid">
          {features.map(([topic, title, slug, Icon, color]) => (
            <article key={topic}>
              <a
                href={'#templates/' + slug + '/demo'}
                aria-label={'Watch ' + title}
                className="feature-image"
              >
                <img
                  loading="lazy"
                  alt=""
                  src={covers['./media/' + slug + '.jpg']}
                />
                <span>
                  <Play fill="currentColor" /> 1 min
                </span>
              </a>
              <div>
                <a
                  style={{ color }}
                  href={
                    '#templates/topic/' +
                    topic.toLowerCase().replaceAll(' ', '-')
                  }
                >
                  <Icon />
                  {topic}
                </a>
                <a className="feature-link" href={'#templates/' + slug}>
                  {title}
                  <ArrowUpRight />
                </a>
              </div>
            </article>
          ))}
        </div>
      </section>
      <section className="land-wrap pilot-wrap">
        <div>
          <h2>Bring a route to life</h2>
          <p>
            Try a 24-hour walk with friends today. Join early access to publish
            a project for 30 days.
          </p>
        </div>
        <a className="land-button" href="#early-access">
          <Mail /> Join early access
        </a>
      </section>
      <footer className="land-wrap">
        <Brand />
        <nav>
          <a href="#feedback">
            <MessagesSquare />
            Send feedback
          </a>
          <a href="#contact">Contact</a>
          <a href="#tutorial">How it works</a>
        </nav>
      </footer>
      {(page === 'early-access' || page === 'feedback') && (
        <Interest
          user={user}
          kind={page === 'feedback' ? 'feedback' : 'pilot'}
          close={() => {
            location.hash = 'home'
          }}
        />
      )}
    </div>
  )
}
