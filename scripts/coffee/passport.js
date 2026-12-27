import { createTemplate, templates } from '../../studio/templates.js'
import {
  simulation,
  move,
  center,
  availableItems,
  simulationRooms,
} from '../../studio/model.js'
import { playerView } from '../../studio/visibility.js'

const template = templates.find((t) => t.slug === 'coffee-passport')
export const project = createTemplate(template)
export const stops = project.zones
const visitor = project.people[0]
export const visits = []
let walk = simulation(project)
for (const zone of stops) {
  const at = center(zone)
  const before = walk.people[0].score
  const from = walk.people[0].at
  // Sample the same position changes as the editor, including boundary entry.
  const frames = []
  for (let i = 0; i <= 100; i++) {
    // Walk west before heading north to avoid crossing Cold brew on the way to Roast bar.
    const progress = i / 100
    const pt = at.map((v, k) => from[k] + (v - from[k]) * progress)
    if (zone === stops[0]) pt[0] -= 0.00148 * Math.sin(Math.PI * progress)
    walk = move(walk, visitor.id, pt).next
    const player = walk.people[0]
    frames.push({
      at: pt,
      score: player.score,
      inside: availableItems(walk, player).some(
        (item) => item.zone === zone.id,
      ),
    })
  }
  const player = walk.people[0]
  const [reward] = availableItems(walk, player)
  const rooms = simulationRooms(playerView(walk, player), player, {})
  if (
    !reward ||
    player.score !== before + reward.points ||
    frames.some((f) => f.score !== (f.inside ? player.score : before))
  )
    throw Error('The Coffee Passport route needs an update.')
  visits.push({ zone, frames, before, score: player.score, reward, rooms })
}
