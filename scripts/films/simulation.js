import { createTemplate, templates } from '../../studio/templates.js'
import {
  move,
  simulation,
  availableItems,
  simulationRooms,
  center,
  contains,
  tick,
} from '../../studio/model.js'
import { playerView } from '../../studio/visibility.js'
import { walkthroughs } from '../../studio/walkthroughs.js'

// Work in local metres so a bend around an unrelated zone has the same
// clearance east-west as north-south. Keep the endpoints at the real pins.
const origin = [-97.7426, 30.2676],
  units = [96000, -111100]
export const local = (pt) => pt.map((v, k) => (v - origin[k]) * units[k])
const geo = (pt) => pt.map((v, k) => origin[k] + v / units[k])
const count = 80
function pathFor(zones, from, zone) {
  const a = local(from),
    b = local(center(zone))
  const avoid = zones.filter((z) => z.id !== zone.id && !contains(z, from))
  for (const offset of [0, 70, -70, 130, -130, 190, -190, 260, -260]) {
    const pts = Array.from({ length: count + 1 }, (_, i) =>
      geo(
        a.map((x, k) => {
          const f = i / count
          const other = 1 - k
          const turn =
            Math.abs(b[other] - a[other]) > Math.abs(b[k] - a[k]) ? 1 : 0
          return x + (b[k] - x) * f + turn * offset * Math.sin(Math.PI * f)
        }),
      ),
    )
    if (!pts.some((pt) => avoid.some((z) => contains(z, pt)))) return pts
  }
  throw Error('No clear route to ' + zone.name)
}
// Use a January date so the example clock is always Central Standard Time.
const instant = (time = '12:00') =>
  Date.parse('2026-01-05T' + time + ':00-06:00')
export function walkthrough(slug) {
  const template = templates.find((t) => t.slug === slug)
  const script = walkthroughs[slug]
  const project = createTemplate(template)
  let sim = simulation(project, instant(script.beats[0].time))
  const seen = new Set()
  const beats = script.beats.map((beat, i) => {
    const now = instant(beat.time)
    sim = tick(sim, now)
    const actor = sim.people.findIndex((p) => p.name === beat.who)
    const index = sim.zones.findIndex((z) => z.name === beat.where)
    if (index < 0 || actor < 0)
      throw Error(slug + ' unknown stop or participant')
    const zone = project.zones[index]
    function snapshot() {
      const person = sim.people[actor]
      const view = playerView(sim, person, now)
      return {
        view,
        person,
        rooms: simulationRooms(view, person, {}),
        notes: availableItems(sim, person, now),
      }
    }
    const before = snapshot()
    if (!before.view.zones.find((z) => z.id === zone.id)?.active)
      throw Error(slug + ' inactive or hidden ' + zone.name)
    const log = []
    const pts = pathFor(project.zones, before.person.at, zone)
    const entry = pts.findIndex((p) => contains(zone, p))
    for (const pt of pts) {
      const result = move(sim, before.person.id, pt, now)
      sim = result.next
      log.push(...result.events.map((e) => e.text))
    }
    seen.add(actor)
    const after = snapshot()
    if (!after.person.visited.includes(zone.id))
      throw Error(slug + ' missed ' + zone.name)
    // The packing rule fires on departure, before the driver moves.
    let departure
    if (slug === 'exhibit-transfer' && i === 0) {
      const result = move(
        sim,
        before.person.id,
        geo(local(center(zone)).map((v, k) => v + (k ? 95 : 64))),
        now,
      )
      sim = result.next
      log.push(...result.events.map((e) => e.text))
      departure = snapshot()
    }
    return {
      ...beat,
      actor,
      index,
      zone,
      pts,
      entry,
      before,
      after,
      departure,
      log,
      seen: [...seen],
      order: i,
    }
  })
  return { ...script, slug, project, template, beats }
}
