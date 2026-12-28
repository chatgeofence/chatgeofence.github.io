import { validateList, startLists, arrive } from './checklists.js'
import { checkAppearance } from './appearance.js'
import inside from '@turf/boolean-point-in-polygon'
import { visible, checkVisibility, playerView } from './visibility.js'
import kinks from '@turf/kinks'

export const palette = [
  '#008477',
  '#7350ce',
  '#d96a12',
  '#2775ce',
  '#cb457a',
  '#657c22',
]
export const actions = {
  activate: 'Activate zone',
  deactivate: 'Deactivate zone',
  message: 'Show message',
  chat: 'Chat between zones',
  copy: 'Copy variable',
}
export const uid = () => crypto.randomUUID()
export const blank = (name) => ({
  version: 1,
  name,
  zones: [],
  people: [],
  rules: [],
})
export const center = (z) =>
  [0, 1].map((i) => z.points.reduce((s, p) => s + p[i], 0) / z.points.length)
const polygon = (pts) => ({ type: 'Polygon', coordinates: [[...pts, pts[0]]] })
export const contains = (zone, pt) => inside(pt, polygon(zone.points))
export function checkShape(pts) {
  if (
    !Array.isArray(pts) ||
    pts.length < 3 ||
    pts.length > 500 ||
    !pts.every(point)
  )
    throw Error('Use 3–500 valid corners.')
  const [x, y] = pts[0]
  const area = pts.reduce((total, [a, b], i) => {
    const [c, d] = pts[(i + 1) % pts.length]
    return total + (a - x) * (d - y) - (c - x) * (b - y)
  }, 0)
  if (
    Math.abs(area) < 1e-12 ||
    new Set(pts.map(String)).size !== pts.length ||
    kinks(polygon(pts)).features.length
  )
    throw Error('Draw a boundary without crossings or repeated corners.')
}
const point = (p) =>
  Array.isArray(p) &&
  p.length === 2 &&
  p.every(Number.isFinite) &&
  Math.abs(p[0]) <= 180 &&
  Math.abs(p[1]) <= 85
const str = (v) => typeof v === 'string' && v.length <= 500
const key = (v) =>
  str(v) &&
  /^[a-zA-Z0-9_-]{1,64}$/.test(v) &&
  !Object.hasOwn(Object.prototype, v)
