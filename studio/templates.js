import { blank, zone, rule, uid, palette, validate } from './model.js'
import { localPoint, presetPoints } from './zoneGeometry.js'
import { defaults } from './appearance.js'

export const topics = [
  {
    name: 'Games',
    description: 'Clues, points and team challenges.',
    accent: '#6841b9',
    background: '#efe9ff',
    font: 'fredoka',
  },
  {
    name: 'Security',
    description:
      'Practice check-ins with invited participants. Use these for drills only. They cannot verify presence or control access.',
    accent: '#245c9c',
    background: '#e5efff',
    font: 'inter',
  },
  {
    name: 'Marketing',
    description:
      'Sample offers and rewards for visitors. Your team handles redemption.',
    accent: '#ac4b12',
    background: '#ffeedf',
    font: 'bitter',
  },
  {
    name: 'Asset Tracking',
    description:
      'People carrying phones report handoffs and visits. Equipment has no independent location feed.',
    accent: '#006f64',
    background: '#dff3ec',
    font: 'barlow',
  },
]
const downtown = [-97.7426, 30.2676]
const forPeople = (...people) => ({ audience: people.map((a) => a.id) })
const after = (...places) => ({ visits: places.map((z) => z.id) })
const byTeam = (team) => ({ team })
const during = (from, until) => ({
  visibility: {
    schedule: {
      repeat: 'daily',
      zone: 'America/Chicago',
      start: '',
      end: '',
      from,
      until,
      alert: true,
    },
  },
})
const hiddenUntil = (source, key, value) => ({
  visibility: {
    condition: { source: 'zone', zone: source.id, key, value, op: 'is' },
  },
})

// Each recipe creates ordinary Studio entities with fresh IDs. All positions
// are fictional examples, expressed in metres east and north of downtown.
export function createTemplate(template, name = template.title) {
  const project = blank(name.trim())
  const { accent, background, font } = topics.find(
    (t) => t.name === template.topic,
  )
  project.appearance = { ...defaults, accent, background, font }
  const offsets = []
  function place(title, x, y, shape = 'circle', options = {}) {
    const points = presetPoints(localPoint(downtown, x, y), shape, 500)
    const z = {
      ...zone(title, points, palette[project.zones.length % palette.length]),
      ...options,
    }
    offsets.push(y)
    project.zones.push(z)
    return z
  }
  function role(name, team = '', vars = {}) {
    const a = { id: uid(), name, team, vars }
    project.people.push(a)
    return a
  }
  function note(z, text, options = {}) {
    z.items ??= []
    z.items.push({
      id: uid(),
      note: text,
      link: '',
      file: null,
      points: 0,
      audience: [],
      visits: [],
      ...options,
    })
  }
  function connect(from, to, action, options = {}) {
    project.rules.push({ ...rule(from.id, to.id), action, ...options })
  }
  function message(from, to, text, options = {}) {
    connect(from, to, 'message', { text, ...options })
  }
  function chat(from, to, chatTitle, options = {}) {
    connect(from, to, 'chat', {
      chatTitle,
      visibility: { line: true },
      ...options,
    })
  }
  function room(chatTitle, options = {}, z = null) {
    project.chats ??= []
    project.chats.push({
      ...rule(z?.id || '', ''),
      action: 'chat',
      chatScope: z ? 'zone' : 'map',
      chatTitle,
      ...options,
    })
  }
  template.build({ role, place, note, connect, message, chat, room })
  project.people.forEach((a, i) => {
    a.at = localPoint(
      downtown,
      (i - (project.people.length - 1) / 2) * 190,
      Math.min(...offsets) - 165,
    )
  })
  return validate(project)
}

