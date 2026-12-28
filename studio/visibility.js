const times = new Map()
const wallClock = (zone) => {
  if (!times.has(zone)) {
    if (times.size >= 64) times.clear()
    times.set(
      zone,
      new Intl.DateTimeFormat('en-CA', {
        timeZone: zone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23',
      }),
    )
  }
  return times.get(zone)
}
export function localStamp(
  instant,
  zone = Intl.DateTimeFormat().resolvedOptions().timeZone,
) {
  const d = Object.fromEntries(
    wallClock(zone)
      .formatToParts(instant)
      .map(({ type, value }) => [type, value]),
  )
  return d.year + '-' + d.month + '-' + d.day + 'T' + d.hour + ':' + d.minute
}
export const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
export function scheduled(s, instant = Date.now()) {
  if (!s) return true
  const stamp = localStamp(instant, s.zone)
  if ((s.start && stamp < s.start) || (s.end && stamp >= s.end)) return false
  if (s.repeat === 'once') return true
  const time = stamp.slice(11)
  const overnight = s.from > s.until
  if (
    overnight
      ? time >= s.until && time < s.from
      : time < s.from || time >= s.until
  )
    return false
  const weekday = new Date(stamp.slice(0, 10) + 'T00:00Z').getUTCDay()
  return (
    s.repeat === 'daily' ||
    s.days.includes((weekday + (overnight && time < s.until ? 6 : 0)) % 7)
  )
}
const validTime = (v) =>
  typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v)
function validStamp(s) {
  if (!s) return s === ''
  return (
    typeof s === 'string' &&
    /^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(s) &&
    validTime(s.slice(11)) &&
    Number.isFinite(Date.parse(s + 'Z')) &&
    new Date(s + 'Z').toISOString().slice(0, 16) === s
  )
}
export function checkSchedule(s) {
  if (s === undefined) return
  if (
    !s ||
    typeof s.zone !== 'string' ||
    s.zone.length > 80 ||
    !s.zone ||
    !['once', 'daily', 'weekly'].includes(s.repeat) ||
    !validStamp(s.start) ||
    !validStamp(s.end) ||
    typeof s.alert !== 'boolean'
  )
    throw Error('Check the visibility schedule.')
  try {
    wallClock(s.zone)
  } catch {
    throw Error('Choose a valid time zone.')
  }
  if (s.start && s.end && s.start >= s.end)
    throw Error('Choose an end after the start.')
  if (s.repeat === 'once') {
    if (!s.start && !s.end) throw Error('Set a start, an end or both.')
  } else {
    if (!validTime(s.from) || !validTime(s.until) || s.from === s.until)
      throw Error('Choose different opening and closing times.')
    if (
      s.repeat === 'weekly' &&
      (!Array.isArray(s.days) ||
        !s.days.length ||
        s.days.length > 7 ||
        s.days.some((d) => !Number.isInteger(d) || d < 0 || d > 6))
    )
      throw Error('Choose at least one weekday.')
  }
}
export function checkVisibility(e, p) {
  const v = e.visibility
  if (
    e.audience !== undefined &&
    (!Array.isArray(e.audience) ||
      new Set(e.audience).size !== e.audience.length ||
      e.audience.some((id) => !p.people.some((a) => a.id === id)))
  )
    throw Error('Check the participants selected for visibility.')
  if (v === undefined) return
  if (
    !v ||
    typeof v !== 'object' ||
    Array.isArray(v) ||
    (v.scope !== undefined && !['all', 'selected', 'none'].includes(v.scope)) ||
    (v.line !== undefined && typeof v.line !== 'boolean')
  )
    throw Error('Check the visibility settings.')
  if (v.scope === 'selected' && !e.audience?.length)
    throw Error('Choose at least one participant or select Everyone.')
  const c = v.condition
  if (c !== undefined) {
    if (
      !c ||
      !['player', 'team', 'zone'].includes(c.source) ||
      !['is', 'not', 'set', 'gte', 'lte'].includes(c.op) ||
      (c.source === 'zone' && !p.zones.some((z) => z.id === c.zone)) ||
      (c.source !== 'team' &&
        (typeof c.key !== 'string' ||
          !/^[A-Za-z0-9_-]{1,64}$/.test(c.key) ||
          c.key in Object.prototype)) ||
      typeof c.value !== 'string' ||
      c.value.length > 500
    )
      throw Error('Check the visibility variable and its value.')
    if (['gte', 'lte'].includes(c.op) && !numeric(c.value))
      throw Error('Use a number for this comparison.')
  }
  checkSchedule(v.schedule)
}
const numeric = (x) =>
  typeof x === 'string' && /^-?\d{1,15}(\.\d{1,8})?$/.test(x)
