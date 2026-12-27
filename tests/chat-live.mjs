// Uses a disposable Studio account on the linked project, like tests/live.mjs.
import assert from 'node:assert/strict'
import { createClient } from '@supabase/supabase-js'
import {
  endpoint,
  publicKey,
  result,
  usernameAddress,
} from '../studio/cloud.js'
import { demo, rule, uid, validate } from '../studio/model.js'

const fresh = () =>
  createClient(endpoint, publicKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
const host = fresh(),
  guest = fresh()
const email = usernameAddress('qa' + uid().slice(0, 15))
const login = await result(host.auth.signUp({ email, password: uid() }))
console.log('Temporary account for cleanup', login.user.id, email)
assert.ok(login.session)
const p = demo()
const [garage, fire, locked] = p.zones,
  [courier, agent] = p.people
const pair = (patch) => ({
  ...rule(garage.id, fire.id),
  action: 'chat',
  ...patch,
})
const single = (scope, patch = {}) => ({
  ...rule(scope === 'zone' ? garage.id : '', ''),
  action: 'chat',
  chatScope: scope,
  ...patch,
})
const open = pair({ chatTitle: 'Route', chatGuide: 'Trade clues.' })
const one = pair({ chatDirection: 'forward', visibility: { line: true } })
const gated = pair({ requires: 'code', equals: 'not set' })
const red = pair({ team: 'Red' })
const inactive = pair({ to: locked.id })
p.rules = [open, one, gated, red, inactive]
const all = single('map')
const secret = single('zone', { audience: [courier.id] })
const announcements = single('map', { chatWriters: [agent.id] })
const level = single('map', {
  visibility: {
    condition: { source: 'player', key: 'rank', op: 'gte', value: '2' },
  },
})
courier.vars.rank = '3'
const later = single('map', { visits: [garage.id] })
const past = single('map', {
  visibility: {
    schedule: {
      zone: 'UTC',
      repeat: 'once',
      start: '',
      end: '2020-04-01T00:00',
      alert: false,
    },
  },
})
const privateArea = single('zone')
p.chats = [all, secret, announcements, level, later, past, privateArea]
validate(p)
const run = await result(host.rpc('walk_start', { project: p }))
try {
  const [walk] = await result(host.rpc('walk_list'))
  const [b, a] = walk.roles.map((role) => role.invite)
  const step = (ticket, inside_ids = null, known = null) =>
    result(guest.rpc('walk_step', { ticket, inside_ids, known }))
  const chat = (ticket, room, body = null, request_id = uid()) =>
    result(
      guest.rpc('walk_chat', { ticket, room_id: room.id, body, request_id }),
    )
  const find = (data, room) => data.chats.find((c) => c.id === room.id)
  const initial = await step(a)
  assert.ok(find(initial, all))
  assert.ok(find(initial, level))
  assert.ok(
    !find(initial, open) &&
      !find(initial, secret) &&
      !find(initial, later) &&
      !find(initial, past),
  )
  assert.ok(!find(await step(b), level))
  await assert.rejects(chat(a, past))
  await assert.rejects(chat(a, open))
  await assert.rejects(chat(a, privateArea))
  await assert.rejects(chat(a, announcements, 'Forbidden'))
  await assert.rejects(chat(a, all, '  '))
  await assert.rejects(chat(a, all, 'x'.repeat(501)))
  await chat(b, announcements, 'Meet at six')
  assert.equal((await chat(a, announcements))[0].message, 'Meet at six')
  await chat(a, all, 'Across the map')
  assert.equal((await chat(b, all))[0].origin, null)
  const here = await step(a, [garage.id])
  const there = await step(b, [fire.id])
  assert.ok(
    find(here, secret) &&
      find(here, later) &&
      find(here, open) &&
      find(here, red),
  )
  assert.ok(!find(there, red) && !find(there, gated) && !find(there, inactive))
  assert.ok(find(here, one).canSend && !find(there, one).canSend)
  assert.equal(find(there, open).guide, 'Trade clues.')
  await assert.rejects(chat(b, red))
  await assert.rejects(chat(a, gated))
  await assert.rejects(chat(b, one, 'Wrong direction'))
  await chat(a, one, 'Information')
  assert.equal((await chat(b, one))[0].message, 'Information')
  const request = uid()
  await chat(a, open, 'First clue', request)
  assert.equal((await chat(a, open, 'First clue', request)).length, 1)
  const changed = await step(b, [fire.id], there.revision)
  assert.ok(find(changed, open).last)
  assert.ok(!JSON.stringify(changed).includes('First clue'))
  const reply = await chat(b, open, 'A reply')
  assert.deepEqual(
    reply.map((m) => [m.message, m.name, m.origin, m.mine]),
    [
      ['First clue', 'Courier', garage.id, false],
      ['A reply', 'Agent', fire.id, true],
    ],
  )
  assert.equal((await chat(a, open)).length, 2)
  assert.equal((await chat(b, all)).length, 1)
  await chat(a, secret, 'Hidden')
  await assert.rejects(chat(b, secret))
  await step(b, [garage.id])
  await assert.rejects(chat(b, secret))
  assert.deepEqual(await chat(b, privateArea), [])
  await step(a, [])
  await assert.rejects(chat(a, open))
  await assert.rejects(chat(a, secret, 'No longer inside'))
  assert.ok(find(await step(a), later))
  await step(b, null)
  await assert.rejects(chat(b, open))
  assert.equal((await chat(b, all)).length, 1)
  await assert.rejects(chat(uid(), all))
  console.log(
    'Chat creation, role checks, map and local rooms, history, directed chat and pause passed',
  )
  courier.visibility = { scope: 'none' }
  const next = await result(host.rpc('walk_start', { project: p }))
  try {
    const second = (await result(host.rpc('walk_list'))).find((w) =>
      w.roles.every((r) => r.invite !== a),
    )
    const [agent2, courier2] = second.roles.map((role) => role.invite)
    assert.deepEqual(await chat(agent2, all), [])
    assert.equal((await chat(courier2, all, 'Hidden player'))[0].mine, true)
    assert.deepEqual(await chat(agent2, all), [])
    assert.equal(find(await step(agent2), all).last, null)
    assert.equal((await chat(a, all))[0].message, 'Across the map')
    console.log('Separate walks and hidden senders passed')
  } finally {
    await result(host.rpc('walk_end', { run_id: next }))
  }
  await result(host.rpc('walk_end', { run_id: run }))
  await assert.rejects(chat(a, all))
} finally {
  await result(host.rpc('walk_end', { run_id: run }))
  await host.auth.signOut()
}
