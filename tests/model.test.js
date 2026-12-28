import { changePreview, previewLists } from '../studio/checklists.js'
import test from 'node:test'
import { walkthroughs } from '../studio/walkthroughs.js'
import { walkthrough } from '../scripts/films/simulation.js'
import { topics, templates, createTemplate } from '../studio/templates.js'
import { routes, checkStep } from './template-routes.js'
import { defaults, ink, contrast } from '../studio/appearance.js'
import {
  visible,
  playerView,
  checkSchedule,
  scheduled,
} from '../studio/visibility.js'
import {
  presetPoints,
  moveProject,
  coordinates,
  widths,
  shapes,
} from '../studio/zoneGeometry.js'
import {
  parseCensus,
  parsePhoton,
  searchURL,
} from '../supabase/functions/zone-address/providers.js'
import assert from 'node:assert/strict'
import {
  demo,
  move,
  center,
  validate,
  contains,
  checkShape,
  blank,
  simulation,
  simulationRooms,
  rule,
  availableItems,
} from '../studio/model.js'

test('project survives JSON round trip', () => {
  for (const p of [blank('Untitled'), demo()])
    assert.deepEqual(validate(JSON.parse(JSON.stringify(p))), p)
})
test('the demo copies a code and activates a zone without changing its definition', () => {
  const p = demo(),
    actor = p.people[0].id
  const first = move(p, actor, center(p.zones[0]))
  assert.equal(first.next.zones[1].vars.code, 'RAVEN')
  assert.equal(p.zones[1].vars.code, undefined)
  assert.equal(move(first.next, actor, center(p.zones[0])).log.length, 0)
  assert.equal(
    move(first.next, actor, center(p.zones[1])).next.zones[2].active,
    true,
  )
  assert.equal(p.zones[2].active, false)
})
test('exit, team filter and disabled state', () => {
  const p = demo(),
    actor = p.people[0].id
  p.rules[0].team = 'Blue'
  p.rules[1].on = 'exit'
  p.rules[1].requires = ''
  const a = move(p, actor, center(p.zones[0])).next
  assert.equal(a.zones[1].vars.code, undefined)
  const b = move(a, actor, center(a.zones[1])).next
  assert.equal(b.zones[2].active, false)
  assert.equal(move(b, actor, p.people[0].at).next.zones[2].active, true)
  b.zones[1].active = false
  assert.equal(move(b, actor, p.people[0].at).next.zones[2].active, false)
})
test('reject bad shapes, unknown actions and invalid references', () => {
  for (const shape of [
    [],
    [
      [0, 0],
      [1, 1],
      [2, 2],
    ],
    [
      [0, 0],
      [1, 1],
      [1, 0],
      [0, 1],
    ],
    [
      [85, 93],
      [0, 1],
      [1, 1],
    ],
  ])
    assert.throws(() => checkShape(shape))
  for (const patch of [
    { to: 'missing' },
    { action: 'bogus' },
    { read: 'missing' },
    { write: '__proto__' },
  ]) {
    const p = demo()
    Object.assign(p.rules[0], patch)
    assert.throws(() => validate(p))
  }
})
test('a second participant can use the shared code, but only after the first visit', () => {
  const p = demo(),
    [garage, fire] = p.zones,
    [one, two] = p.people
  const early = move(p, two.id, center(fire))
  assert.equal(early.next.zones[2].active, false)
  const ready = move(p, one.id, center(garage))
  assert.equal(
    move(ready.next, two.id, center(fire)).next.zones[2].active,
    true,
  )
  p.rules[1].requires = '__proto__'
  assert.throws(() => validate(p))
})
test('address presets have a predictable footprint at different latitudes', () => {
  for (const latitude of [0, 30, 65, -47]) {
    const at = [-97.7, latitude]
    for (const shape of Object.keys(shapes)) {
      for (const n of widths) {
        const points = presetPoints(at, shape, n)
        const project = demo()
        project.zones[0].points = points
        const z = validate(JSON.parse(JSON.stringify(project))).zones[0]
        assert.equal(z.points.length, shape === 'circle' ? 32 : 4)
        assert.ok(center(z).every((v, i) => Math.abs(v - at[i]) < 1e-8))
        assert.ok(contains(z, at))
        const span = (i) =>
          Math.max(...points.map((p) => p[i])) -
          Math.min(...points.map((p) => p[i]))
        const width =
          (span(0) * 111320 * Math.cos((latitude * Math.PI) / 180)) / 0.3048
        const length = (span(1) * 111320) / 0.3048
        assert.ok(Math.abs(width / n - (shape === 'tall' ? 0.5 : 1)) < 0.008)
        assert.ok(Math.abs(length / n - (shape === 'wide' ? 0.5 : 1)) < 0.008)
      }
    }
  }
})
test('coordinate entry and moving outlines keep longitude and latitude in the right order', () => {
  assert.deepEqual(coordinates('30.1, -97.234'), [-97.234, 30.1])
  assert.equal(coordinates('301 W 2nd St, Austin, TX'), null)
  assert.throws(() => coordinates('89, -97'))
  assert.throws(() => presetPoints([180, 2], 'circle', 100))
  assert.throws(() => presetPoints([0, 0], 'square', 0))
  const z = demo().zones[0],
    at = [-77.2, 45]
  const next = { points: presetPoints(at, 'keep', 0, z) }
  assert.ok(center(next).every((x, i) => Math.abs(x - at[i]) < 1e-7))
  assert.equal(next.points.length, z.points.length)
  assert.ok(contains(next, at))
})
test('search results discard incomplete coordinates and unrelated house numbers', () => {
  const url = searchURL('census', '301 W 2nd St, Austin, TX, USA')
  assert.equal(url.searchParams.get('address'), '301 W 2nd St, Austin, TX')
  const found = parseCensus({
    result: {
      addressMatches: [
        { matchedAddress: 'Austin', coordinates: { x: 1, y: null } },
        { matchedAddress: 'Austin', coordinates: { x: -97, y: 30 } },
      ],
    },
  })
  assert.deepEqual(found, [
    { label: 'Austin', at: [-97, 30], approximate: true },
  ])
  const item = {
    properties: {
      type: 'house',
      name: 'A',
      housenumber: '301',
      street: 'West 2nd Street',
    },
    geometry: { type: 'Point', coordinates: [-97, 30] },
  }
  assert.equal(
    parsePhoton({ features: [item, item] }, '301 W 2nd St').length,
    1,
  )
  assert.equal(parsePhoton({ features: [item] }, '303 W 2nd St').length, 0)
})

