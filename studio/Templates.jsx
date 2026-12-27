import React, { useEffect, useMemo, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  Boxes,
  Gamepad2,
  MapPin,
  Megaphone,
  Search,
  ShieldCheck,
  UsersRound,
  Waypoints,
  Move,
  Download,
  Play,
  RotateCcw,
  Pause,
  Maximize,
} from 'lucide-react'
import { templates, topics, createTemplate } from './templates.js'
import { center, ruleLabel, twoWay } from './model'
import { allEntities } from './visibility'
import { Brand, Modal } from './Pages'
import { MapCanvas } from './Canvas'
import Address from './Address'
import { walkthroughs } from './walkthroughs.js'
import './templates.css'

const icons = {
  Games: Gamepad2,
  Security: ShieldCheck,
  Marketing: Megaphone,
  'Asset Tracking': Boxes,
}
function rooms(p) {
  return [...(p.chats || []), ...p.rules.filter((r) => r.action === 'chat')]
}
function contents(p) {
  const notes = p.zones.flatMap((z) => z.items || [])
  const features = [
    notes.some((i) => i.points) && 'points',
    rooms(p).length && 'chat',
    allEntities(p).some((e) => e.visibility?.schedule) && 'schedule',
    ...p.rules.map(ruleLabel),
    ...p.people.map((a) => a.name),
    ...p.zones.map((z) => z.name),
  ]
  return features.filter(Boolean).join(' ')
}

// A small diagram of the actual polygons avoids loading a map for every card.
function Sketch({ project: p }) {
  const [lon, lat] = center(p.zones[0])
  const local = ([x, y]) => [
    (x - lon) * Math.cos((lat * Math.PI) / 180),
    lat - y,
  ]
  const points = p.zones.flatMap((z) => z.points.map(local))
  const [x, y] = [0, 1].map((i) => Math.min(...points.map((pt) => pt[i])))
  const [w, h] = [0, 1].map(
    (i) => Math.max(...points.map((pt) => pt[i])) - [x, y][i],
  )
  const scale = Math.min(180 / w, 92 / h)
  function draw(pt) {
    const [a, b] = local(pt)
    return [115 + (a - x - w / 2) * scale, 62 + (b - y - h / 2) * scale]
  }
  const at = new Map(p.zones.map((z) => [z.id, draw(center(z))]))
  return (
    <svg className="template-sketch" viewBox="0 0 230 124" aria-hidden="true">
      {p.rules.map((r, i) => {
        const reverse = p.rules.findIndex(
          (other) => other.from === r.to && other.to === r.from,
        )
        if (reverse >= 0 && reverse < i) return null
        const both = twoWay(r) || reverse >= 0
        const [a, b] = at.get(r.from),
          [c, d] = at.get(r.to)
        const angle = (Math.atan2(d - b, c - a) * 180) / Math.PI
        return (
          <g key={r.id} stroke="#385669" strokeWidth="1.6">
            <path
              d={'M' + a + ' ' + b + ' L' + c + ' ' + d}
              strokeDasharray="4 4"
            />
            <path
              d={both ? 'M-3 -4 L-8 0 -3 4 M3 -4 L8 0 3 4' : 'M-3 -4 L2 0 -3 4'}
              fill="none"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="2.2"
              transform={
                'translate(' +
                (a + c) / 2 +
                ' ' +
                (b + d) / 2 +
                ') rotate(' +
                angle +
                ')'
              }
            />
          </g>
        )
      })}
      {p.zones.map((z) => (
        <g key={z.id} fill={z.color}>
          <polygon points={z.points.map(draw).join(' ')} fill="#fff" />
          <polygon
            points={z.points.map(draw).join(' ')}
            fillOpacity=".25"
            stroke={z.color}
            strokeWidth="2.1"
            strokeLinejoin="round"
            strokeDasharray={z.active ? '' : '4 2'}
          />
          <circle
            cx={at.get(z.id)[0]}
            cy={at.get(z.id)[1]}
            r="4.8"
            stroke="white"
            strokeWidth="1.8"
          />
        </g>
      ))}
    </svg>
  )
}

