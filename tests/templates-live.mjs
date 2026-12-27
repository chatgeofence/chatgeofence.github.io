// Optional integration check against the configured Supabase project.
// Use a disposable account. Every test walk is ended immediately.
import assert from 'node:assert/strict'
import { createClient } from '@supabase/supabase-js'
import {
  endpoint,
  publicKey,
  usernameAddress,
  result,
} from '../studio/cloud.js'
import { uid } from '../studio/model.js'
import { templates, createTemplate } from '../studio/templates.js'
import { routes, checkStep } from './template-routes.js'
const client = () =>
  createClient(endpoint, publicKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
const host = client(),
  phone = client()
const email = usernameAddress('qa' + uid().slice(0, 15))
const login = await result(host.auth.signUp({ email, password: uid() }))
console.log('Temporary account for cleanup', login.user.id, email)
assert.ok(login.session)
try {
  for (const template of templates) {
    const project = createTemplate(template, 'Walk test ' + template.title)
    const run = await result(host.rpc('walk_start', { project }))
    try {
      const walk = (await result(host.rpc('walk_list'))).find(
        (w) => w.id === run,
      )
      for (const [actor, place, want] of routes[template.slug]) {
        const ticket = walk.roles.find((r) => r.name === actor).invite
        const inside_ids = place
          ? [project.zones.find((z) => z.name === place).id]
          : []
        const view = await result(
          phone.rpc('walk_step', { ticket, inside_ids, known: null }),
        )
        checkStep(assert, view, want)
      }
      console.log('Passed', template.title)
    } finally {
      await result(host.rpc('walk_end', { run_id: run }))
    }
  }
} finally {
  await host.auth.signOut()
}