const clue = (p) => ({
  id: 'clue',
  note: 'See the red door',
  link: 'https://example.org',
  audience: [p.people[0].id],
  visits: [p.zones[0].id],
  points: 10,
  file: { id: crypto.randomUUID(), name: 'map.pdf', size: 499999 },
})
test('item gates use each participant’s own visits and points reset on restart', () => {
  const p = demo()
  p.zones[1].items = [clue(p)]
  const [courier, agent] = p.people
  const [g, f] = p.zones
  let sim = simulation(validate(JSON.parse(JSON.stringify(p))))
  const visit = (a, z) => {
    sim = move(sim, a.id, center(z)).next
  }
  const visible = (n) => availableItems(sim, sim.people[n]).length
  visit(agent, g)
  visit(courier, f)
  assert.equal(visible(0), 0)
  visit(agent, f)
  assert.equal(visible(1), 0)
  assert.deepEqual(
    sim.people.map((a) => a.score),
    [0, 0],
  )
  visit(courier, g)
  visit(courier, f)
  assert.equal(visible(0), 1)
  visit(courier, g)
  assert.equal(visible(0), 0)
  visit(courier, f)
  assert.deepEqual(
    sim.people.map((a) => a.score),
    [10, 0],
  )
  assert.equal(simulation(p).people[0].score, 0)
  assert.equal(p.people[0].visited, undefined)
  sim.zones[1].active = false
  assert.equal(visible(0), 0)
})
test('items validate references, limits and safe links on import', () => {
  const p = demo(),
    i = clue(p)
  for (const patch of [
    { audience: ['deleted'] },
    { audience: null },
    { visits: [p.zones[1].id] },
    { visits: ['missing'] },
    { points: -1 },
    { points: 1.5 },
    { points: 10000 },
    { link: 'javascript:alert(1)' },
    { link: 'https://fake.com@example.org/' },
    { file: { ...i.file, size: 500000 } },
    { file: { ...i.file, name: 'run.exe' } },
    { file: null, link: '', note: ' ' },
    { note: 'a'.repeat(501) },
  ]) {
    p.zones[1].items = [{ ...i, ...patch }]
    assert.throws(() => validate(p))
  }
  p.zones[1].items = [i, i]
  assert.throws(() => validate(p))
  p.zones[1].items = [{ ...i, visits: [], audience: [], file: null, link: '' }]
  assert.doesNotThrow(() => validate(p))
})