function TemplatePreview({ template: t, start, close, backup }) {
  const [project, set] = useState(() => createTemplate(t))
  const [locationAt, label] = useState('Austin, Texas')
  const [moving, move] = useState(false)
  const [name, rename] = useState(t.title + ' copy')
  const [zone, timezone] = useState('America/Chicago')
  const timed = allEntities(project).some((e) => e.visibility?.schedule)
  const [error, report] = useState('')
  if (moving)
    return (
      <Address
        project={project}
        close={() => move(false)}
        complete={({ project: next, anchor }) => {
          set(next)
          const [x, y] = center(next.zones.find((z) => z.id === anchor))
          label(y.toFixed(5) + ', ' + x.toFixed(5))
          move(false)
        }}
      />
    )
  function useCopy(e) {
    e.preventDefault()
    if (!name.trim()) return
    try {
      const next = structuredClone(project)
      next.name = name.trim()
      if (timed)
        for (const entity of allEntities(next))
          if (entity.visibility?.schedule)
            entity.visibility.schedule.zone = zone
      start(next)
    } catch (err) {
      report(err.message)
    }
  }
  const count = project.zones.flatMap((z) => z.items || []).length
  return (
    <Modal title={t.title} close={close}>
      <div className="template-preview">
        <section className="stack">
          <div className="address-preview template-map">
            <MapCanvas
              p={{ ...project, people: [] }}
              readOnly
              preview="template"
              tool="view"
              draw={[]}
              fitId={project}
              select={() => {}}
              clickMap={() => {}}
            />
          </div>
          <div className="template-zones">
            {project.zones.map((z, i) => (
              <span key={z.id}>
                <b style={{ background: z.color }}>{i + 1}</b>
                {z.name}
              </span>
            ))}
          </div>
          <div className="template-try">
            <strong>Try it in Simulate</strong>
            <p>{t.guide}</p>
          </div>
          <details className="template-details">
            <summary>
              {project.rules.length}{' '}
              {project.rules.length === 1 ? 'connection' : 'connections'} ·{' '}
              {count} {count === 1 ? 'item' : 'items'} · {rooms(project).length}{' '}
              chat {rooms(project).length === 1 ? 'room' : 'rooms'}
            </summary>
            <p>Participants · {project.people.map((a) => a.name).join(', ')}</p>
            {project.rules.map((r) => (
              <p key={r.id}>
                {project.zones.find((z) => z.id === r.from).name}{' '}
                {twoWay(r) ? '↔' : '→'}{' '}
                {project.zones.find((z) => z.id === r.to).name} · {ruleLabel(r)}
              </p>
            ))}
            {project.chats?.map((c) => (
              <p key={c.id}>
                {c.chatTitle} ·{' '}
                {c.chatScope === 'zone'
                  ? project.zones.find((z) => z.id === c.from).name
                  : 'Whole map'}
              </p>
            ))}
          </details>
        </section>
        <form className="stack" onSubmit={useCopy}>
          <label>
            Project name
            <input
              required
              maxLength={100}
              value={name}
              onFocus={(e) => e.target.select()}
              onChange={(e) => rename(e.target.value)}
            />
          </label>
          <div className="stack template-location">
            <strong>
              <MapPin />
              {locationAt}
            </strong>
            <button
              type="button"
              className="secondary"
              onClick={() => move(true)}
            >
              <Move />
              Change location
            </button>
            <small>
              Move the whole layout now or use Move by address on individual
              geofences in Studio.
            </small>
          </div>
          {timed && (
            <label>
              Schedule time zone
              <select value={zone} onChange={(e) => timezone(e.target.value)}>
                {[
                  ...new Set([
                    'America/Chicago',
                    'UTC',
                    Intl.DateTimeFormat().resolvedOptions().timeZone,
                    ...(Intl.supportedValuesOf?.('timeZone') || []),
                  ]),
                ].map((z) => (
                  <option value={z} key={z}>
                    {z.replaceAll('_', ' ')}
                  </option>
                ))}
              </select>
            </label>
          )}
          <button type="submit" className="primary" disabled={!name.trim()}>
            Use template <ArrowRight />
          </button>
          <small>
            Edits save in this browser. Sign in and choose My projects → Save a
            copy to keep a private version.
          </small>
          {backup && (
            <button type="button" className="backup" onClick={backup}>
              <Download />
              Export current draft first
            </button>
          )}
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
        </form>
      </div>
    </Modal>
  )
}

