// Steps use participant and zone names so the examples stay in sync with Studio.
// A blank zone means the participant leaves the last stop.
export const routes = {
  'cipher-trail': [
    ['Scout', 'Archive', { score: 10, hidden: 'Vault' }],
    ['Scout', 'Decoder', { visible: 'Vault', score: 25 }],
    ['Scout', 'Vault', { score: 75 }],
    ['Solver', 'Vault', { score: 0 }],
  ],
  'color-relay': [
    ['Ruby', 'Start', { active: 'Red garden', hidden: 'Blue fountain' }],
    ['Ruby', 'Red garden'],
    ['Ruby', 'Finish', { score: 35 }],
    ['Azure', 'Start', { active: 'Blue fountain', hidden: 'Red garden' }],
    ['Azure', 'Blue fountain'],
    ['Azure', 'Finish', { score: 35 }],
  ],
  'split-signal': [
    ['Listener', 'Tower', { item: 'MOON', room: 'Radio' }],
    ['Reader', 'Library', { item: 'GARDEN', room: 'Radio' }],
    ['Listener', 'Moon garden', { score: 40 }],
    ['Reader', 'Moon garden', { score: 40 }],
  ],
  'flag-run': [
    ['Fox', 'Owl base', { item: 'their flag' }],
    ['Fox', 'Lookout', { score: 10 }],
    ['Fox', 'Fox base', { score: 60 }],
    ['Owl', 'Fox base'],
    ['Owl', 'Owl base', { score: 50 }],
  ],
  'mural-bingo': [
    ['Painter', 'Leaf mural'],
    ['Painter', 'Wave mural'],
    ['Painter', 'Bird mural', { room: 'Gallery club' }],
    ['Painter', 'Gallery', { score: 40 }],
  ],
  'patrol-circuit': [
    ['Walker', 'Desk', { active: 'West post' }],
    ['Walker', 'West post', { active: 'Courtyard' }],
    ['Walker', 'Courtyard', { active: 'East post' }],
    ['Walker', 'East post'],
    ['Walker', 'Desk', { item: 'All three' }],
  ],
  'visitor-escort': [
    ['Guest', 'Reception', { room: 'Welcome desk' }],
    ['Host', 'Host desk', { active: 'Meeting room' }],
    ['Guest', 'Meeting room', { item: 'sample badge' }],
  ],
  'shift-handover': [
    ['Day lead', 'Desk', { hidden: 'Night post', visible: 'Day post' }],
    ['Night lead', 'Night post', { hidden: 'Day post' }],
  ],
  'gate-drill': [
    ['Driver', 'Holding', { readOnly: 'Gate radio' }],
    ['Dispatcher', 'Control', { room: 'Gate radio' }],
    ['Dispatcher', 'Release', { active: 'Bay' }],
    ['Driver', 'Bay', { item: 'complete' }],
  ],
  'assembly-rehearsal': [
    ['North lead', 'North hall'],
    [
      'North lead',
      'Assembly',
      { item: 'North group', readOnly: 'Drill updates' },
    ],
    ['South lead', 'South hall'],
    ['South lead', 'Assembly', { item: 'South group' }],
    ['Coordinator', 'Assembly', { room: 'Drill updates' }],
  ],
  'coffee-passport': [
    ['Taster', 'Cold brew'],
    ['Taster', 'Roast bar', { room: 'Tasting notes' }],
    ['Taster', 'Rewards', { score: 40 }],
    ['Friend', 'Rewards', { score: 0 }],
  ],
  'lunch-drop': [
    ['Visitor', 'Pop-up', { item: 'Lunch counter' }],
    ['Visitor', 'Lunch counter'],
  ],
  'vip-preview': [
    ['Member', 'Welcome'],
    ['Member', 'Preview', { item: 'Member preview', room: 'First look' }],
    ['Guest', 'Welcome', { hidden: 'Preview' }],
    ['Guest', 'Showcase', { item: 'sample is ready' }],
  ],
  'sponsor-sprint': [
    ['Visitor A', 'Expo hall', { active: 'Workshop' }],
    ['Visitor A', 'Workshop'],
    ['Visitor A', 'Quiz'],
    ['Visitor A', 'Demo'],
    ['Visitor A', 'Expo hall', { score: 55 }],
  ],
  'street-team': [
    ['West rep', 'Briefing', { hidden: 'East corner', item: 'West corner' }],
    ['West rep', 'West corner', { room: 'West crew' }],
    ['East rep', 'Briefing', { hidden: 'West corner' }],
    ['East rep', 'East corner', { room: 'East crew' }],
    ['Manager', 'Booth', { room: 'Campaign updates' }],
  ],
  'tool-checkout': [
    ['Borrower', 'Tool desk'],
    ['Borrower', 'Job site', { item: 'kit label' }],
    ['Borrower', 'Tool desk', { item: 'Return checklist' }],
  ],
  'parcel-relay': [
    ['Courier A', 'Pickup'],
    ['Courier A', 'Hub', { room: 'Hub handoff' }],
    ['Courier B', 'Hub', { item: 'Check BOX-42' }],
    ['Courier B', 'Delivery', { item: 'arrival checklist' }],
  ],
  'rental-return': [
    ['Renter', 'Counter', { active: 'Return lane' }],
    ['Renter', 'Return lane', { hidden: 'Inspection' }],
    ['Inspector', 'Inspection', { active: 'Ready rack' }],
    ['Inspector', 'Ready rack', { item: 'inspected rental' }],
  ],
  'crate-sorting': [
    ['Blue carrier', 'Intake', { hidden: 'Gold bay' }],
    ['Blue carrier', 'Blue bay', { room: 'Blue bay receipt' }],
    ['Receiver', 'Blue bay', { item: 'B-12' }],
    ['Gold carrier', 'Intake'],
    ['Receiver', 'Gold bay', { item: 'G-04' }],
  ],
  'exhibit-transfer': [
    ['Packer', 'Packing'],
    ['Packer', '', { active: 'Transit' }],
    ['Driver', 'Transit', { active: 'Venue' }],
    ['Installer', 'Venue', { active: 'Display' }],
    ['Installer', 'Display', { item: 'installation update' }],
  ],
}

export function checkStep(assert, view, expected = {}) {
  const { active, visible, hidden, score, item, room, readOnly } = expected
  if (active)
    assert.ok(
      view.zones.some((z) => z.name === active && z.active),
      'Inactive ' + active,
    )
  if (visible)
    assert.ok(
      view.zones.some((z) => z.name === visible),
      'Missing ' + visible,
    )
  if (hidden)
    assert.ok(
      !view.zones.some((z) => z.name === hidden),
      'Unexpected ' + hidden,
    )
  if (score !== undefined) assert.equal(view.score, score)
  if (item)
    assert.ok(
      view.items.some((i) => i.note.includes(item)),
      'Missing ' + item,
    )
  if (room || readOnly)
    assert.equal(
      view.chats.find((r) => r.title === (room || readOnly))?.canSend,
      !!room,
      room || readOnly,
    )
}