const hours = {
  zone: 'America/Chicago',
  repeat: 'weekly',
  days: [5],
  start: '',
  end: '',
  from: '21:00',
  until: '02:00',
  alert: true,
}
test('a weekly overnight window follows the opening day in the chosen time zone', () => {
  const open = (iso, s = hours) => scheduled(s, Date.parse(iso))
  checkSchedule(hours)
  assert.equal(open('2026-12-26T02:59:59Z'), false)
  assert.equal(open('2026-12-26T03:00Z'), true)
  assert.equal(open('2026-12-26T07:59Z'), true)
  assert.equal(open('2026-12-26T08:00Z'), false)
  assert.equal(open('2026-12-27T03:00Z'), false)
  assert.equal(open('2026-06-27T02:00Z'), true)
  assert.equal(open('2026-12-27T03:00Z', { ...hours, repeat: 'daily' }), true)
  const once = {
    ...hours,
    repeat: 'once',
    start: '2026-12-25T14:30',
    end: '2026-12-25T14:45',
  }
  assert.equal(open('2026-12-25T20:30Z', once), true)
  assert.equal(open('2026-12-25T20:45Z', once), false)
  for (const patch of [
    { zone: 'fake/timezone' },
    { days: [] },
    { until: hours.from },
    { start: '2026-02-31T12:00' },
    { repeat: 'once' },
  ]) {
    assert.throws(() => checkSchedule({ ...hours, ...patch }))
  }
})
test('player, team, date and variable restrictions hide maps, rules, participants and rewards', () => {
  const p = demo()
  const [courier, agent] = p.people,
    [g, f, c] = p.zones
  const at = Date.parse('2026-12-26T04:00Z')
  courier.vars.level = '10'
  g.visibility = {
    schedule: hours,
    condition: { source: 'player', key: 'level', op: 'gte', value: '9' },
  }
  g.audience = [courier.id]
  courier.visibility = { scope: 'none' }
  c.visibility = {
    condition: {
      source: 'zone',
      zone: f.id,
      key: 'code',
      op: 'is',
      value: 'RAVEN',
    },
  }
  p.rules[0].visibility = {
    condition: { source: 'team', op: 'is', value: 'Red' },
  }
  g.items = [
    { ...clue(p), audience: [], visits: [], visibility: { schedule: hours } },
  ]
  validate(p)
  assert.deepEqual(
    playerView(p, agent, at).zones.map((z) => z.id),
    [f.id],
  )
  assert.equal(playerView(p, agent, at).rules.length, 0)
  assert.equal(playerView(p, agent, at).people.length, 1)
  assert.equal(playerView(p, courier, at).zones.length, 2)
  const guest = move(simulation(p, at), agent.id, center(g), at)
  assert.deepEqual(guest.log, [])
  assert.deepEqual(guest.next.people[1].visited, [])
  assert.equal(guest.next.people[1].score, 0)
  const host = move(guest.next, courier.id, center(g), at).next
  assert.equal(host.people[0].score, 10)
  assert.equal(playerView(host, host.people[0], at).zones.length, 3)
  assert.equal(visible(g, p, courier, at + 6 * 3600000), false)
  p.rules[0].visibility.scope = 'none'
  assert.equal(
    move(p, courier.id, center(g), at).next.zones[1].vars.code,
    undefined,
  )
  g.visibility.scope = 'selected'
  g.audience = []
  assert.throws(() => validate(p))
})

