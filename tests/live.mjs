// Opt-in integration test. Use two disposable Studio users on the linked project.
import { createClient } from '@supabase/supabase-js'
import {
  endpoint,
  publicKey,
  result,
  usernameAddress,
} from '../studio/cloud.js'
import { demo } from '../studio/model.js'
import { defaults } from '../studio/appearance.js'
import assert from 'node:assert/strict'
const fresh = () =>
  createClient(endpoint, publicKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
const a = fresh(),
  b = fresh(),
  guest = fresh(),
  p = demo()
for (const c of [a, b]) {
  const email = usernameAddress('qa' + crypto.randomUUID().slice(0, 15)),
    password = crypto.randomUUID()
  const d = await result(c.auth.signUp({ email, password }))
  console.log('Created test user for cleanup', d.user.id, email)
  assert.ok(d.session)
  await c.auth.signOut()
  assert.ok(
    (await result(c.auth.signInWithPassword({ email, password }))).session,
  )
}
const storage = (client) => client.storage.from('zone-items')
const attachmentId = crypto.randomUUID()
const owner = (await a.auth.getUser()).data.user.id
const path = owner + '/' + attachmentId
const upload = (c, bytes) =>
  storage(c).upload(path, new Uint8Array(bytes), {
    contentType: 'text/plain',
    metadata: { filename: 'clue.txt' },
  })
assert.ok((await upload(b, 20)).error)
assert.ok((await upload(a, 500000)).error)
await result(upload(a, 499999))
try {
  assert.deepEqual(await result(a.rpc('item_files')), [
    { id: attachmentId, name: 'clue.txt', size: 499999 },
  ])
  assert.deepEqual(await result(b.rpc('item_files')), [])
  assert.ok((await guest.rpc('item_files')).error)
  assert.ok((await storage(b).download(path)).error)
  assert.ok((await storage(guest).download(path)).error)
  assert.equal((await result(storage(a).download(path))).size, 499999)
  const item = {
    id: crypto.randomUUID(),
    note: 'Only for Courier',
    link: 'https://example.org/',
    file: { id: attachmentId, name: 'clue.txt', size: 499999 },
    audience: [p.people[0].id],
    visits: [p.zones[0].id],
    points: 17,
  }
  p.zones[1].items = [item]
  assert.ok((await b.rpc('walk_start', { project: p })).error)
  const invalid = {
    ...p,
    appearance: { ...defaults, logo: 'https://example.org/logo.png' },
  }
  assert.ok((await a.from('projects').insert({ definition: invalid })).error)
  assert.ok((await a.rpc('walk_start', { project: invalid })).error)
  p.appearance = { ...defaults, title: 'Secret Path', font: 'bitter', size: 34 }
  const copy = await result(
    a
      .from('projects')
      .insert({ definition: p })
      .select('id,definition')
      .single(),
  )
  assert.deepEqual(copy.definition, p)
  assert.deepEqual(
    await result(b.from('projects').select('*').eq('id', copy.id)),
    [],
  )
  assert.deepEqual(
    await result(b.from('projects').delete().eq('id', copy.id).select('id')),
    [],
  )
  assert.ok((await guest.from('projects').select('*')).error)
  assert.ok((await guest.rpc('walk_start', { project: p })).error)
  const run = await result(a.rpc('walk_start', { project: p }))
  const [walk] = await result(a.rpc('walk_list'))
  assert.equal(walk.id, run)
  assert.deepEqual(await result(b.rpc('walk_list')), [])
  await result(b.rpc('walk_end', { run_id: run }))
  const [agent, courier] = walk.roles
  const intro = await result(guest.rpc('walk_step', { ticket: courier.invite }))
  assert.deepEqual(intro.appearance, p.appearance)
  assert.equal(intro.name, p.name)
  const step = (actor, ids = null) =>
    result(guest.rpc('walk_step', { ticket: actor.invite, inside_ids: ids }))
  const [g, f] = p.zones
  const download = (actor) =>
    fetch(endpoint + '/functions/v1/zone-file', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        apikey: publicKey,
        Origin: 'https://geofence.chat',
      },
      body: JSON.stringify({ ticket: actor.invite, item_id: item.id }),
    })
  const note = (actor) =>
    result(
      guest.rpc('leave_note', {
        ticket: actor.invite,
        place: f.id,
        message: 'See the bench',
        url: 'https://example.org/',
        recipients: [p.people[1].id],
        required_visits: [],
      }),
    )
  assert.ok(
    (await guest.rpc('walk_file', { ticket: courier.invite, item_id: item.id }))
      .error,
  )
  await assert.rejects(note(courier))
  const blocked = await step(courier, [f.id])
  assert.deepEqual(blocked.items, [])
  assert.equal(blocked.score, 0)
  assert.equal(blocked.appearance, undefined)
  assert.equal((await download(courier)).status, 403)
  await step(courier, [])
  const early = await step(agent, [f.id])
  assert.equal(early.zones[2].active, false)
  assert.deepEqual(
    await result(
      guest.rpc('walk_step', { ticket: agent.invite, known: early.revision }),
    ),
    { unchanged: true },
  )
  assert.ok(!JSON.stringify(early).includes('RAVEN'))
  await step(agent, [])
  const first = await step(courier, [g.id])
  assert.deepEqual((await step(courier, [g.id])).activity, first.activity)
  assert.match(first.activity.join(' '), /RAVEN/)
  assert.equal((await step(agent, [f.id])).zones[2].active, true)
  assert.equal((await step(courier)).zones[2].active, true)
  const [arrival, retry] = await Promise.all([
    step(courier, [f.id]),
    step(courier, [f.id]),
  ])
  assert.equal(retry.score, 17)
  assert.equal(arrival.score, 17)
  assert.equal(arrival.items[0].note, item.note)
  assert.equal(arrival.items[0].file.name, 'clue.txt')
  assert.ok(!JSON.stringify(arrival).includes(attachmentId))
  assert.ok(!JSON.stringify(arrival.activity).includes(item.note))
  const bytes = await download(courier)
  assert.equal(bytes.status, 200)
  assert.equal((await bytes.arrayBuffer()).byteLength, 499999)
  assert.deepEqual((await step(courier)).items, [])
  await note(courier)
  assert.equal((await step(courier, [f.id])).items.length, 1)
  await step(agent, [g.id])
  const other = await step(agent, [f.id])
  assert.equal(other.items.length, 1)
  assert.equal(other.items[0].note, 'See the bench')
  assert.ok(!JSON.stringify(other).includes(item.note))
  assert.equal(other.score, 0)
  assert.equal((await download(agent)).status, 403)
  assert.deepEqual((await step(courier, [])).items, [])
  assert.equal((await download(courier)).status, 403)
  assert.equal((await step(courier, [f.id])).score, 17)
  await result(a.rpc('walk_end', { run_id: run }))
  await assert.rejects(step(agent))
  assert.equal((await download(courier)).status, 403)
  await assert.rejects(note(courier))
  // A second walk uses the same attachment but hides both the zone and one
  // role from Agent. Check entire responses, including activity and peers.
  const [ownerRole, otherRole] = p.people
  const active = {
    zone: 'UTC',
    repeat: 'once',
    start: '2020-01-01T00:00',
    end: '',
    alert: true,
  }
  const future = { ...active, start: '2099-12-30T12:00' }
  ownerRole.vars.level = '11'
  ownerRole.visibility = { scope: 'none' }
  g.audience = [ownerRole.id]
  g.visibility = {
    scope: 'selected',
    schedule: active,
    condition: { source: 'player', key: 'level', op: 'gte', value: '10' },
  }
  p.zones[2].visibility = {
    condition: {
      source: 'zone',
      zone: f.id,
      key: 'code',
      op: 'is',
      value: 'RAVEN',
    },
  }
  p.rules[0].visibility = {
    line: true,
    condition: { source: 'team', op: 'is', value: 'Red' },
  }
  p.rules[1].visibility = { scope: 'none' }
  item.visibility = { schedule: active }
  f.items.push({
    ...item,
    id: crypto.randomUUID(),
    note: 'Future note',
    visits: [],
    audience: [],
    points: 80,
    visibility: { schedule: future },
  })
  delete p.appearance
  const restricted = await result(a.rpc('walk_start', { project: p }))
  const [otherLink, ownerLink] = (await result(a.rpc('walk_list')))[0].roles
  assert.equal((await step(otherLink)).appearance, undefined)
  const secret = await step(otherLink, [g.id, f.id])
  assert.equal(secret.zones.length, 1)
  assert.equal(secret.peers.length, 1)
  assert.equal(secret.peers[0].id, otherRole.id)
  assert.deepEqual(secret.rules, [])
  assert.deepEqual(secret.items, [])
  assert.ok(!JSON.stringify(secret).includes(g.id))
  const enter = await step(ownerLink, [g.id])
  assert.equal(enter.zones.length, 3)
  assert.equal(enter.rules.length, 1)
  assert.equal(enter.zones[0].alert, true)
  assert.ok(!JSON.stringify(enter).includes('level'))
  const seen = await step(ownerLink, [f.id])
  assert.equal(seen.score, 17)
  assert.equal(seen.zones[2].active, false)
  assert.equal((await download(ownerLink)).status, 200)
  await note(ownerLink)
  const post = (schedule) =>
    result(
      guest.rpc('post_walk_note', {
        ticket: ownerLink.invite,
        place: f.id,
        message: 'Scheduled note',
        url: '',
        recipients: [],
        required_visits: [],
        schedule,
      }),
    )
  await post(future)
  await assert.rejects(post({ ...active, zone: 'Fake/Missing' }))
  assert.equal((await step(ownerLink, [f.id])).items.length, 1)
  await post(active)
  assert.equal((await step(ownerLink, [f.id])).items.length, 2)
  const censored = await step(otherLink, [g.id, f.id])
  assert.equal(censored.score, 0)
  assert.deepEqual(censored.items, [])
  assert.doesNotMatch(
    JSON.stringify(censored),
    /Garage|Courier|Future note|Scheduled note|See the bench|RAVEN/,
  )
  assert.equal((await download(otherLink)).status, 403)
  await assert.rejects(
    result(
      guest.rpc('leave_note', {
        ticket: otherLink.invite,
        place: g.id,
        message: 'Invisible',
        url: '',
        recipients: [],
        required_visits: [],
      }),
    ),
  )
  await result(a.rpc('walk_end', { run_id: restricted }))
  await result(a.from('projects').delete().eq('id', copy.id))
} finally {
  await result(storage(a).remove([path]))
}
await a.auth.signOut()
await b.auth.signOut()
console.log(
  'Sign-in, private copies, isolation, items, attachments, scoring, shared rules and revocation passed',
)
