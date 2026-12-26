// Opt-in integration test. Use two disposable Studio users on the linked project.
import { createClient } from '@supabase/supabase-js'
import {
  endpoint,
  publicKey,
  result,
  usernameAddress,
} from '../studio/cloud.js'
import { demo } from '../studio/model.js'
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
const copy = await result(
  a.from('projects').insert({ definition: p }).select('id,definition').single(),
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
const step = (actor, ids = null) =>
  result(guest.rpc('walk_step', { ticket: actor.invite, inside_ids: ids }))
const [g, f] = p.zones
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
await result(a.rpc('walk_end', { run_id: run }))
await assert.rejects(step(agent))
await result(a.from('projects').delete().eq('id', copy.id))
await a.auth.signOut()
await b.auth.signOut()
console.log(
  'Sign-in, private copies, isolation, shared rules and revocation passed',
)