test('project designs round trip without accepting remote images or arbitrary CSS', () => {
  const project = demo()
  project.appearance = {
    ...defaults,
    title: 'Night Walk',
    size: 44,
    font: 'fredoka',
    background: '#132838',
    color: '#ffffff',
  }
  assert.deepEqual(validate(JSON.parse(JSON.stringify(project))), project)
  for (const patch of [
    { size: 45 },
    { size: 10 },
    { size: 30.5 },
    { font: 'serif; color: red' },
    { color: '#132838' },
    { background: 'url(https://example.org)' },
    { accent: 'bad' },
    { title: 'x'.repeat(81) },
    { logo: 'https://example.org/mark.png' },
    { logo: 'data:image/svg+xml,<svg/>' },
    { logo: 'data:image/png;base64,' + 'A'.repeat(200) },
    { logo: 'data:image/png;base64,' + 'A'.repeat(400004) },
    { extra: 'untrusted' },
  ]) {
    assert.throws(() =>
      validate({ ...project, appearance: { ...project.appearance, ...patch } }),
    )
  }
  assert.equal(ink('#ffe047'), '#000000')
  assert.equal(ink('#132838'), '#ffffff')
  assert.ok(contrast('#132838', '#ffffff') > 4.5)
})

test('chat eligibility follows the viewer, active endpoints and visit history', () => {
  const p = demo()
  const [garage, fire, locked] = p.zones,
    [courier, agent] = p.people
  const make = (from, to, patch) => ({
    ...rule(from, to),
    action: 'chat',
    ...patch,
  })
  const global = make('', '', { chatScope: 'map', chatWriters: [courier.id] })
  const local = make(garage.id, '', {
    chatScope: 'zone',
    audience: [courier.id],
  })
  const after = make('', '', { chatScope: 'map', visits: [fire.id] })
  const chat = make(garage.id, fire.id, { chatDirection: 'forward' })
  const closed = make(garage.id, locked.id)
  p.rules = [chat, closed]
  p.chats = [global, local, after]
  let run = simulation(validate(JSON.parse(JSON.stringify(p))))
  const threads = {
    [chat.id]: [{ id: 'first', actor: courier.id, message: 'Arrived.' }],
  }
  const rooms = (index) => {
    const viewer = run.people[index]
    return simulationRooms(playerView(run, viewer), viewer, threads)
  }
  const find = (index, r) => rooms(index).find((room) => room.id === r.id)
  assert.deepEqual(
    rooms(0).map((r) => r.id),
    [global.id],
  )
  assert.equal(find(1, global).canSend, false)
  run = move(run, courier.id, center(garage)).next
  assert.ok(find(0, local) && find(0, chat).canSend)
  assert.equal(run.zones[2].active, false)
  assert.ok(!find(0, closed))
  run = move(run, agent.id, center(fire)).next
  assert.equal(find(1, chat).canSend, false)
  assert.equal(find(1, chat).messages[0].name, 'Courier')
  assert.ok(find(1, after))
  run.rules[0].chatDirection = 'both'
  assert.ok(find(1, chat).canSend)
  run.people[0].visibility = { scope: 'none' }
  assert.deepEqual(find(1, chat).messages, [])
  run.zones[0].visibility = { scope: 'none' }
  assert.ok(!find(1, chat))
  run = move(run, agent.id, agent.at).next
  assert.ok(find(1, after))
  assert.ok(!JSON.stringify(p).includes('Arrived.'))
  global.chatWriters = []
  assert.throws(() => validate(p), /sender/)
  global.chatWriters = [agent.id]
  after.visits = ['missing']
  assert.throws(() => validate(p))
})