export const templates = [
  {
    topic: 'Games',
    slug: 'cipher-trail',
    title: 'Cipher trail',
    summary: 'Carry a code through two checkpoints to reveal a hidden vault.',
    guide:
      'Move Scout into the Archive, then the Decoder. The copied code reveals the Vault for both players. Each player must visit both stops to collect the final 50 points.',
    build({ role, place, note, connect, room }) {
      role('Scout')
      role('Solver')
      const archive = place('Archive', -285, -75, 'square', {
        vars: { key: 'ORBIT' },
      })
      const decoder = place('Decoder', 0, 112, 'circle', {
        vars: { answer: 'ORBIT' },
      })
      const vault = place('Vault', 284, -75, 'tall')
      vault.visibility = hiddenUntil(vault, 'answer', 'ORBIT').visibility
      note(archive, 'Your code is ORBIT. Take it to the Decoder.', {
        points: 10,
      })
      note(decoder, 'Decoder ready. Look for the Vault to the southeast.', {
        ...after(archive),
        points: 15,
      })
      note(vault, 'The star chart is yours. Mission complete!', {
        ...after(archive, decoder),
        points: 50,
      })
      connect(archive, decoder, 'copy', { read: 'key', write: 'key' })
      connect(decoder, vault, 'copy', {
        requires: 'key',
        equals: 'ORBIT',
        read: 'answer',
        write: 'answer',
      })
      room('Puzzle table', {
        ...after(archive),
        chatGuide: 'Share hints after visiting the Archive.',
      })
    },
  },
  {
    topic: 'Games',
    slug: 'color-relay',
    title: 'Color relay',
    summary: 'Send rival teams down separate routes to a shared finish line.',
    guide:
      'Start as Ruby or Azure at the Start. Follow the route in your team color, then visit Finish. Switch players to see the other route and compare scores.',
    build({ role, place, note, connect, message }) {
      const ruby = role('Ruby', 'Red'),
        azure = role('Azure', 'Blue')
      const start = place('Start', -318, 0, 'wide')
      const red = place('Red garden', 0, 140, 'circle', {
        ...forPeople(ruby),
        active: false,
        color: palette[4],
      })
      const blue = place('Blue fountain', 0, -140, 'square', {
        ...forPeople(azure),
        active: false,
        color: palette[3],
      })
      const finish = place('Finish', 318, 0, 'tall', { color: palette[1] })
      for (const [runner, stop] of [
        [ruby, red],
        [azure, blue],
      ]) {
        connect(start, stop, 'activate', byTeam(runner.team))
        note(stop, 'Baton collected. Head to Finish.', {
          points: 10,
          ...after(start),
        })
        message(
          stop,
          finish,
          runner.team + ' team has the baton.',
          byTeam(runner.team),
        )
        note(finish, runner.team + ' relay complete!', {
          points: 25,
          ...after(start, stop),
          ...forPeople(runner),
        })
      }
      note(start, 'Visit the checkpoint that opens for your team.')
    },
  },
  {
    topic: 'Games',
    slug: 'split-signal',
    title: 'Split signal',
    summary:
      'Give two players half a clue each and a radio link between zones.',
    guide:
      'Put Listener at the Tower and Reader at the Library. Exchange the two words in Radio. Choose the matching final stop together. Each player earns points there after visiting their own post.',
    build({ role, place, note, chat }) {
      const a = role('Listener'),
        b = role('Reader')
      const tower = place('Tower', -250, 145, 'tall')
      const library = place('Library', -250, -125, 'wide')
      const moon = place('Moon garden', 235, 135)
      const sun = place('Sun court', 235, -120, 'square')
      note(
        tower,
        'Your first word is MOON. Ask Reader for the second word.',
        forPeople(a),
      )
      note(
        library,
        'Your second word is GARDEN. Send it to Listener.',
        forPeople(b),
      )
      chat(tower, library, 'Radio', {
        chatGuide:
          'Each player has a word. Combine them before leaving your post.',
      })
      for (const [role, post] of [
        [a, tower],
        [b, library],
      ]) {
        note(moon, 'Signal restored!', {
          ...forPeople(role),
          ...after(post),
          points: 40,
        })
      }
      note(sun, 'Too bright. Try a place lit by moonlight.')
    },
  },
  {
    topic: 'Games',
    slug: 'flag-run',
    title: 'Flag run',
    summary:
      'Steal a rival flag, then bring it back to your own base to score.',
    guide:
      'As Fox, visit Owl base and return to Fox base. Owl plays the reverse route. Either runner can take a detour through the Lookout for a bonus.',
    build({ role, place, note, message, room }) {
      const fox = role('Fox', 'Foxes'),
        owl = role('Owl', 'Owls')
      const west = place('Fox base', -270, 85, 'square')
      const east = place('Owl base', 270, 85, 'square')
      const bonus = place('Lookout', 0, -120)
      for (const [runner, home, away] of [
        [fox, west, east],
        [owl, east, west],
      ]) {
        note(
          away,
          'You have their flag! Return to your base.',
          forPeople(runner),
        )
        note(home, 'Flag delivered.', {
          points: 50,
          ...after(away),
          ...forPeople(runner),
        })
        message(
          away,
          home,
          runner.name + ' took the flag!',
          byTeam(runner.team),
        )
      }
      note(bonus, 'Lookout bonus.', { points: 10 })
      room('Lookout banter', { chatGuide: 'Meet here for a truce.' }, bonus)
    },
  },
  {
    topic: 'Games',
    slug: 'mural-bingo',
    title: 'Mural bingo',
    summary: 'Collect three art prompts in any order and open a bonus gallery.',
    guide:
      'Visit all three murals in any order. Trade observations in the Gallery club chat when it opens, then enter the Gallery for the bonus.',
    build({ role, place, note, message, room }) {
      role('Painter')
      role('Curator')
      const stops = [
        place('Wave mural', -300, -100, 'wide'),
        place('Bird mural', -118, 140),
        place('Leaf mural', 128, 145, 'square'),
      ]
      const gallery = place('Gallery', 315, -95, 'tall')
      const prompts = [
        'Trace the curve of a wave.',
        'Find a pair of wings.',
        'Count three shades of green.',
      ]
      stops.forEach((z, i) => {
        note(z, prompts[i], { points: 5 })
        message(z, gallery, z.name + ' visited.')
      })
      note(gallery, 'Bingo! All three murals collected.', {
        ...after(...stops),
        points: 25,
      })
      room('Gallery club', {
        ...after(...stops),
        chatGuide: 'Which detail did you like best?',
      })
    },
  },
  {
    topic: 'Security',
    slug: 'patrol-circuit',
    title: 'Patrol circuit',
    summary: 'Practice a three-stop round and report back to a desk partner.',
    guide:
      'As Walker, start at Desk and visit West post, Courtyard and East post in order. Return to Desk for the completion note. Desk lead can follow the activity and talk to Walker.',
    build({ role, place, note, connect, room }) {
      const walker = role('Walker', 'Patrol')
      role('Desk lead', 'Desk')
      const desk = place('Desk', -325, -85, 'wide')
      const west = place('West post', -155, 155, 'tall', { active: false })
      const court = place('Courtyard', 120, 155, 'square', { active: false })
      const east = place('East post', 320, -85, 'tall', { active: false })
      for (const [from, to] of [
        [desk, west],
        [west, court],
        [court, east],
      ]) {
        connect(from, to, 'activate', byTeam('Patrol'))
        note(from, 'Continue to ' + to.name + '.', forPeople(walker))
      }
      note(
        east,
        'Return to Desk to finish the practice round.',
        forPeople(walker),
      )
      note(desk, 'All three practice posts visited.', {
        ...forPeople(walker),
        ...after(west, court, east),
      })
      room('Patrol desk', {
        chatGuide: 'Use post names for practice check-ins.',
      })
    },
  },
  {
    topic: 'Security',
    slug: 'visitor-escort',
    title: 'Visitor escort',
    summary:
      'Have a host open a meeting point and give visitors a private itinerary.',
    guide:
      'Check Guest in at Reception. Switch to Host and visit the Host desk to open the Meeting room. Return as Guest and visit the room to see the check-in note.',
    build({ role, place, note, connect, chat }) {
      const guest = role('Guest', 'Visitors'),
        host = role('Host', 'Staff')
      const entry = place('Reception', -245, 0, 'wide')
      const desk = place('Host desk', 130, 142, 'square')
      const meeting = place('Meeting room', 215, -145, 'wide', {
        active: false,
      })
      note(
        entry,
        'Check in here. Wait for your host to open the Meeting room.',
        forPeople(guest),
      )
      note(desk, 'Meet your guest at the Meeting room.', forPeople(host))
      connect(desk, meeting, 'activate', byTeam('Staff'))
      chat(entry, desk, 'Welcome desk', {
        chatGuide: 'Use your guest alias when checking in.',
      })
      note(
        meeting,
        'Welcome to the meeting. Return your sample badge at Reception.',
        { ...forPeople(guest), ...after(entry) },
      )
    },
  },
  {
    topic: 'Security',
    slug: 'shift-handover',
    title: 'Shift handover',
    summary: 'Run a day and night briefing with a timed handover channel.',
    guide:
      'Set Preview time to 5:45 PM in the schedule time zone and open Handover. At 6 PM the night briefing replaces the day briefing at Desk. Try both shifts at their posts.',
    build({ role, place, note, message, room }) {
      const day = role('Day lead', 'Day'),
        night = role('Night lead', 'Night')
      const desk = place('Desk', 0, -100, 'wide')
      const a = place('Day post', -262, 95, 'circle', forPeople(day))
      const b = place('Night post', 262, 95, 'square', forPeople(night))
      note(
        desk,
        'Day shift briefing. Review the daytime route.',
        during('06:00', '18:00'),
      )
      note(
        desk,
        'Night shift briefing. Review the overnight route.',
        during('18:00', '06:00'),
      )
      message(a, desk, 'Day post check-in.', byTeam('Day'))
      message(b, desk, 'Night post check-in.', byTeam('Night'))
      room('Handover', {
        ...during('17:30', '18:30'),
        chatGuide: 'Leave a short summary for the next shift.',
      })
    },
  },
  {
    topic: 'Security',
    slug: 'gate-drill',
    title: 'Gate desk drill',
    summary:
      'Practice one-way instructions and a controlled release from a waiting area.',
    guide:
      'Place Driver in Holding and Dispatcher at Control. Only Dispatcher can send in Gate radio. Move Dispatcher to Release to open the practice Bay. Driver visits Bay after Holding.',
    build({ role, place, note, connect, chat }) {
      const driver = role('Driver', 'Carrier'),
        dispatch = role('Dispatcher', 'Desk')
      const hold = place('Holding', -275, 75, 'wide')
      const control = place('Control', -30, -140, 'square')
      const release = place('Release', 125, 142, 'circle', forPeople(dispatch))
      const bay = place('Bay', 335, -65, 'tall', { active: false })
      chat(control, hold, 'Gate radio', {
        chatDirection: 'forward',
        chatWriters: [dispatch.id],
        chatGuide: 'Practice messages from Control.',
      })
      connect(release, bay, 'activate', byTeam('Desk'))
      note(hold, 'Wait for the sample Bay to open.', forPeople(driver))
      note(
        release,
        'Tell Driver the practice Bay is open.',
        forPeople(dispatch),
      )
      note(bay, 'Simulated check-in complete.', {
        ...forPeople(driver),
        ...after(hold),
      })
    },
  },
  {
    topic: 'Security',
    slug: 'assembly-rehearsal',
    title: 'Assembly rehearsal',
    summary: 'Rehearse two group check-ins with a shared attendance point.',
    guide:
      'Start North lead at North hall and South lead at South hall. Move each to Assembly. Both get their own arrival note. Coordinator can post to everyone in Drill updates.',
    build({ role, place, note, message, room }) {
      const north = role('North lead', 'North'),
        south = role('South lead', 'South'),
        coach = role('Coordinator', 'Desk')
      const a = place('North hall', -220, 148, 'wide')
      const b = place('South hall', -235, -145, 'tall')
      const meet = place('Assembly', 245, 0, 'circle')
      for (const [person, hall] of [
        [north, a],
        [south, b],
      ]) {
        message(hall, meet, person.team + ' group started the rehearsal.', {
          on: 'exit',
          ...byTeam(person.team),
        })
        note(
          meet,
          'Practice arrival recorded for ' +
            person.team +
            ' group. Confirm your count with Coordinator.',
          { ...forPeople(person), ...after(hall) },
        )
      }
      note(
        meet,
        'Compare the two group check-ins with your practice list.',
        forPeople(coach),
      )
      room('Drill updates', {
        chatWriters: [coach.id],
        chatGuide: 'Rehearsal announcements only.',
      })
    },
  },
  {
    topic: 'Marketing',
    slug: 'coffee-passport',
    title: 'Coffee passport',
    summary: 'Collect two café stamps in either order to unlock a sample perk.',
    guide:
      'As Taster, visit Roast bar and Cold brew, then go to Rewards. Switch to Friend to see how stamps stay with each visitor. Edit the offer in Rewards → Items & notes.',
    build({ role, place, note, message, room }) {
      role('Taster')
      role('Friend')
      const roast = place('Roast bar', -270, 125, 'square')
      const cold = place('Cold brew', -170, -140)
      const rewards = place('Rewards', 240, 30, 'wide')
      for (const stop of [roast, cold]) {
        note(stop, 'Passport stamp from ' + stop.name + '.', { points: 10 })
        message(stop, rewards, stop.name + ' stamp collected.')
      }
      note(
        rewards,
        'Sample perk unlocked. Show this screen to your host for a demo tasting.',
        { ...after(roast, cold), points: 20 },
      )
      room('Tasting notes', {
        ...after(roast, cold),
        chatGuide: 'Which coffee would you order again?',
      })
    },
  },
  {
    topic: 'Marketing',
    slug: 'lunch-drop',
    title: 'Lunch drop',
    summary:
      'Reveal a lunchtime offer for visitors who checked in at a pop-up.',
    guide:
      'Preview noon in the schedule time zone. Visit Pop-up, then Lunch counter to see the timed offer. Try 2 PM to see it disappear. Host can post announcements throughout the lunch window.',
    build({ role, place, note, message, room }) {
      role('Visitor')
      const host = role('Host')
      const pop = place('Pop-up', -220, -40, 'wide')
      const lunch = place('Lunch counter', 215, 65, 'tall')
      note(
        pop,
        'Visit Lunch counter between 11 AM and 2 PM for today’s sample.',
      )
      const lunchHours = during('11:00', '14:00')
      message(
        pop,
        lunch,
        'The lunch special is live.',
        structuredClone(lunchHours),
      )
      note(lunch, 'Sample lunch offer. Ask the host for today’s tasting.', {
        ...structuredClone(lunchHours),
        ...after(pop),
      })
      room('Lunch updates', { ...lunchHours, chatWriters: [host.id] })
    },
  },
  {
    topic: 'Marketing',
    slug: 'vip-preview',
    title: 'VIP preview',
    summary: 'Give members an extra stop and a private launch conversation.',
    guide:
      'Visit Welcome as Member, then enter Preview. Guests see the public Showcase and need to visit Welcome to collect their sample. Change the tier variable on Guest to member to test the extra access.',
    build({ role, place, note, message, room }) {
      role('Member', 'Visitors', { tier: 'member' })
      role('Guest', 'Visitors', { tier: 'guest' })
      const vip = {
        visibility: {
          condition: {
            source: 'player',
            key: 'tier',
            op: 'is',
            value: 'member',
          },
        },
      }
      const welcome = place('Welcome', -260, 10)
      const show = place('Showcase', 174, -128, 'wide')
      const preview = place('Preview', 205, 132, 'square', vip)
      note(
        welcome,
        'Collect a sample at Showcase. Members also have a Preview invitation.',
      )
      note(
        show,
        'Your sample is ready. Please show this note to the booth team.',
        after(welcome),
      )
      note(
        preview,
        'Member preview unlocked. Pick a color for the next collection.',
        after(welcome),
      )
      message(welcome, show, 'The public collection is open.')
      message(
        welcome,
        preview,
        'Member preview invitation.',
        structuredClone(vip),
      )
      room('First look', {
        ...structuredClone(vip),
        ...after(preview),
        chatGuide: 'Vote for a color.',
      })
    },
  },
  {
    topic: 'Marketing',
    slug: 'sponsor-sprint',
    title: 'Sponsor sprint',
    summary:
      'Run a booth challenge with a different score at each sponsor stop.',
    guide:
      'Enter Expo hall, then try the Demo, Quiz and Workshop in any order. Return to Expo hall after all three for the 25-point bonus. Players can compare scores in Expo chat.',
    build({ role, place, note, connect, room }) {
      role('Visitor A')
      role('Visitor B')
      const hall = place('Expo hall', -305, 0, 'tall')
      const stops = [
        place('Demo', -42, 150, 'wide', { active: false }),
        place('Quiz', 235, 0, 'square', { active: false }),
        place('Workshop', -42, -150, 'circle', { active: false }),
      ]
      stops.forEach((z, i) => {
        connect(hall, z, 'activate')
        note(
          z,
          [
            'Try the new product.',
            'Guess the mystery ingredient.',
            'Build a sample kit.',
          ][i],
          { points: (i + 1) * 5 },
        )
      })
      note(hall, 'All sponsor booths visited. Collect your bonus!', {
        ...after(...stops),
        points: 25,
      })
      room('Expo chat', {
        ...after(hall),
        chatGuide: 'Share your score and a favorite booth.',
      })
    },
  },
  {
    topic: 'Marketing',
    slug: 'street-team',
    title: 'Street team',
    summary:
      'Route promoters to separate corners and send updates to both crews.',
    guide:
      'Visit Briefing as West rep or East rep. Each sees a different assignment. Move to that corner to open a chat with Booth. Manager can broadcast a change to both crews.',
    build({ role, place, note, message, chat, room }) {
      const w = role('West rep', 'West'),
        e = role('East rep', 'East'),
        manager = role('Manager', 'Booth')
      const start = place('Briefing', 0, 170, 'wide')
      const west = place(
        'West corner',
        -295,
        -10,
        'square',
        forPeople(w, manager),
      )
      const east = place(
        'East corner',
        295,
        -10,
        'square',
        forPeople(e, manager),
      )
      const booth = place('Booth', 0, -160)
      for (const [rep, stop] of [
        [w, west],
        [e, east],
      ]) {
        note(
          start,
          'Your assignment is ' + stop.name + '. Invite visitors to Booth.',
          forPeople(rep),
        )
        message(start, stop, 'Assignment collected.', forPeople(rep))
        chat(stop, booth, rep.team + ' crew', forPeople(rep, manager))
      }
      room('Campaign updates', { chatWriters: [manager.id] })
    },
  },
  {
    topic: 'Asset Tracking',
    slug: 'tool-checkout',
    title: 'Tool checkout',
    summary: 'Take a tool kit to a job site and unlock a return checklist.',
    guide:
      'As Borrower, start at Tool desk. Visit Job site, then return to Tool desk. On a phone, leave a note with a sample kit ID. Custodian can reply in Tool log.',
    build({ role, place, note, connect, room }) {
      const worker = role('Borrower', 'Field')
      role('Custodian', 'Desk')
      const store = place('Tool desk', -230, 55, 'square', {
        vars: { kit: 'KIT-07' },
      })
      const site = place('Job site', 235, -50, 'wide')
      note(
        store,
        'Collect KIT-07. Check the kit list with Custodian.',
        forPeople(worker),
      )
      connect(store, site, 'copy', {
        read: 'kit',
        write: 'kit',
        ...byTeam('Field'),
      })
      note(site, 'Check the kit label and return the kit to Tool desk.', {
        ...forPeople(worker),
        ...after(store),
      })
      note(
        store,
        'Return checklist for KIT-07. Count the pieces and log any missing parts.',
        { ...forPeople(worker), ...after(site) },
      )
      room('Tool log', {
        chatGuide: 'Use the sample kit ID and report pickup or return.',
      })
    },
  },
  {
    topic: 'Asset Tracking',
    slug: 'parcel-relay',
    title: 'Parcel relay',
    summary:
      'Pass a sample parcel number between two couriers at a transfer hub.',
    guide:
      'Courier A visits Pickup and Hub. Courier B visits Hub after the parcel number arrives, then moves to Delivery. Check the shared activity for the copied parcel number.',
    build({ role, place, note, connect, room }) {
      const first = role('Courier A', 'Pickup'),
        second = role('Courier B', 'Delivery')
      const pickup = place('Pickup', -310, 88, 'wide', {
        vars: { parcel: 'BOX-42' },
      })
      const hub = place('Hub', -10, -126, 'square')
      const end = place('Delivery', 305, 94, 'tall')
      connect(pickup, hub, 'copy', {
        read: 'parcel',
        write: 'parcel',
        ...byTeam('Pickup'),
      })
      // Declare an empty destination field so the next copy can reference it.
      hub.vars.parcel = ''
      connect(hub, end, 'copy', {
        read: 'parcel',
        write: 'parcel',
        requires: 'parcel',
        equals: 'BOX-42',
        ...byTeam('Delivery'),
      })
      note(pickup, 'Take BOX-42 to Hub.', forPeople(first))
      note(hub, 'Check BOX-42 with Courier A, then visit Delivery.', {
        ...forPeople(second),
        ...hiddenUntil(hub, 'parcel', 'BOX-42'),
      })
      note(
        end,
        'BOX-42 arrival checklist. Confirm the label and log the handoff.',
        {
          ...forPeople(second),
          ...after(hub),
          ...hiddenUntil(end, 'parcel', 'BOX-42'),
        },
      )
      room(
        'Hub handoff',
        {
          chatGuide:
            'Confirm both couriers are here before transferring the parcel.',
        },
        hub,
      )
    },
  },
  {
    topic: 'Asset Tracking',
    slug: 'rental-return',
    title: 'Rental return',
    summary: 'Open a condition check when a renter brings equipment back.',
    guide:
      'As Renter, visit Counter and then Return lane. Inspector can now visit Inspection to open Ready rack. The inspection and rack stay visible to staff only.',
    build({ role, place, note, connect, room }) {
      const renter = role('Renter', 'Customer'),
        staff = role('Inspector', 'Staff')
      const counter = place('Counter', -336, -52, 'tall')
      const lane = place('Return lane', -110, 116, 'wide', { active: false })
      const check = place('Inspection', 132, -95, 'square', {
        active: false,
        ...forPeople(staff),
      })
      const ready = place('Ready rack', 348, 120, 'circle', {
        active: false,
        ...forPeople(staff),
      })
      connect(counter, lane, 'activate', byTeam('Customer'))
      connect(lane, check, 'activate', byTeam('Customer'))
      connect(check, ready, 'activate', byTeam('Staff'))
      note(
        counter,
        'Collect a sample rental and return it at Return lane.',
        forPeople(renter),
      )
      note(lane, 'Leave your sample return number here for the inspector.', {
        ...forPeople(renter),
        ...after(counter),
      })
      note(
        check,
        'Inspect the case and record its condition.',
        forPeople(staff),
      )
      note(ready, 'Place the inspected rental here.', {
        ...after(check),
        ...forPeople(staff),
      })
      room('Return questions', {}, lane)
    },
  },
  {
    topic: 'Asset Tracking',
    slug: 'crate-sorting',
    title: 'Crate sorting',
    summary:
      'Route two labeled loads to different bays with separate receipt notes.',
    guide:
      'Visit Intake as Blue carrier or Gold carrier. Follow the assignment to the matching bay. Receiver sees both bays and can use the bay chat with the carrier.',
    build({ role, place, note, connect, room }) {
      const blue = role('Blue carrier', 'Blue'),
        gold = role('Gold carrier', 'Gold'),
        receiver = role('Receiver', 'Dock')
      const intake = place('Intake', -275, 0, 'tall', {
        vars: { blue: 'B-12', gold: 'G-04' },
      })
      const a = place('Blue bay', 190, 150, 'wide', {
        ...forPeople(blue, receiver),
        color: palette[3],
      })
      const b = place('Gold bay', 190, -150, 'wide', forPeople(gold, receiver))
      for (const [carrier, bay, key] of [
        [blue, a, 'blue'],
        [gold, b, 'gold'],
      ]) {
        const code = intake.vars[key]
        note(
          intake,
          'Take ' + code + ' to ' + bay.name + '.',
          forPeople(carrier),
        )
        connect(intake, bay, 'copy', {
          read: key,
          write: 'load',
          ...byTeam(carrier.team),
        })
        note(bay, 'Log receipt of ' + code + ' here.', {
          ...forPeople(receiver),
          ...hiddenUntil(bay, 'load', code),
        })
        room(
          bay.name + ' receipt',
          {
            ...forPeople(carrier, receiver),
            chatGuide: 'Confirm the crate label together.',
          },
          bay,
        )
      }
    },
  },
  {
    topic: 'Asset Tracking',
    slug: 'exhibit-transfer',
    title: 'Exhibit transfer',
    summary:
      'Coordinate a traveling display from packing through installation.',
    guide:
      'Move Packer into Packing and out again to open Transit. Driver enters Transit to open Venue. Installer visits Venue to open Display. Use the shared log to post condition notes.',
    build({ role, place, note, connect, room }) {
      const a = role('Packer', 'Packing'),
        b = role('Driver', 'Transport'),
        c = role('Installer', 'Setup')
      const pack = place('Packing', -340, 95, 'wide')
      const transit = place('Transit', -105, -117, 'tall', { active: false })
      const venue = place('Venue', 125, 110, 'square', { active: false })
      const display = place('Display', 345, -100, 'circle', { active: false })
      connect(pack, transit, 'activate', { on: 'exit', ...byTeam('Packing') })
      connect(transit, venue, 'activate', byTeam('Transport'))
      connect(venue, display, 'activate', byTeam('Setup'))
      note(pack, 'Log the case count before leaving Packing.', forPeople(a))
      note(transit, 'Report the condition of the display cases.', forPeople(b))
      note(
        venue,
        'Confirm the case count and proceed to Display.',
        forPeople(c),
      )
      note(display, 'Post the installation update in Exhibit log.', {
        ...forPeople(c),
        ...after(venue),
      })
      room('Exhibit log', {
        chatGuide:
          'Record the sample case count and condition at each handoff.',
      })
    },
  },
]
