import test from 'node:test'
import assert from 'node:assert/strict'
import {
  demo,
  move,
  center,
  validate,
  checkShape,
  blank,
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
