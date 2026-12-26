import React, { useState, useRef, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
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
  Waypoints,
  Settings2,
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
  move,
  checkShape,
  center,
} from './model'
import { MapCanvas, Diagram } from './Canvas'
import './style.css'

const key = 'geofence.studio.v1'
let restoreError = false
function load() {
  try {
    return validate(JSON.parse(localStorage.getItem(key)) || demo())
  } catch {
    restoreError = true
    return demo()
  }
}
const zoneBy = (p, id) => p.zones.find((z) => z.id === id)
function Inspector({ p, item, kind, save, remove, close, link }) {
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
        value={data[k]}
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
          ? { ...data, points: item.points }
          : kind === 'people'
            ? { ...data, at: item.at }
            : data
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
          {select('on', 'When a participant', {
            enter: 'Enters the zone',
            exit: 'Leaves the zone',
          })}
          {field('team', 'Team filter', 'Any team')}
          {select('to', 'To', zones)}
          {select('action', 'Action', actions)}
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
              save(kind, { ...data, points: item.points })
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

function App() {
  const [project, setProject] = useState(load),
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
  const p = sim || project
  const kind = ['zones', 'people', 'rules'].find((k) =>
    p[k].some((e) => e.id === selected),
  )
  const item = kind && p[kind].find((e) => e.id === selected)
  const person = kind === 'people' ? item : p.people[0]
  function notify(msg) {
    say(msg)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => say(''), 4000)
  }
  useEffect(() => {
    if (restoreError) {
      restoreError = false
      return
    }
    try {
      localStorage.setItem(key, JSON.stringify(project))
      setSaved(true)
    } catch {
      setSaved(false)
    }
  }, [project])
  function reset(t = 'select') {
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
  function undo() {
    if (!past.length) return
    setProject(past.at(-1))
    setPast(past.slice(0, -1))
    setFuture([project, ...future])
    reset()
  }
  function redo() {
    if (!future.length) return
    setProject(future[0])
    setPast([...past, project])
    setFuture(future.slice(1))
    reset()
  }
  function replace(next) {
    validate(next)
    if (
      !confirm(
        'Replace the current draft? Export JSON first to keep a separate copy.',
      )
    )
      return
    commit(next)
    reset()
    changeView('map')
    pan(null)
    fit((v) => v + 1)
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
    if (!confirm('Delete this item and any connected rules?')) return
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
      const { next, log: entries } = move(sim, id, at)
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
    simulate(structuredClone(project))
    setLog([])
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
      if (e.key === 'Escape') reset()
      if (e.target.closest('input, select, textarea') || sim) return
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault()
        e.shiftKey ? redo() : undo()
      }
      if (e.key === 'Enter' && tool === 'draw' && draw.length >= 3) finish()
    }
    window.addEventListener('keydown', keydown)
    return () => window.removeEventListener('keydown', keydown)
  })
  const tools = [
    ['select', MousePointer2, 'Select'],
    ['draw', Pentagon, 'Draw zone'],
    ['link', Spline, 'Connect'],
    ['person', UserRound, 'Participant'],
  ]
  const groups = [
    ['zones', 'Geofences', 'draw'],
    ['people', 'Participants', 'person'],
    ['rules', 'Connections', 'link'],
  ]
  function activate(t) {
    if (t === 'link' && p.zones.length < 2)
      return notify('Draw two geofences before connecting them.')
    changeView('map')
    reset(t)
  }
  return (
    <div className="app">
      <header>
        <button
          className="mobile"
          title="Project layers"
          onClick={() => show(!sidebar)}
        >
          <Menu />
        </button>
        <div className="brand">
          <span>
            <Waypoints size={24} />
          </span>
          <b>
            Geofence<span>.chat</span>
          </b>
        </div>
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
          <button className="primary" title="Export JSON" onClick={download}>
            <Download />
            <span>Export JSON</span>
          </button>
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
              {p.name}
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
                <button onClick={() => replace(blank('Untitled project'))}>
                  <Plus /> New project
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
          <div className="groups">
            {groups.map(([k, label, t]) => (
              <section key={k}>
                <div className="row">
                  <h3>
                    {label}
                    <em>{p[k].length}</em>
                  </h3>
                  {!sim && (
                    <button title={'Add ' + label} onClick={() => activate(t)}>
                      <Plus />
                    </button>
                  )}
                </div>
                {p[k].map((e) => (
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
                            {zoneBy(p, e.from).name} → {zoneBy(p, e.to).name}
                          </b>
                          <small>
                            {e.on === 'enter' ? 'On entry' : 'On exit'} ·{' '}
                            {actions[e.action]}
                          </small>
                        </div>
                      </>
                    )}
                  </button>
                ))}
                {!p[k].length && !sim && (
                  <button className="empty" onClick={() => activate(t)}>
                    + Add {label.toLowerCase()}
                  </button>
                )}
              </section>
            ))}
          </div>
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
                p,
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
              }}
            />
          ) : (
            <Diagram
              key={JSON.stringify([p.zones, p.rules, selected])}
              {...{ p, select, selected, link, relocate }}
            />
          )}
          {view === 'map' && !sim && (
            <div className="toolbar floating">
              {tools.map(([t, Icon, label]) => (
                <button
                  key={t}
                  title={label}
                  className={tool === t ? 'active' : ''}
                  onClick={() => reset(t)}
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
              <p>
                Drag a participant or select one and click the map.{' '}
                {p.name === 'The Cutout' ? 'Try Garage, then Firehouse.' : ''}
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
              <h3>Activity</h3>
              {!log.length ? (
                <p>Waiting for an entry or exit…</p>
              ) : (
                log.map((line, i) => (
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
createRoot(document.getElementById('root')).render(<App />)