// This glob resolves URLs at build time. A video element is mounted only
// for the demo the viewer opens.
const media = import.meta.glob('./media/*.{jpg,mp4}', {
  query: '?url',
  import: 'default',
  eager: true,
})
function filmFor(slug) {
  const path = './media/' + slug
  const video = media[path + '.mp4'],
    cover = media[path + '.jpg']
  if (video && cover) return { video, cover }
}
function elapsed(seconds) {
  const whole = Math.floor(seconds)
  return Math.floor(whole / 60) + ':' + String(whole % 60).padStart(2, '0')
}
function TemplateDemo({ template: t }) {
  const preview = '#templates/' + t.slug
  const script = walkthroughs[t.slug]
  const player = React.useRef()
  const [ended, setEnded] = useState(false)
  const [failed, setFailed] = useState(false)
  const [playing, setPlaying] = useState(false)
  const [loading, setLoading] = useState(true)
  const [time, seek] = useState(0)
  const [expand, canExpand] = useState(false)
  React.useLayoutEffect(() => {
    const video = player.current
    video.src = t.film.video
    canExpand(
      !!(
        (document.fullscreenEnabled && video.requestFullscreen) ||
        video.webkitEnterFullscreen
      ),
    )
    const full = () => {
      video.controls = document.fullscreenElement === video
    }
    document.addEventListener('fullscreenchange', full)
    return () => {
      document.removeEventListener('fullscreenchange', full)
      // Release the network request before a different movie starts.
      video.pause()
      video.removeAttribute('src')
      video.load()
    }
  }, [t.film.video])
  function toggle() {
    const video = player.current
    if (!video.paused) {
      video.pause()
      return
    }
    if (video.ended) video.currentTime = 0
    video.play().catch(() => {
      if (video.error) setFailed(true)
    })
  }
  async function fullscreen() {
    const video = player.current
    try {
      if (document.fullscreenEnabled && video.requestFullscreen)
        await video.requestFullscreen()
      else video.webkitEnterFullscreen()
    } catch {
      canExpand(false)
      video.controls = true
    }
  }
  const action = ended ? 'Replay' : playing ? 'Pause' : 'Play'
  const Icon = ended ? RotateCcw : playing ? Pause : Play
  return (
    <Modal
      title={t.title}
      close={() => {
        location.hash = 'templates'
      }}
    >
      <div className="template-film">
        <div className="film-screen">
          <video
            ref={player}
            poster={t.film.cover}
            autoPlay
            playsInline
            muted
            aria-label={t.title + ', a one-minute animated walkthrough'}
            aria-describedby="film-story"
            onTimeUpdate={(e) => seek(e.currentTarget.currentTime)}
            onWaiting={() => setLoading(true)}
            onCanPlay={() => setLoading(false)}
            onSeeking={() => setLoading(true)}
            onSeeked={(e) => {
              setLoading(false)
              setEnded(e.currentTarget.ended)
            }}
            onClick={(e) => {
              if (!e.currentTarget.controls) toggle()
            }}
            onPause={() => setPlaying(false)}
            onEnded={() => setEnded(true)}
            onPlaying={() => {
              setLoading(false)
              setPlaying(true)
              setEnded(false)
            }}
            onError={() => setFailed(true)}
          />
          {time > 56 && (
            <a
              className="film-end"
              aria-label={'Open ' + t.title}
              href={preview}
              tabIndex={-1}
            />
          )}
        </div>
        {!failed && (
          <div
            className="film-controls"
            role="group"
            aria-label="Video controls"
          >
            <button
              type="button"
              title={action}
              aria-label={action}
              onClick={toggle}
            >
              <Icon />
            </button>
            <input
              type="range"
              aria-label="Video position"
              min="0"
              max="60"
              step="0.1"
              value={time}
              aria-valuetext={elapsed(time) + ' of 1:00'}
              onChange={(e) => {
                const next = e.target.valueAsNumber
                player.current.currentTime = next
                seek(next)
              }}
            />
            <span>{elapsed(time)} / 1:00</span>
            {expand && (
              <button
                type="button"
                title="Full screen"
                aria-label="Full screen"
                onClick={fullscreen}
              >
                <Maximize />
              </button>
            )}
          </div>
        )}
        {failed && (
          <p role="alert">
            Video unavailable in this browser.{' '}
            <a href={t.film.video}>Open the MP4</a>
          </p>
        )}
        <div className="film-actions">
          <small role="status">
            {loading && !failed ? 'Loading demo…' : '1 minute · Silent demo'}
          </small>
          <a href={preview} className="solid">
            Use template
            <ArrowRight />
          </a>
        </div>
        <details>
          <summary>Video description</summary>
          <div id="film-story">
            {script ? (
              <ol>
                {script.beats.map((beat, i) => (
                  <li key={i}>
                    <strong>
                      {beat.who} · {beat.where}
                      {beat.time ? ' · ' + beat.time + ' Austin time' : ''}
                    </strong>{' '}
                    {beat.caption}
                  </li>
                ))}
              </ol>
            ) : (
              <p>
                Taster walks through a miniature Austin neighborhood. On the
                Studio map, the purple marker enters Roast bar, then Cold brew.
                Each visit adds a stamp and 10 points to Taster’s passport.
                Either café can come first. Collecting both stamps opens the
                Tasting notes chat. At Rewards, Taster earns another 20 points,
                shows the offer to the host and receives a sample coffee.
              </p>
            )}
          </div>
        </details>
      </div>
    </Modal>
  )
}

