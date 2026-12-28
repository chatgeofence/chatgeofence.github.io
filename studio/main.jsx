import { ChecklistEditor, Checklists } from './Checklists.jsx'
import { changePreview, previewLists } from './checklists'
import React, { useState, useRef, useEffect } from 'react'
import {
  Map,
  Workflow,
  ChevronDown,
  Play,
  Download,
  Upload,
  Undo2,
  Redo2,
  Check,
  Plus,
  UserRound,
  MousePointer2,
  Pentagon,
  Spline,
  X,
  Trash2,
  RotateCcw,
  Menu,
  StopCircle,
  LockKeyhole,
  FileJson,
  BookOpen,
  Mail,
  Cloud,
  Smartphone,
  UserCircle,
  FilePlus2,
  MapPin,
  StickyNote,
  Settings2,
  Palette,
  MessagesSquare,
  LayoutGrid,
  Move,
} from 'lucide-react'
import {
  demo,
  blank,
  validate,
  uid,
  rule,
  zone,
  palette,
  actions,
  ruleLabel,
  twoWay,
  simulationRooms,
  move,
  simulation,
  tick,
  activityFor,
  availableItems,
  checkShape,
  center,
} from './model'
import { Chat, ChatFields, RoomEditor } from './Chats'
import { ProjectStyle, GameHeading } from './ProjectStyle'
import { Visibility } from './Visibility.jsx'
import {
  playerView,
  localStamp,
  refersTo,
  configured,
  allEntities,
} from './visibility.js'
import { MapCanvas, Diagram } from './Canvas'
import { Brand, Guide, Welcome, Modal } from './Pages'
import Address from './Address'
import { ZoneItems, Discoveries } from './Items'
import { Account } from './Account'
import { Player } from './Player'
import { db, result } from './cloud'