test('the catalog has independent, editable Austin projects', () => {
  assert.equal(templates.length, 20)
  assert.equal(new Set(templates.map((t) => t.slug)).size, 20)
  for (const topic of topics)
    assert.equal(templates.filter((t) => t.topic === topic.name).length, 5)
  for (const t of templates) {
    const original = createTemplate(t)
    const clone = validate(
      JSON.parse(JSON.stringify(createTemplate(t, 'My own copy'))),
    )
    assert.equal(clone.name, 'My own copy')
    assert.notEqual(original.zones[0].id, clone.zones[0].id)
    assert.ok(
      clone.zones.every(
        (z) =>
          Math.abs(center(z)[0] + 97.743) < 0.01 &&
          Math.abs(center(z)[1] - 30.267) < 0.01,
      ),
    )
    assert.ok(
      clone.people.every((a) => clone.zones.every((z) => !contains(z, a.at))),
    )
    assert.ok(clone.rules.length && clone.people.length >= 2)
    const snapshot = structuredClone(original)
    const anchor = original.zones[1]
    const relocated = moveProject(original, [18.42, -33.93], anchor.id)
    assert.deepEqual(original, snapshot)
    assert.ok(Math.abs(center(relocated.zones[1])[1] + 33.93) < 1e-8)
    assert.ok(Math.abs(center(relocated.zones[1])[0] - 18.42) < 1e-8)
    assert.deepEqual(relocated.rules, original.rules)
    assert.deepEqual(relocated.chats, original.chats)
    assert.ok(relocated.people.every((a) => a.at[0] > 18 && a.at[1] < -33))
    const back = moveProject(relocated, center(anchor), anchor.id)
    back.zones.forEach((z, i) =>
      z.points.forEach((point, j) =>
        point.forEach((x, k) =>
          assert.ok(Math.abs(x - original.zones[i].points[j][k]) < 1e-8),
        ),
      ),
    )
    assert.throws(() => moveProject(original, [180, 0]), /edge/)
  }
})

for (const t of templates)
  test('template walkthrough · ' + t.title, () => {
    const now = Date.parse('2026-02-04T18:00:00Z')
    let p = simulation(createTemplate(t), now)
    for (const [actor, location, expected] of routes[t.slug]) {
      const viewer = p.people.find((a) => a.name === actor)
      const stop = p.zones.find((z) => z.name === location)
      assert.ok(
        viewer &&
          (!location || (stop?.active && visible(stop, p, viewer, now))),
        actor + ' → ' + location,
      )
      p = move(p, viewer.id, stop ? center(stop) : [-97.8, 30.1], now).next
      const player = p.people.find((a) => a.id === viewer.id)
      const view = playerView(p, player, now)
      checkStep(
        assert,
        {
          zones: view.zones,
          score: player.score,
          items: availableItems(p, player, now),
          chats: simulationRooms(view, player, {}),
        },
        expected,
      )
    }
    if (t.slug === 'lunch-drop') {
      assert.ok(availableItems(p, p.people[0], now).length)
      assert.equal(availableItems(p, p.people[0], now + 7200000).length, 0)
    }
    if (t.slug === 'shift-handover') {
      const check = (time) =>
        simulationRooms(playerView(p, p.people[0], time), p.people[0], {})
          .length
      assert.equal(check(now), 0)
      assert.equal(check(now + 5.75 * 3600000), 1)
      assert.equal(check(now + 6.5 * 3600000), 0)
    }
  })