export default function Templates({ start, backup, slug }) {
  const [topic, choose] = useState(
    () =>
      topics.find(
        (t) => slug === 'topic/' + t.name.toLowerCase().replaceAll(' ', '-'),
      )?.name || '',
  )
  const [query, search] = useState('')
  const catalog = useMemo(
    () =>
      templates.map((t) => {
        const project = createTemplate(t)
        return {
          ...t,
          project,
          film: filmFor(t.slug),
          keywords: [t.title, t.topic, t.summary, t.guide, contents(project)]
            .join(' ')
            .toLowerCase(),
        }
      }),
    [],
  )
  const selected = catalog.find((t) => t.slug === slug)
  const demo = catalog.find((t) => t.film && slug === t.slug + '/demo')
  const matches = catalog.filter(
    (t) =>
      (!topic || topic === t.topic) &&
      query
        .trim()
        .toLowerCase()
        .split(/\s+/)
        .every((word) => t.keywords.includes(word)),
  )
  useEffect(() => {
    document.title = 'Templates · Geofence.chat'
    window.scrollTo(0, 0)
    return () => {
      document.title = 'Geofence.chat · Studio'
    }
  }, [])
  return (
    <div className="guide template-page">
      <header>
        <Brand />
        <nav>
          <a href="#tutorial">Tutorial</a>
          <a href="#contact">Contact</a>
          <a className="back" href="#studio">
            <ArrowLeft />
            Studio
          </a>
        </nav>
      </header>
      <div className="template-library">
        <div className="template-intro">
          <div>
            <h1>Project templates</h1>
            <p>
              Start with an Austin example. Give it a name, move it anywhere and
              make it your own.
            </p>
          </div>
          <label className="template-search">
            <Search />
            <input
              type="search"
              placeholder="Search templates"
              aria-label="Search templates"
              value={query}
              onChange={(e) => search(e.target.value)}
            />
          </label>
        </div>
        <div
          role="group"
          aria-label="Filter by topic"
          className="template-topics"
        >
          {['', ...topics.map((t) => t.name)].map((name) => (
            <button
              key={name}
              aria-pressed={name === topic}
              onClick={() => choose(name)}
            >
              {name || 'All'}
              <span aria-hidden="true">
                {catalog.filter((t) => !name || name === t.topic).length}
              </span>
            </button>
          ))}
        </div>
        {topics.map(({ name, description, accent, background }) => {
          const Icon = icons[name],
            list = matches.filter((t) => t.topic === name)
          if (!list.length) return null
          return (
            <section
              className="template-topic"
              key={name}
              style={{ '--topic-ink': accent, '--topic-tint': background }}
            >
              <div className="topic-intro">
                <h2>
                  <Icon />
                  {name}
                </h2>
                <p>{description}</p>
              </div>
              <div className="template-grid">
                {list.map((t) => (
                  <div className="template-slot" key={t.slug}>
                    <a
                      className="template-card"
                      href={'#templates/' + t.slug}
                      aria-label={'Preview ' + t.title}
                    >
                      <div className="template-art">
                        {t.film ? (
                          <img src={t.film.cover} loading="lazy" alt="" />
                        ) : (
                          <Sketch project={t.project} />
                        )}
                      </div>
                      <div className="template-copy">
                        <strong>{t.title}</strong>
                        <p>{t.summary}</p>
                        <div className="template-facts">
                          <span>
                            <Waypoints />
                            {t.project.zones.length} zones
                          </span>
                          <span>
                            <UsersRound />
                            {t.project.people.length} roles
                          </span>
                          <ArrowRight />
                        </div>
                      </div>
                    </a>
                    {t.film && (
                      <button
                        type="button"
                        className="watch-demo"
                        aria-label={'Watch ' + t.title + ' demo, 1 minute'}
                        onClick={() => {
                          location.hash = 'templates/' + t.slug + '/demo'
                        }}
                      >
                        <Play fill="currentColor" />
                        <span>Watch demo</span>
                        <span className="film-length">1 min</span>
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )
        })}
        {!matches.length && (
          <div className="template-empty" role="status">
            <p>No templates match your search in {topic || 'this library'}.</p>
            <button
              className="secondary"
              onClick={() => {
                choose('')
                search('')
              }}
            >
              Show all templates
            </button>
          </div>
        )}
        {demo && <TemplateDemo key={demo.slug} template={demo} />}
        {selected && (
          <TemplatePreview
            key={slug}
            template={selected}
            start={start}
            backup={backup}
            close={() => {
              location.hash = 'templates'
            }}
          />
        )}
      </div>
    </div>
  )
}