const requireValid = (ok) => {
  if (!ok)
    throw Error(
      'Invalid project. Check the names, locations and rule settings.',
    )
}
export const fileTypes = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  txt: 'text/plain',
  pdf: 'application/pdf',
  mp3: 'audio/mpeg',
}
export function attachmentType(name) {
  if (
    typeof name !== 'string' ||
    name.length > 120 ||
    /[\\/:*?"<>|\x00-\x1f\u202a-\u202e\u2066-\u2069]/.test(name)
  )
    return
  const ext = name.match(/^.+\.([a-z0-9]+)$/i)?.[1]?.toLowerCase()
  if (Object.hasOwn(fileTypes, ext)) return fileTypes[ext]
}
export function safeLink(value) {
  if (!str(value) || !/^https:\/\/[^\s\\]+$/.test(value)) return false
  try {
    const url = new URL(value)
    return !url.username && !url.password && !!url.hostname
  } catch {
    return false
  }
}
export function checkItem(i, p, zoneId) {
  checkVisibility(i, p)
  const validList = (list, options) =>
    Array.isArray(list) &&
    list.length === new Set(list).size &&
    list.every((id) => id !== zoneId && options.some((x) => x.id === id))
  if (
    !key(i?.id) ||
    !str(i.note) ||
    !(i.link === '' || safeLink(i.link)) ||
    !Number.isInteger(i.points) ||
    i.points < 0 ||
    i.points > 9999
  )
    throw Error('Check the note, HTTPS link and points.')
  if (!validList(i.audience, p.people) || !validList(i.visits, p.zones))
    throw Error('Check the participants and required visits for this item.')
  if (
    i.file != null &&
    (!attachmentType(i.file.name) ||
      typeof i.file.id !== 'string' ||
      !/^[a-f0-9-]{36}$/.test(i.file.id) ||
      !Number.isInteger(i.file.size) ||
      i.file.size < 1 ||
      i.file.size >= 500000)
  )
    throw Error('Choose a supported file smaller than 500 KB.')
  if (!i.note.trim() && !i.link && !i.file)
    throw Error('Add a note, link or file.')
}

export function validate(p) {
  requireValid(
    p?.version === 1 &&
      str(p.name) &&
      p.name.trim() &&
      [p.zones, p.people, p.rules].every(
        (a) => Array.isArray(a) && a.length <= 250,
      ),
  )
  checkAppearance(p.appearance)
  if (p.chats !== undefined)
    requireValid(Array.isArray(p.chats) && p.chats.length <= 250)
  const ids = new Set()
  for (const e of [...p.zones, ...p.people, ...p.rules, ...(p.chats || [])]) {
    requireValid(key(e.id) && !ids.has(e.id))
    checkVisibility(e, p)
    ids.add(e.id)
  }
  for (const e of [...p.people, ...p.zones]) {
    requireValid(
      str(e.name) &&
        e.name.trim() &&
        e.vars &&
        typeof e.vars === 'object' &&
        !Array.isArray(e.vars) &&
        Object.entries(e.vars).every(([k, v]) => key(k) && str(v)),
    )
  }
  let itemCount = 0,
    rowCount = 0
  for (const z of p.zones) {
    if (z.checklist !== undefined) {
      validateList(z.checklist, p)
      rowCount += z.checklist.rows.length
      if (rowCount > 250)
        throw Error('Use up to 250 checklist rows per project.')
    }
    if (z.items !== undefined) {
      if (!Array.isArray(z.items) || z.items.length > 25)
        throw Error('Use up to 25 items per geofence.')
      for (const i of z.items) {
        checkItem(i, p, z.id)
        requireValid(!ids.has(i.id))
        ids.add(i.id)
        if (++itemCount > 250) throw Error('Use up to 250 items per project.')
      }
    }
    checkShape(z.points)
    requireValid(
      palette.includes(z.color) &&
        typeof z.active === 'boolean' &&
        pointLayout(z.layout),
    )
  }
  for (const a of p.people) requireValid(point(a.at) && str(a.team))
  const find = (id) => p.zones.find((z) => z.id === id)
  for (const r of p.rules) {
    requireValid(
      find(r.from) &&
        find(r.to) &&
        r.from !== r.to &&
        ['enter', 'exit'].includes(r.on) &&
        Object.hasOwn(actions, r.action) &&
        [r.team, r.text, r.read, r.write].every(str),
    )
    if (r.requires !== undefined)
      requireValid(
        str(r.requires) && (!r.requires || (key(r.requires) && str(r.equals))),
      )
    if (r.action === 'chat') {
      requireValid(r.chatScope === undefined || r.chatScope === 'pair')
      checkChat(r, p)
    }
    if (r.action === 'copy')
      requireValid(Object.hasOwn(find(r.from).vars, r.read) && key(r.write))
    if (r.action === 'message') requireValid(r.text.trim())
  }
  for (const r of p.chats || []) {
    requireValid(
      r.action === 'chat' &&
        str(r.team) &&
        !r.requires &&
        (r.chatScope === 'map' || (r.chatScope === 'zone' && find(r.from))),
    )
    checkChat(r, p)
  }
  return p
}
function checkChat(r, p) {
  requireValid(
    ['both', 'forward'].includes(r.chatDirection ?? 'both') &&
      (r.chatGuide === undefined || str(r.chatGuide)) &&
      (r.chatTitle === undefined || str(r.chatTitle)),
  )
  if (
    r.chatWriters !== undefined &&
    (!Array.isArray(r.chatWriters) ||
      !r.chatWriters.length ||
      new Set(r.chatWriters).size !== r.chatWriters.length ||
      !r.chatWriters.every((id) => p.people.some((a) => a.id === id)))
  )
    throw Error('Choose at least one sender or allow all eligible players.')
  if (r.visits !== undefined)
    requireValid(
      Array.isArray(r.visits) &&
        new Set(r.visits).size === r.visits.length &&
        r.visits.every((id) => p.zones.some((z) => z.id === id)),
    )
}
function pointLayout(v) {
  return (
    v === undefined ||
    (Array.isArray(v) &&
      v.length === 2 &&
      v.every((n) => Number.isFinite(n) && Math.abs(n) < 100000))
  )
}
export function zone(name, points, color) {
  return { id: uid(), name, points, color, active: true, vars: {} }
}
export function rule(from, to) {
  return {
    id: uid(),
    from,
    to,
    on: 'enter',
    team: '',
    action: 'activate',
    text: '',
    read: '',
    write: '',
  }
}
export function demo() {
  const p = blank('The Cutout')
  const shape = (x, y, w, h) =>
    [
      [-0.91, -0.53],
      [-0.61, 0.77],
      [0.45, 1],
      [0.99, 0.26],
      [0.67, -0.89],
      [-0.28, -1],
    ].map(([a, b]) => [x + a * w, y + b * h])
  const a = zone(
    'Garage',
    shape(-97.744208, 30.267773, 0.00083, 0.00064),
    palette[0],
  )
  const b = zone(
    'Firehouse',
    shape(-97.741063, 30.268165, 0.00084, 0.00065),
    palette[1],
  )
  const c = zone(
    'Cedar Door',
    shape(-97.74253, 30.264074, 0.00093, 0.00066),
    palette[2],
  )
  a.vars.code = 'RAVEN'
  c.active = false
  p.zones = [a, b, c]
  p.people = [
    {
      id: uid(),
      name: 'Courier',
      team: 'Red',
      at: [-97.7451, 30.2659],
      vars: {},
    },
    {
      id: uid(),
      name: 'Agent',
      team: 'Blue',
      at: [-97.74011, 30.26608],
      vars: {},
    },
  ]
  p.rules = [
    { ...rule(a.id, b.id), action: 'copy', read: 'code', write: 'code' },
    { ...rule(b.id, c.id), requires: 'code', equals: 'RAVEN' },
  ]
  return p
}

export function availableItems(p, person, instant = Date.now()) {
  const { visited = [] } = person
  return p.zones
    .filter(
      (z) =>
        z.active && visible(z, p, person, instant) && contains(z, person.at),
    )
    .flatMap((z) =>
      (z.items || [])
        .filter(
          (i) =>
            visible(i, p, person, instant) &&
            i.visits.every((id) => visited.includes(id)),
        )
        .map((i) => ({ ...i, zone: z.id })),
    )
}

function collect(p, instant) {
  for (const person of p.people) {
    const here = p.zones
      .filter(
        (z) =>
          z.active && visible(z, p, person, instant) && contains(z, person.at),
      )
      .map((z) => z.id)
    arrive(p, person, here, instant)
    person.visited = [...new Set([...(person.visited || []), ...here])]
    person.awarded ??= []
    person.score ??= 0
    for (const i of availableItems(p, person, instant)) {
      if (i.points && !person.awarded.includes(i.id)) {
        person.awarded.push(i.id)
        person.score += i.points
      }
    }
  }
  return p
}

export function simulation(project, instant = Date.now()) {
  const p = structuredClone(project)
  startLists(p)
  p.people = p.people.map((a) => ({
    ...a,
    openLists: [],
    visited: [],
    awarded: [],
    score: 0,
  }))
  return collect(p, instant)
}
export function tick(p, instant) {
  return collect(structuredClone(p), instant)
}
export function activityFor(view, events) {
  const ids = new Set(
    [...view.zones, ...view.people, ...view.rules].map((e) => e.id),
  )
  return events
    .filter(
      (e) =>
        ids.has(e.actor) && ids.has(e.zone) && (!e.rule || ids.has(e.rule)),
    )
    .map((e) => e.text)
}

// The simulation runs on a disposable copy. A move is a single GPS sample.
export function move(p, id, at, instant = Date.now()) {
  const person = p.people.find((a) => a.id === id)
  const next = structuredClone(p),
    events = []
  next.people.find((a) => a.id === id).at = at
  for (const z of p.zones) {
    if (
      !visible(z, p, person, instant) ||
      !z.active ||
      contains(z, at) === contains(z, person.at)
    )
      continue
    const on = contains(z, at) ? 'enter' : 'exit'
    events.push({
      actor: id,
      zone: z.id,
      text: person.name + (on === 'enter' ? ' entered ' : ' left ') + z.name,
    })
    for (const r of p.rules.filter(
      (r) =>
        r.action !== 'chat' &&
        visible(r, p, person, instant) &&
        r.from === z.id &&
        r.on === on &&
        (!r.team || r.team === person.team),
    )) {
      if (r.requires && z.vars[r.requires] !== r.equals) continue
      const record = (text) =>
        events.push({ actor: id, zone: z.id, rule: r.id, text })
      const dest = next.zones.find((d) => d.id === r.to)
      if (r.action === 'copy') {
        dest.vars[r.write] = z.vars[r.read]
        record(dest.name + ' · ' + r.write + ' = ' + dest.vars[r.write])
      } else if (r.action === 'message') record(dest.name + ' · ' + r.text)
      else {
        dest.active = r.action === 'activate'
        record(dest.name + (dest.active ? ' activated' : ' deactivated'))
      }
    }
  }
  const view = playerView(
    next,
    next.people.find((a) => a.id === id),
    instant,
  )
  return {
    next: collect(next, instant),
    events,
    log: activityFor(view, events),
  }
}

export const twoWay = (r) =>
  r.action === 'chat' && r.chatDirection !== 'forward'
export function ruleLabel(r) {
  if (r.action === 'chat')
    return (
      (twoWay(r) ? 'Two-way chat' : 'One-way chat') +
      (r.chatTitle?.trim() ? ' · ' + r.chatTitle.trim() : '')
    )
  return (r.on === 'enter' ? 'On entry' : 'On exit') + ' · ' + actions[r.action]
}

// The view already applies the audience, team, variables, active endpoints
// and schedule. Conversations stay outside the saved project.
export function simulationRooms(view, viewer, threads) {
  const present = new Set(
    view.zones.filter((z) => contains(z, viewer.at)).map((z) => z.id),
  )
  const peers = new Map(view.people.map((a) => [a.id, a.name]))
  return [...view.chats, ...view.rules.filter((r) => r.action === 'chat')]
    .filter(
      (r) =>
        r.chatScope === 'map' ||
        present.has(r.from) ||
        ((r.chatScope || 'pair') === 'pair' && present.has(r.to)),
    )
    .map((r) => {
      const origin =
        r.chatScope === 'map' ? null : present.has(r.from) ? r.from : r.to
      const messages = (threads[r.id] || [])
        .filter((m) => peers.has(m.actor))
        .map((m) => ({
          ...m,
          name: peers.get(m.actor),
          mine: m.actor === viewer.id,
        }))
      return {
        id: r.id,
        from: r.from,
        to: r.to,
        origin,
        both: twoWay(r),
        scope: r.chatScope || 'pair',
        title: r.chatTitle || '',
        canSend:
          (!origin || origin === r.from || twoWay(r)) &&
          (!r.chatWriters || r.chatWriters.includes(viewer.id)),
        guide: r.chatGuide || '',
        messages,
        last: messages.at(-1)?.id || null,
      }
    })
}