test('film routes respect individual scores, timers and handoff rules', () => {
  const endings = {
    'cipher-trail': 75,
    'color-relay': 35,
    'split-signal': 40,
    'flag-run': 60,
    'mural-bingo': 40,
    'sponsor-sprint': 55,
  }
  assert.deepEqual(
    Object.keys(walkthroughs),
    templates.map((t) => t.slug).filter((slug) => slug !== 'coffee-passport'),
  )
  for (const slug of Object.keys(walkthroughs)) {
    const film = walkthrough(slug)
    const { beats } = film
    assert.ok(beats[film.cover])
    assert.equal(beats.at(-1).after.person.score, endings[slug] || 0, slug)
    for (const beat of beats) {
      assert.match(beat.shots, /^[WMP]+$/)
      assert.ok(beat.entry >= 0)
      assert.ok(beat.after.person.visited.includes(beat.zone.id))
      assert.equal(
        beat.after.person.visited
          .filter((id) => !beat.before.person.visited.includes(id))
          .some((id) => id !== beat.zone.id),
        false,
        slug,
      )
    }
    if (slug === 'shift-handover') {
      assert.deepEqual(
        beats.map((b) => b.after.rooms.length),
        [0, 1, 1, 1, 0],
      )
      assert.match(beats[3].after.notes[0].note, /Night shift/)
    }
    if (slug === 'lunch-drop')
      assert.deepEqual(
        beats.map((b) => b.after.notes.length),
        [1, 1, 0],
      )
    if (slug === 'parcel-relay')
      assert.equal(beats.at(-1).after.view.zones.at(-1).vars.parcel, 'BOX-42')
    if (slug === 'exhibit-transfer') {
      assert.equal(beats[0].after.view.zones[1].active, false)
      assert.equal(beats[0].departure.view.zones[1].active, true)
    }
  }
})

test('a shared checklist is specific to the role, geofence and current run', () => {
  const p = demo(),
    [a, b] = p.people,
    z = p.zones[0]
  z.checklist = {
    title: 'Delivery',
    rows: [
      { id: 'auto', label: 'Arrived', quantity: 1, onEntry: a.id },
      { id: 'milk', label: 'Milk', quantity: 4, onEntry: '' },
    ],
  }
  const design = JSON.stringify(p)
  let sim = simulation(validate(JSON.parse(design)))
  const enter = (person) => {
    sim = move(sim, person.id, center(z)).next
  }
  const list = (person) => {
    const viewer = sim.people.find((w) => w.id === person.id)
    return previewLists(playerView(sim, viewer), viewer)[0]
  }
  assert.equal(list(a), undefined)
  assert.throws(() =>
    changePreview(sim, b.id, z.id, {
      kind: 'set',
      id: 'milk',
      checked: true,
      version: 0,
    }),
  )
  enter(b)
  assert.equal(list(b).rows[0].checked, false)
  enter(a)
  assert.deepEqual(
    list(b).rows.map((r) => r.checked),
    [true, false],
  )
  sim = changePreview(sim, b.id, z.id, {
    kind: 'set',
    id: 'auto',
    checked: false,
    version: 1,
  })
  sim = changePreview(sim, b.id, z.id, {
    kind: 'set',
    id: 'milk',
    checked: true,
    version: 0,
  })
  sim = changePreview(sim, a.id, z.id, {
    kind: 'add',
    id: 'tea',
    label: 'Tea',
    quantity: 10,
    checked: true,
  })
  enter(a)
  assert.deepEqual(
    list(b).rows.map((r) => r.checked),
    [false, true, true],
  )
  sim = move(sim, a.id, a.at).next
  assert.equal(list(a), undefined)
  enter(a)
  assert.deepEqual(
    list(a).rows.map((r) => r.checked),
    [true, true, true],
  )
  assert.equal(JSON.stringify(p), design)
  assert.equal(simulation(p).checklistState[z.id].length, 2)
  z.checklist.audience = [a.id]
  sim = simulation(p)
  enter(b)
  assert.equal(list(b), undefined)
  z.checklist.rows[0].onEntry = b.id
  assert.throws(() => validate(p), /automatic check-in/)
  z.checklist.rows[0].onEntry = 'deleted'
  assert.throws(() => validate(p), /participant/)
  z.checklist.rows[0].onEntry = ''
  z.checklist.rows[0].quantity = 0
  assert.throws(() => validate(p), /quantity/)
})