const Templates = React.lazy(() => import('./Templates.jsx'))
const key = 'geofence.studio.v1'
let restoreError = false
function load(storageKey = key, fallback = blank('Untitled project')) {
  try {
    return validate(JSON.parse(localStorage.getItem(storageKey)) || fallback)
  } catch {
    restoreError = true
    return fallback
  }
}
const zoneBy = (p, id) => p.zones.find((z) => z.id === id)
function Inspector({
  p,
  item,
  kind,
  save,
  remove,
  close,
  link,
  moveByAddress,
  showItems,
}) {
  const [data, set] = useState(() => structuredClone(item))
  const [error, report] = useState('')
  const [variable, variableName] = useState('')
  function update(k, v) {
    set((old) => ({ ...old, [k]: v }))
    report('')
  }
  const field = (k, title, placeholder = '') => (
    <label>
      {title}
      <input
        maxLength={100}
        placeholder={placeholder}
        value={data[k] ?? ''}
        onChange={(e) => update(k, e.target.value)}
      />
    </label>
  )
  const select = (k, title, choices) => (
    <label>
      {title}
      <select value={data[k]} onChange={(e) => update(k, e.target.value)}>
        {Object.entries(choices).map(([v, name]) => (
          <option key={v} value={v}>
            {name}
          </option>
        ))}
      </select>
    </label>
  )
  const zones = Object.fromEntries(p.zones.map((z) => [z.id, z.name]))
  function submit(e) {
    e.preventDefault()
    try {
      const next =
        kind === 'zones'
          ? { ...data, points: item.points, items: item.items }
          : kind === 'people'
            ? { ...data, at: item.at }
            : { ...data }
      if (kind === 'rules' && next.action !== 'chat') {
        for (const key of [
          'chatScope',
          'chatTitle',
          'chatGuide',
          'chatDirection',
          'chatWriters',
          'visits',
        ])
          delete next[key]
      }
      if (kind === 'rules' && data.requires !== undefined && !data.requires)
        throw Error('Enter a variable name or clear the condition.')
      save(kind, next)
    } catch (err) {
      report(err.message)
    }
  }
  return (
    <form className="panel inspector" onSubmit={submit}>
      <div className="row">
        <h2>
          {
            { zones: 'Geofence', people: 'Participant', rules: 'Connection' }[
              kind
            ]
          }
        </h2>
        <button type="button" title="Close" onClick={close}>
          <X />
        </button>
      </div>
      {kind === 'rules' ? (
        <>
          {select('from', 'From', zones)}
          {select('to', 'To', zones)}
          {select('action', 'Action', actions)}
          {data.action === 'chat' ? (
            <ChatFields
              p={p}
              item={data}
              change={(patch) => {
                set((old) => ({ ...old, ...patch }))
                report('')
              }}
            />
          ) : (
            <>
              {select('on', 'When a participant', {
                enter: 'Enters the zone',
                exit: 'Leaves the zone',
              })}
              {field('team', 'Team filter', 'Any team')}
            </>
          )}
          <label className="inline">
            <input
              type="checkbox"
              checked={data.requires !== undefined}
              onChange={(e) => {
                if (e.target.checked)
                  set({ ...data, requires: 'code', equals: '' })
                else {
                  const next = { ...data }
                  delete next.requires
                  delete next.equals
                  set(next)
                }
              }}
            />
            Require a variable
          </label>
          {data.requires !== undefined && (
            <>
              {field('requires', 'Variable on starting zone', 'e.g. code')}
              {field('equals', 'Must equal', 'e.g. RAVEN')}
              <p>
                Runs only when the starting zone has this exact value. Another
                connection can set it.
              </p>
            </>
          )}
          {data.action === 'message' &&
            field('text', 'Message', 'Shown in the simulation log')}
          {data.action === 'copy' && (
            <>
              {select('read', 'Source variable', {
                '': 'Select a variable',
                ...Object.fromEntries(
                  Object.keys(zoneBy(p, data.from).vars).map((v) => [v, v]),
                ),
              })}
              {field('write', 'Destination variable', 'e.g. code')}
              <p>Define the source variable on the starting geofence first.</p>
            </>
          )}
        </>
      ) : (
        <>
          {field('name', 'Name')}
          {kind === 'zones' ? (
            <>
              <button
                type="button"
                className="secondary"
                onClick={() =>
                  moveByAddress({
                    ...data,
                    points: item.points,
                    items: item.items,
                  })
                }
              >
                <MapPin />
                Move by address
              </button>
              <button className="secondary" type="button" onClick={showItems}>
                <StickyNote />
                Items & notes
                {item.items?.length ? ' · ' + item.items.length : ''}
              </button>
              <ChecklistEditor
                p={p}
                list={data.checklist}
                change={(value) => update('checklist', value)}
              />
              <div className="colors">
                {palette.map((c) => (
                  <button
                    key={c}
                    type="button"
                    style={{ background: c }}
                    title={'Color ' + c}
                    onClick={() => update('color', c)}
                  >
                    {c === data.color && <Check />}
                  </button>
                ))}
              </div>
              <label className="inline">
                <input
                  type="checkbox"
                  checked={data.active}
                  onChange={(e) => update('active', e.target.checked)}
                />{' '}
                Active at start
              </label>
              <p>
                {item.points.length} vertices · Drag a white corner on the map
                to reshape this zone.
              </p>
            </>
          ) : (
            field('team', 'Team', 'Optional')
          )}
          <h3>Variables</h3>
          {Object.entries(data.vars).map(([k, v]) => (
            <div className="row" key={k}>
              <label className="grow">
                {k}
                <input
                  value={v}
                  maxLength={180}
                  onChange={(e) =>
                    update('vars', { ...data.vars, [k]: e.target.value })
                  }
                />
              </label>
              <button
                type="button"
                title="Remove variable"
                onClick={() => {
                  const vars = { ...data.vars }
                  delete vars[k]
                  update('vars', vars)
                }}
              >
                <X />
              </button>
            </div>
          ))}
          <div className="row">
            <input
              placeholder="New variable name"
              value={variable}
              onChange={(e) => variableName(e.target.value)}
              maxLength={64}
            />
            <button
              type="button"
              title="Add variable"
              onClick={() => {
                if (!/^[a-zA-Z0-9_-]+$/.test(variable) || variable in data.vars)
                  return report(
                    'Use a unique name with letters, numbers, underscores or hyphens.',
                  )
                update('vars', { ...data.vars, [variable]: '' })
                variableName('')
              }}
            >
              <Plus />
            </button>
          </div>
        </>
      )}
      {!(kind === 'rules' && data.action === 'chat') && (
        <Visibility
          item={data}
          p={p}
          kind={kind}
          change={(patch) => {
            set((old) => ({ ...old, ...patch }))
            report('')
          }}
        />
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <div className="row">
        <button className="primary grow">Save changes</button>
        <button
          type="button"
          title="Delete"
          className="danger"
          onClick={() => remove(item.id)}
        >
          <Trash2 />
        </button>
      </div>
      {kind === 'zones' && (
        <button
          type="button"
          className="secondary"
          disabled={p.zones.length < 2}
          onClick={() => {
            try {
              save(kind, { ...data, points: item.points, items: item.items })
              link(item.id)
            } catch (e) {
              report(e.message)
            }
          }}
        >
          <Spline /> Connect from here
        </button>
      )}
    </form>
  )
}

export default function Workspace({ user, page }) {
  if (page.startsWith('play/'))
    return <Player key={page} ticket={page.slice(5)} />
  return <App user={user} page={page} />
}
function App({ user, page }) {
  const storageKey = user ? key + '.' + user.id : key
  const [project, setProject] = useState(() => load(storageKey)),
    [past, setPast] = useState([]),
    [future, setFuture] = useState([])
  const [sim, simulate] = useState(null),
    [log, setLog] = useState([]),
    [tool, setTool] = useState('select')
  const [selected, choose] = useState(null),
    [draw, sketch] = useState([]),
    [source, start] = useState(null)
  const [view, changeView] = useState('map'),
    [menu, toggle] = useState(false),
    [sidebar, show] = useState(false),
    [fitId, fit] = useState(0),
    [focus, pan] = useState(null)
  const [message, say] = useState(''),
    [saved, setSaved] = useState(!restoreError),
    file = useRef(),
    timer = useRef()
  const [mode, setMode] = useState(null),
    [dismissed, dismiss] = useState(false)
  useEffect(() => {
    if (
      ['dashboard', 'signin', 'signup', 'recovery', 'auth-error'].includes(page)
    ) {
      setMode({ dashboard: 'projects', signin: 'account' }[page] || page)
    } else setMode(null)
  }, [page])
  const [placement, place] = useState(null)
  const [itemsOpen, openItems] = useState(false)
  const [threads, setThreads] = useState({})
  function sendLocal(room, message) {
    const line = {
      id: uid(),
      actor: person.id,
      origin: room.origin,
      message,
      sent: new Date(manual || Date.now()).toISOString(),
    }
    setThreads((prev) => ({
      ...prev,
      [room.id]: [...(prev[room.id] || []).slice(-29), line],
    }))
  }
  const [manual, setManual] = useState('')
  const [now, clock] = useState(Date.now)
  const instant = manual ? new Date(manual).getTime() : now
  const isSim = !!sim
  useEffect(() => {
    if (!isSim || manual) return
    const timer = setInterval(() => {
      const time = Date.now()
      if (Math.floor(time / 60000) !== Math.floor(now / 60000)) {
        clock(time)
        simulate((current) => current && tick(current, time))
      }
    }, 2000)
    return () => clearInterval(timer)
  }, [isSim, manual, now])
  const lastKey = useRef(storageKey)
  const p = sim || project
  const isEmpty = !p.zones.length && !p.people.length
  const welcome =
    isEmpty && !dismissed && !sim && tool === 'select' && view === 'map'
  function locate() {
    if (!navigator.geolocation)
      return notify('Location is unavailable in this browser.')
    notify('Finding your location…')
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        if (Math.abs(coords.latitude) > 85)
          return notify('Location is outside the map.')
        pan({ at: [coords.longitude, coords.latitude] })
        dismiss(true)
        say('')
      },
      () =>
        notify('Location unavailable. Use the crosshair to enter coordinates.'),
      { timeout: 12000 },
    )
  }
  function open(mode) {
    reset()
    setMode(mode)
  }
  function newProject() {
    open('new')
  }
  function example() {
    if (replace(demo())) location.hash = 'studio'
  }
  async function logout() {
    await result(db.auth.signOut({ scope: 'local' }))
    setMode(null)
    location.hash = 'studio'
  }
  const kind = ['zones', 'people', 'rules'].find((k) =>
    p[k].some((e) => e.id === selected),
  )
  const item = kind && p[kind].find((e) => e.id === selected)
  const person = kind === 'people' ? item : p.people[0]
  const viewProject = sim ? playerView(p, person, instant) : p
  const rooms = sim ? simulationRooms(viewProject, person, threads) : []
  if (sim) {
    const openIds = new Set(rooms.map((room) => room.id))
    viewProject.rules = viewProject.rules.filter(
      (r) => r.action !== 'chat' || openIds.has(r.id),
    )
  }
  const activity = sim ? activityFor(viewProject, log) : []
  function notify(msg) {
    say(msg)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => say(''), 4000)
  }
  useEffect(() => {
    if (lastKey.current !== storageKey) {
      const fromGuest = lastKey.current === key
      lastKey.current = storageKey
      const next = load(
        storageKey,
        fromGuest ? project : blank('Untitled project'),
      )
      setProject(structuredClone(next))
      simulate(null)
      reset()
      setPast([])
      setFuture([])
      dismiss(false)
      pan(null)
      fit((v) => v + 1)
      place(null)
      if (!user) setMode(null)
      return
    }
    if (restoreError) {
      restoreError = false
      return
    }
    try {
      localStorage.setItem(storageKey, JSON.stringify(project))
      setSaved(true)
    } catch {
      setSaved(false)
    }
  }, [project, storageKey])
  function reset(t = 'select') {
    openItems(false)
    setTool(t)
    choose(null)
    sketch([])
    start(null)
    toggle(false)
    show(false)
  }
  function commit(next) {
    validate(next)
    setPast([...past.slice(-49), project])
    setFuture([])
    setProject(next)
  }
  function restoreVersion(next) {
    const relocated = next.zones.some(
      (z, i) =>
        z.id !== project.zones[i]?.id || z.points !== project.zones[i]?.points,
    )
    if (relocated || project.zones.length !== next.zones.length) {
      pan(null)
      fit((v) => v + 1)
    }
    setProject(next)
    reset()
  }
  function undo() {
    if (!past.length) return
    restoreVersion(past.at(-1))
    setPast(past.slice(0, -1))
    setFuture([project, ...future])
  }
  function redo() {
    if (!future.length) return
    restoreVersion(future[0])
    setPast([...past, project])
    setFuture(future.slice(1))
  }
  const hasDraft =
    !isEmpty ||
    project.chats?.length ||
    project.appearance ||
    project.name !== 'Untitled project'
  function replace(next) {
    validate(next)
    if (
      hasDraft &&
      !confirm(
        'Replace the current draft? Export JSON first to keep a separate copy.',
      )
    )
      return
    commit(next)
    reset()
    simulate(null)
    dismiss(false)
    changeView('map')
    pan(null)
    fit((v) => v + 1)
    return true
  }
  function add(k, e) {
    if (p[k].length >= 250)
      return notify('This draft has reached the item limit.')
    commit({ ...project, [k]: [...project[k], e] })
    reset()
    choose(e.id)
  }
  function save(k, e) {
    commit({ ...project, [k]: project[k].map((a) => (a.id === e.id ? e : a)) })
    reset()
  }
  function remove(id) {
    const dependency = [
      ...p.zones,
      ...p.people,
      ...p.rules,
      ...(p.chats || []),
    ].find(
      (e) =>
        e.id !== id &&
        (refersTo(e, id) ||
          (e.checklist &&
            (refersTo(e.checklist, id) ||
              e.checklist.rows.some((r) => r.onEntry === id))) ||
          e.items?.some((i) => refersTo(i, id) || i.visits.includes(id))),
    )
    if (dependency)
      return notify(
        'First update visibility, checklist assignments or required visits in ' +
          (dependency.name ||
            (dependency.action === 'chat' ? 'Chat rooms' : 'the connection')) +
          '.',
      )
    if (
      !confirm(
        item?.items?.length || item?.checklist
          ? 'Delete this geofence, its items and connected rules?'
          : 'Delete this item and any connected rules?',
      )
    )
      return
    commit({
      ...project,
      [kind]: p[kind].filter((e) => e.id !== id),
      rules: p.rules.filter((r) => ![r.id, r.to, r.from].includes(id)),
    })
    reset()
  }
  function link(from, to) {
    if (!from) return
    if (from === to) return notify('Choose a different destination.')
    if (!to) {
      changeView('map')
      pan(null)
      reset('link')
      start(from)
      return
    }
    add('rules', rule(from, to))
  }
  function select(id) {
    toggle(false)
    show(false)
    if (sim) {
      if (p.people.some((a) => a.id === id)) choose(id)
      return
    }
    if (tool === 'link') {
      if (zoneBy(p, id)) source ? link(source, id) : start(id)
      else notify('Choose a geofence.')
      return
    }
    if (tool !== 'select') return
    choose(id)
  }
  function finish() {
    try {
      checkShape(draw)
      add(
        'zones',
        zone(
          'Zone ' + (p.zones.length + 1),
          draw,
          palette[p.zones.length % palette.length],
        ),
      )
    } catch (e) {
      notify(e.message)
    }
  }
  function relocate({ id, at, index, layout }) {
    if (sim) {
      const { next, events: entries } = move(sim, id, at, instant)
      simulate(next)
      choose(id)
      setLog((old) => [...entries.reverse(), ...old].slice(0, 40))
      return
    }
    try {
      const next = structuredClone(project)
      if (layout) zoneBy(next, id).layout = layout
      else if (index !== undefined) zoneBy(next, id).points[index] = at
      else next.people.find((e) => e.id === id).at = at
      commit(next)
    } catch (e) {
      notify(e.message)
    }
  }
  function clickMap(at) {
    toggle(false)
    if (sim) return relocate({ id: person.id, at })
    if (tool === 'draw') {
      if (draw.length < 500) sketch([...draw, at])
    } else if (tool === 'person')
      add('people', {
        id: uid(),
        name: 'Participant ' + (p.people.length + 1),
        team: '',
        at,
        vars: {},
      })
    else if (tool === 'select') choose(null)
  }
  function startSim() {
    if (!project.people.length || !project.zones.length)
      return notify('Add a participant and a geofence to simulate.')
    reset()
    pan(null)
    changeView('map')
    const time = Date.now()
    clock(time)
    setManual('')
    simulate(simulation(project, time))
    setLog([])
    setThreads({})
    choose(project.people[0].id)
  }
  function download() {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(
      new Blob([JSON.stringify(project, null, 2)], {
        type: 'application/json',
      }),
    )
    a.download =
      (project.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'project') +
      '.json'
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 1500)
  }
  useEffect(() => {
    function keydown(e) {
      if (
        mode ||
        placement ||
        itemsOpen ||
        e.target.closest('dialog') ||
        page !== 'studio' ||
        e.defaultPrevented
      )
        return
      if (e.key === 'Escape') reset()
      if (e.target.closest('input, select, textarea') || sim) return
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault()
        e.shiftKey ? redo() : undo()
      }
      if (
        !e.target.closest('button,a') &&
        e.key === 'Enter' &&
        tool === 'draw' &&
        draw.length >= 3
      )
        finish()
    }
    window.addEventListener('keydown', keydown)
    return () => window.removeEventListener('keydown', keydown)
  })
  const tools = [
    ['select', MousePointer2, 'Select'],
    ['draw', Pentagon, 'Draw zone'],
    ['address', MapPin, 'Address'],
    ['link', Spline, 'Connect'],
    ['person', UserRound, 'Participant'],
  ]
  const groups = [
    ['zones', 'Geofences', 'draw'],
    ['people', 'Participants', 'person'],
    ['rules', 'Connections', 'link'],
  ]
  const nextColor = palette[p.zones.length % palette.length]
  function placeAt({ at, points, name }) {
    const existing = placement.existing
    if (points) {
      const changed = existing
        ? { ...existing, name, points }
        : zone(name, points, nextColor)
      const zones = existing
        ? project.zones.map((z) => (z.id === changed.id ? changed : z))
        : [...project.zones, changed]
      commit({ ...project, zones })
    }
    place(null)
    reset()
    if (!points) dismiss(true)
    changeView('map')
    pan({ at, points, zoom: 17 })
  }
  function activate(t) {
    if (t === 'address') {
      if (p.zones.length >= 250)
        return notify('This draft has reached the geofence limit.')
      place({})
      return
    }
    if (t === 'link' && p.zones.length < 2)
      return notify('Draw two geofences before connecting them.')
    changeView('map')
    reset(t)
  }
  if (page === 'templates' || page.startsWith('templates/'))
    return (
      <React.Suspense
        fallback={
          <div className="loading">
            <Brand />
          </div>
        }
      >
        <Templates
          slug={page.slice('templates/'.length)}
          backup={hasDraft ? download : null}
          start={(next) => {
            if (replace(next)) {
              setMode(null)
              place(null)
              location.hash = 'studio'
            }
          }}
        />
      </React.Suspense>
    )
  if (page === 'tutorial' || page === 'contact')
    return <Guide contact={page === 'contact'} example={example} />
  return (
    <div className="app">
      {itemsOpen && kind === 'zones' && (
        <ZoneItems
          p={p}
          zone={item}
          user={user}
          close={() => openItems(false)}
          save={(items) =>
            commit({
              ...project,
              zones: project.zones.map((z) =>
                z.id === item.id ? { ...z, items } : z,
              ),
            })
          }
        />
      )}
      {placement && (
        <Address
          existing={placement.existing}
          initialName={
            placement.existing?.name ?? 'Zone ' + (p.zones.length + 1)
          }
          color={placement.existing?.color ?? nextColor}
          complete={placeAt}
          close={() => place(null)}
        />
      )}
      {mode === 'move' ? (
        <Address
          project={project}
          close={() => setMode(null)}
          complete={({ project: next }) => {
            commit(next)
            setMode(null)
            changeView('map')
            pan(null)
            fit((v) => v + 1)
            notify('Layout moved. Review your zones before sharing.')
          }}
        />
      ) : mode === 'chats' ? (
        <RoomEditor p={project} save={commit} close={() => setMode(null)} />
      ) : mode === 'style' ? (
        <ProjectStyle
          project={project}
          close={() => setMode(null)}
          save={(next) => {
            commit(next)
            setMode(null)
            notify('Project style saved to this draft.')
          }}
        />
      ) : mode === 'new' ? (
        <Modal title="New project" close={() => setMode(null)}>
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault()
              const name = new FormData(e.currentTarget).get('name').trim()
              if (!name) return
              if (replace(blank(name))) setMode(null)
            }}
          >
            <label>
              Project name
              <input
                name="name"
                autoFocus
                placeholder="My walking tour"
                required
                maxLength={100}
                pattern=".*[^ ].*"
              />
            </label>
            <button className="primary">Start blank project</button>
            <a
              className="template-link"
              href="#templates"
              onClick={() => setMode(null)}
            >
              <LayoutGrid />
              Browse templates
            </a>
          </form>
        </Modal>
      ) : (
        mode && (
          <Account
            {...{
              user,
              mode,
              setMode,
              p: project,
              openProject: replace,
              close: () => {
                setMode(null)
                if (page !== 'studio') location.hash = 'studio'
              },
              logout,
            }}
          />
        )
      )}
      <header>
        <button
          className="mobile"
          title="Project layers"
          onClick={() => show(!sidebar)}
        >
          <Menu />
        </button>
        <Brand />
        <section className="tabs">
          {[
            ['map', Map, 'Map'],
            ['logic', Workflow, 'Logic'],
          ].map(([v, Icon, label]) => (
            <button
              key={v}
              className={v === view ? 'chosen' : ''}
              disabled={!!sim}
              onClick={() => {
                reset()
                pan(null)
                changeView(v)
              }}
            >
              <Icon />
              {label}
            </button>
          ))}
        </section>
        <div className="actions">
          {!sim && (
            <div className="history">
              <button title="Undo" disabled={!past.length} onClick={undo}>
                <Undo2 />
              </button>
              <button title="Redo" disabled={!future.length} onClick={redo}>
                <Redo2 />
              </button>
            </div>
          )}
          <button
            className="secondary"
            title={sim ? 'Stop simulation' : 'Simulate'}
            onClick={() => {
              if (sim) {
                simulate(null)
                reset()
              } else startSim()
            }}
          >
            {sim ? <StopCircle /> : <Play />}
            <span>{sim ? 'Stop' : 'Simulate'}</span>
          </button>
          <button className="secondary" title="Export JSON" onClick={download}>
            <Download />
            <span>Export JSON</span>
          </button>
          {!sim && (
            <button
              className="primary account"
              title={user ? 'My projects' : 'Sign in'}
              onClick={() => open(user ? 'projects' : 'account')}
            >
              {user ? <Cloud /> : <UserCircle />}
              <span>{user ? 'My projects' : 'Sign in'}</span>
            </button>
          )}
        </div>
      </header>
      <main>
        {sidebar && <div className="shade" onClick={() => show(false)} />}
        <aside className={sidebar ? 'open' : ''}>
          <div className="project">
            <button
              className="title"
              disabled={!!sim}
              onClick={() => toggle(!menu)}
            >
              {p.appearance?.logo && (
                <img
                  className="project-logo"
                  src={p.appearance.logo}
                  width={28}
                  height={28}
                  alt=""
                />
              )}
              <span className="grow">{p.name}</span>
              <ChevronDown />
            </button>
            <small className="saved">
              <span className={saved ? 'dot' : 'dot warn'} />
              {sim
                ? 'Simulation · temporary'
                : saved
                  ? 'Saved in this browser'
                  : 'Unsaved · export a copy'}
            </small>
            {menu && (
              <div className="dropdown floating">
                <button
                  onClick={() => {
                    const name = prompt('Project name', p.name)?.trim()
                    if (name && name.length <= 100) commit({ ...p, name })
                    toggle(false)
                  }}
                >
                  <Settings2 /> Rename project
                </button>
                {!!p.zones.length && (
                  <button onClick={() => open('move')}>
                    <Move />
                    Move project
                  </button>
                )}
                <button onClick={() => open('style')}>
                  <Palette /> Project style
                </button>
                <button onClick={() => open('chats')}>
                  <MessagesSquare />
                  Chat rooms
                </button>

                <button onClick={() => file.current.click()}>
                  <Upload /> Import JSON
                </button>
                <button onClick={() => replace(demo())}>
                  <RotateCcw /> Restore The Cutout
                </button>
              </div>
            )}
            <input
              hidden
              type="file"
              accept=".json,application/json"
              ref={file}
              onChange={async (e) => {
                const f = e.target.files[0]
                e.target.value = ''
                toggle(false)
                if (!f) return
                try {
                  if (f.size > 3000000)
                    throw Error('Choose a JSON file under 3 MB.')
                  replace(JSON.parse(await f.text()))
                } catch (err) {
                  notify('Import failed. ' + err.message.slice(0, 100))
                }
              }}
            />
          </div>
          {!sim && (
            <div className="project-actions">
              <button className="primary" onClick={newProject}>
                <FilePlus2 />
                New project
              </button>
              <a
                className="template-link"
                href="#templates"
                onClick={() => reset()}
              >
                <LayoutGrid />
                Templates
              </a>
              <button className="secondary" onClick={() => open('walks')}>
                <Smartphone />
                Test on phones
              </button>
            </div>
          )}
          <div className="groups">
            {groups.map(([k, label, t]) => (
              <section key={k}>
                <div className="row">
                  <h3>
                    {label}
                    <em>{viewProject[k].length}</em>
                  </h3>
                  {!sim && (
                    <button title={'Add ' + label} onClick={() => activate(t)}>
                      <Plus />
                    </button>
                  )}
                </div>
                {viewProject[k].map((e) => (
                  <button
                    key={e.id}
                    className={'entity ' + (e.id === selected ? 'active' : '')}
                    onClick={() => {
                      if (k === 'people' && view === 'logic') changeView('map')
                      if (
                        k !== 'rules' &&
                        view === 'map' &&
                        !sim &&
                        tool === 'select' &&
                        window.innerWidth > 780
                      )
                        pan({ at: k === 'zones' ? center(e) : e.at })
                      select(e.id)
                    }}
                  >
                    {k === 'zones' ? (
                      <>
                        <span
                          className="symbol"
                          style={{ color: e.color, background: e.color + '14' }}
                        >
                          <Pentagon fill={e.color + '30'} />
                        </span>
                        <b>{e.name}</b>
                        {!e.active && <LockKeyhole size={14} />}
                      </>
                    ) : k === 'people' ? (
                      <>
                        <span className="symbol round">
                          <UserRound />
                        </span>
                        <b>{e.name}</b>
                        {e.team && <small>{e.team}</small>}
                      </>
                    ) : (
                      <>
                        <span className="pathicon">
                          <Spline />
                        </span>
                        <div className="rule">
                          <b>
                            {zoneBy(p, e.from).name} {twoWay(e) ? '↔' : '→'}{' '}
                            {zoneBy(p, e.to).name}
                          </b>
                          <small>{ruleLabel(e)}</small>
                        </div>
                      </>
                    )}
                  </button>
                ))}
                {!p[k].length && !sim && !isEmpty && (
                  <button className="empty" onClick={() => activate(t)}>
                    + Add {label.toLowerCase()}
                  </button>
                )}
              </section>
            ))}
          </div>
          {!sim && (
            <div className="help-links">
              {!user && (
                <button className="join" onClick={() => open('signup')}>
                  <UserCircle />
                  Create account
                </button>
              )}
              <a href="#tutorial" onClick={() => show(false)}>
                <BookOpen />
                Tutorial
              </a>
              <a href="#contact" onClick={() => show(false)}>
                <Mail />
                Contact
              </a>
            </div>
          )}
          <div className="foot">
            {!sim && (
              <div className="mobile">
                <button title="Undo" disabled={!past.length} onClick={undo}>
                  <Undo2 />
                </button>
                <button title="Redo" disabled={!future.length} onClick={redo}>
                  <Redo2 />
                </button>
              </div>
            )}
            {!sim ? (
              <button onClick={() => file.current.click()}>
                <FileJson /> Import JSON
              </button>
            ) : (
              <button onClick={startSim}>
                <RotateCcw /> Restart simulation
              </button>
            )}
          </div>
        </aside>
        <div className="workspace">
          {view === 'map' ? (
            <MapCanvas
              {...{
                p: viewProject,
                tool,
                selected,
                select,
                clickMap,
                draw,
                finish,
                relocate,
                sim,
                fitId,
                focus,
                notify,
                locate,
              }}
            />
          ) : (
            <Diagram
              key={JSON.stringify([p.zones, p.rules, selected])}
              {...{ p, select, selected, link, relocate }}
            />
          )}
          {welcome && (
            <Welcome
              start={() => activate('draw')}
              address={() => activate('address')}
              example={example}
              close={() => dismiss(true)}
              locate={locate}
            />
          )}
          {view === 'map' && !sim && (
            <div className="toolbar floating">
              {tools.map(([t, Icon, label]) => (
                <button
                  key={t}
                  title={label}
                  className={tool === t ? 'active' : ''}
                  onClick={() => activate(t)}
                >
                  <Icon />
                  {label}
                </button>
              ))}
            </div>
          )}
          {sim ? (
            <div className="sim panel">
              <div className="row">
                <h2>
                  <Play /> Simulation
                </h2>
                <button onClick={startSim} title="Restart">
                  <RotateCcw />
                </button>
              </div>
              {p.appearance && (
                <GameHeading name={p.name} appearance={p.appearance} preview />
              )}
              <p>
                Drag a participant or select one and click the map.{' '}
                {p.name === 'The Cutout' && !allEntities(p).some(configured)
                  ? 'Try Garage, then Firehouse.'
                  : ''}
              </p>
              <select
                aria-label="Test participant"
                value={person.id}
                onChange={(e) => choose(e.target.value)}
              >
                {p.people.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
              {allEntities(p).some((e) => e.visibility?.schedule) && (
                <details className="visibility preview-clock">
                  <summary>Preview time{manual ? ' · paused' : ''}</summary>
                  <div className="stack">
                    <label>
                      Preview date and time
                      <input
                        type="datetime-local"
                        value={manual || localStamp(now)}
                        onChange={(e) => {
                          const value = e.target.value
                          if (value && !Number.isFinite(Date.parse(value)))
                            return
                          const time = value ? Date.parse(value) : Date.now()
                          setManual(value)
                          clock(time)
                          simulate(simulation(project, time))
                          setLog([])
                          setThreads({})
                        }}
                      />
                    </label>
                    <small>
                      Uses {Intl.DateTimeFormat().resolvedOptions().timeZone}.
                      Changing time restarts the simulation.
                    </small>
                    {manual && (
                      <button
                        type="button"
                        className="secondary"
                        onClick={startSim}
                      >
                        Use current time
                      </button>
                    )}
                  </div>
                </details>
              )}
              {!viewProject.zones.length && (
                <p>No zones are visible to this player right now.</p>
              )}
              <Checklists
                key={'lists-' + person.id}
                lists={previewLists(viewProject, person)}
                zones={viewProject.zones}
                change={(zone, action) =>
                  simulate(changePreview(sim, person.id, zone, action))
                }
              />
              <Chat
                key={person.id}
                rooms={rooms}
                zones={viewProject.zones}
                sendLocal={sendLocal}
              />
              <Discoveries
                items={availableItems(p, person, instant)}
                score={person.score}
                zones={p.zones}
                user={user}
              />
              <h3>Activity</h3>
              {!activity.length ? (
                <p>Waiting for an entry or exit…</p>
              ) : (
                activity.map((line, i) => (
                  <div className="event" key={i}>
                    {line}
                  </div>
                ))
              )}
            </div>
          ) : (
            item && (
              <Inspector
                key={item.id}
                {...{ p, item, kind, save, remove, link }}
                showItems={() => openItems(true)}
                moveByAddress={(existing) => place({ existing })}
                close={() => reset()}
              />
            )
          )}
          {tool !== 'select' && (
            <div className="hint floating">
              {tool === 'draw' ? (
                <>
                  Click corners on the map · {draw.length} pts
                  <button
                    title="Remove last corner"
                    disabled={!draw.length}
                    onClick={() => sketch(draw.slice(0, -1))}
                  >
                    <Undo2 />
                  </button>
                  <button
                    className="primary"
                    disabled={draw.length < 3}
                    onClick={finish}
                  >
                    Finish
                  </button>
                </>
              ) : tool === 'link' ? (
                source ? (
                  'Now select the destination zone'
                ) : (
                  'Select the starting zone'
                )
              ) : (
                'Click the map to place a participant'
              )}
              <button title="Cancel" onClick={() => reset()}>
                <X />
              </button>
            </div>
          )}
          {view === 'logic' && !item && (
            <div className="hint floating">
              {p.zones.length < 2
                ? 'Draw two zones on the map to begin.'
                : 'Drag between ports to connect zones. Click a line to edit its rule.'}
            </div>
          )}
          {message && (
            <div className="toast" role="status">
              {message}
            </div>
          )}
        </div>
      </main>
    </div>
  )
}