// Compare exact fixed-point values, including large decimals, as in Postgres.
function decimal(value) {
  const [whole, fraction = ''] = value.split('.')
  return BigInt(whole + fraction.padEnd(8, '0'))
}
export function visible(e, p, viewer, instant = Date.now()) {
  if (e === viewer || e.id === viewer.id) return true
  const v = e.visibility || {}
  if (
    v.scope === 'none' ||
    ((v.scope === 'selected' || e.audience?.length) &&
      !e.audience?.includes(viewer.id))
  )
    return false
  if (!scheduled(v.schedule, instant)) return false
  const c = v.condition
  if (!c) return true
  const source =
    c.source === 'zone' ? p.zones.find((z) => z.id === c.zone) : viewer
  const value = c.source === 'team' ? viewer.team : source?.vars?.[c.key]
  if (typeof value !== 'string') return false
  if (c.op === 'set') return value !== ''
  if (c.op === 'is') return value === c.value
  if (c.op === 'not') return value !== c.value
  if (!numeric(value) || !numeric(c.value)) return false
  return c.op === 'gte'
    ? decimal(value) >= decimal(c.value)
    : decimal(value) <= decimal(c.value)
}
export function playerView(p, viewer, instant = Date.now()) {
  const shows = (e) => visible(e, p, viewer, instant)
  const zones = p.zones.filter(shows),
    ids = new Set(zones.map((z) => z.id))
  function chatAllowed(r) {
    return (
      (!r.team || r.team === viewer.team) &&
      (!r.visits || r.visits.every((id) => viewer.visited?.includes(id)))
    )
  }
  function allowed(r) {
    if (!ids.has(r.from) || !ids.has(r.to) || !shows(r)) return false
    if (r.action !== 'chat') return true
    const source = zones.find((z) => z.id === r.from)
    return (
      source.active &&
      zones.find((z) => z.id === r.to).active &&
      chatAllowed(r) &&
      (!r.requires || source.vars[r.requires] === r.equals)
    )
  }
  return {
    ...p,
    zones,
    people: p.people.filter(shows),
    rules: p.rules.filter(allowed),
    chats: (p.chats || []).filter(
      (r) =>
        shows(r) &&
        chatAllowed(r) &&
        (r.chatScope === 'map' ||
          zones.some((z) => z.id === r.from && z.active)),
    ),
  }
}
export function refersTo(e, id) {
  return (
    e.audience?.includes(id) ||
    e.visibility?.condition?.zone === id ||
    (e.action === 'chat' &&
      (e.chatWriters?.includes(id) ||
        e.visits?.includes(id) ||
        (e.chatScope === 'zone' && e.from === id)))
  )
}
export function configured(e) {
  const v = e.visibility
  return !!(
    e.audience?.length ||
    v?.scope === 'none' ||
    v?.condition ||
    v?.schedule ||
    v?.line
  )
}
export function allEntities(p) {
  return [
    ...p.zones,
    ...p.people,
    ...p.rules,
    ...(p.chats || []),
    ...p.zones.flatMap((z) => z.items || []),
    ...p.zones.flatMap((z) => (z.checklist ? [z.checklist] : [])),
  ]
}
