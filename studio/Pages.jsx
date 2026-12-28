import React, { useRef, useEffect, useState } from 'react'
import {
  Waypoints,
  ArrowRight,
  ArrowLeft,
  Check,
  Copy,
  BookOpen,
  Mail,
  Pentagon,
  UsersRound,
  StickyNote,
  ListChecks,
  MessagesSquare,
  AlarmClock,
  Palette,
  Spline,
  Play,
  Cloud,
  CalendarClock,
  Smartphone,
  MapPinned,
  X,
  Locate,
  Sparkles,
} from 'lucide-react'

export function Brand() {
  return (
    <a className="brand" href="#home" aria-label="Geofence.chat home">
      <span>
        <Waypoints />
      </span>
      <b>
        Geofence<span>.chat</span>
      </b>
    </a>
  )
}
export function RouteArt() {
  return (
    <svg
      className="routeart"
      aria-hidden="true"
      viewBox="0 0 352 112"
      fill="none"
    >
      <defs>
        <pattern id="dots" width="13" height="13" patternUnits="userSpaceOnUse">
          <circle cx="5" cy="5" r="1.1" fill="#90b9b2" />
        </pattern>
      </defs>
      <rect width="352" height="112" fill="url(#dots)" opacity=".42" />
      <g strokeWidth="2.2" strokeLinejoin="round">
        <path
          d="M27 54L59 26 109 40 120 73 79 97 38 86Z"
          fill="#b4e7d9"
          stroke="#008477"
        />
        <path
          d="M237 30L279 13 324 34 317 73 262 87 229 62Z"
          fill="#e2d7ff"
          stroke="#7350ce"
        />
        <path
          d="M74 62C114 17 165 92 211 62L276 47"
          stroke="#214252"
          strokeDasharray="5 5"
        />
        <circle cx="74" cy="62" r="7" fill="#007b69" stroke="white" />
        <circle cx="276" cy="47" r="7" fill="#7350ce" stroke="white" />
        {[
          [27, 54],
          [59, 26],
          [109, 40],
          [120, 73],
          [79, 97],
          [38, 86],
          [237, 30],
          [279, 13],
          [324, 34],
          [317, 73],
          [262, 87],
          [229, 62],
        ].map(([x, y], i) => (
          <circle
            key={i}
            cx={x}
            cy={y}
            r="3"
            fill="white"
            stroke={i < 6 ? '#008477' : '#7350ce'}
          />
        ))}
        <circle cx="174" cy="68" r="13" fill="#214252" stroke="white" />
        <path
          d="M168 67L180 69M176 63L181 69 175 74"
          stroke="white"
          strokeLinecap="round"
        />
      </g>
    </svg>
  )
}
export function Welcome({ start, example, close, locate, address }) {
  return (
    <section className="welcome floating" aria-label="Getting started">
      <button title="Hide introduction" onClick={close} className="dismiss">
        <X />
      </button>
      <RouteArt />
      <h1>Create your first geofence</h1>
      <p>
        Mark the corners on the map or{' '}
        <button className="address-link" onClick={address}>
          add by address
        </button>
        .<br />
        Connect two zones to create a rule.
      </p>
      <div className="startbuttons">
        <button className="primary" onClick={start}>
          <Pentagon />
          Draw first zone
        </button>
        <button className="secondary" onClick={example}>
          <Play />
          Try demo
        </button>
      </div>
      <div className="intro-links">
        <button onClick={locate}>
          <Locate />
          Use my location
        </button>
        <a href="#templates">Templates</a>
        <a href="#tutorial">
          <BookOpen />
          Tutorial
        </a>
        <a href="#contact">Contact</a>
      </div>
    </section>
  )
}
export function CopyButton({ value, label = 'Copy link' }) {
  const [copied, set] = useState(false)
  return (
    <button
      className="secondary"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value)
          set(true)
          setTimeout(() => set(false), 1800)
        } catch {
          window.prompt('Copy this text', value)
        }
      }}
    >
      {copied ? <Check /> : <Copy />}
      {copied ? 'Copied' : label}
    </button>
  )
}
const steps = [
  [
    MapPinned,
    'Pick a place',
    'Open Studio to start on a blank map. Zoom and drag to your location, or choose Use my location to center the map once. Address also accepts latitude, longitude. Choose Center map only to go there without adding a zone.',
  ],
  [
    Pentagon,
    'Create two geofences',
    'Choose Address to look up a street address, select a shape and size, and check the preview. Addresses can land near the curb. Tap the preview to adjust the center if needed. Name the zone Garage and choose Add geofence. To draw by hand instead, choose Draw zone and click three or more corners around your first stop. Close the shape by clicking its first corner or Finish. Name it Garage and save. Use either method again for Firehouse. Click a zone to use Move by address, or drag a white corner to adjust its boundary.',
  ],
  [
    Spline,
    'Connect the two places',
    'Choose Connect, then Garage and Firehouse in that order. Set the event to Enters the zone, choose Show message and enter “Meet at the Firehouse.” Save changes. Use Logic to see or rearrange the arrows without moving your zones.',
  ],
  [
    UsersRound,
    'Add a participant',
    'Select Participant and place the marker outside both zones. Name it Courier and save. Add a second participant called Agent if you want to test with two phones. Use nicknames, since participants can see activity.',
  ],
  [
    StickyNote,
    'Leave a clue in Firehouse',
    'Select Firehouse → Items & notes. Write a quick note or add an HTTPS link. Sign in to attach a file under 500 KB. Open Visibility, visits & points, choose Selected participants and check Courier. Require a visit to Garage and set 10 points. Choose Add item. The clue saves immediately. Use the pencil to edit it.',
  ],
  [
    ListChecks,
    'Check in a delivery',
    'Select Garage and expand Shared checklist. Choose Create checklist. Add a row for Driver arrival and select On entry for Courier. Add another row for 3 milk cartons and leave it on Manual. Save changes, choose Simulate and move Courier into Garage. Check or uncheck the cartons, or add an unexpected item. In the Player, start location with the page open. Anyone allowed to see the table inside the zone can update it. Automatic check-in only records arrival.',
  ],
  [
    MessagesSquare,
    'Set up a chat room',
    'Open the project name menu → Chat rooms → New chat room. Choose Whole map for a lobby that works with location off, One geofence for a local room, or Two connected geofences for Garage and Firehouse. Players in either zone can talk. Choose One-way to let only Garage send. Give the room a name and add any rules players should see above the conversation.',
  ],
  [
    UsersRound,
    'Choose who can read and send',
    'Open Access & schedule. Limit the room to selected players, a team, previous visits, a variable or a time window. For announcements, leave the room visible to everyone and set Who can send to Selected senders. Pick the announcer and save. Players only see messages from participants visible to them.',
  ],
  [
    Play,
    'Test the rule',
    'Choose Simulate. Select Courier and click inside Garage. Your message appears in Activity. Move Courier to Firehouse to see the clue and earn 10 points. Returning won’t score twice. Try Agent to check that the clue stays hidden. Open Chat, send a message, then switch players to test who can see it or reply. Stop returns you to your original draft.',
  ],
  [
    AlarmClock,
    'Reveal a place on a schedule',
    'Select Firehouse and open Visibility & schedule. Choose Selected participants and check Courier. Turn on Set a schedule, choose Selected weekdays and select Friday only. Set Show at to 9 PM and Hide at to 2 AM. Check the time zone, then save. In Simulate, open Preview time and try Friday evening and Saturday morning. Changing the preview time restarts the simulation. Switch players to check each view.',
  ],
  [
    Palette,
    'Style your game',
    'Open the project name menu and choose Project style. Set a game title or leave it blank to use the project name. Pick a title font and size, then choose banner, title and button colors. Add one PNG, JPEG or WebP logo up to 500 KB. Studio fits it inside a 256 × 256 square without cropping. Choose Save style and try Simulate. Reset style followed by Save style restores the original look.',
  ],
  [
    Cloud,
    'Keep a copy',
    'Your working draft stays in this browser. Export JSON for a portable backup or sign in and choose My projects → Save a copy. Choose Open beside a saved version to edit it. Each save creates a new copy. JSON includes your design, logo, notes and links. Item attachments stay in your account under Attach file → My files. Deleting a file there affects every copy that uses it.',
  ],
  [
    Smartphone,
    'Try a walk test',
    'Sign in, then choose Test on phones and create a test. Start a new test to share later design changes. Give each person their own QR code or link. Open it on a phone, start location and keep the page visible. Inside an active zone, tap Leave a note to post a note or link. Choose who can see it and which places they must have visited. Tap Chat to see available rooms. Zone rooms close when you leave or pause location. Eligible players can read up to 30 recent messages per room, including ones sent before they joined. Keep role links private. Player notes, chat history and scores last for this walk. End the test to revoke links, or let it expire after 24 hours.',
  ],
  [
    CalendarClock,
    'Publish for 30 days',
    'In My projects, save a copy, then choose Publish beside that version. A publishing pass lets you start immediately or pick a local start within 90 days. Open Published to share private QR codes, extend by 30 days with another pass or end access early. Players keep their progress when you extend. Once a publication ends, publish a saved copy again for fresh invitations. Passes are by invitation during early access.',
  ],
]
export function Guide({ contact, example }) {
  const email = 'chatgeofence@gmail.com'
  useEffect(() => {
    document.title = (contact ? 'Contact' : 'Tutorial') + ' · Geofence.chat'
    window.scrollTo(0, 0)
    return () => {
      document.title = 'Geofence.chat · Studio'
    }
  }, [contact])
  return (
    <div className="guide">
      <header>
        <Brand />
        <nav>
          <a href="#templates">Templates</a>
          <a href="#tutorial" aria-current={!contact ? 'page' : undefined}>
            Tutorial
          </a>
          <a href="#contact" aria-current={contact ? 'page' : undefined}>
            Contact
          </a>
          <a className="back" href="#studio">
            <ArrowLeft />
            Studio
          </a>
        </nav>
      </header>
      {contact ? (
        <article className="contact">
          <RouteArt />
          <h3>Contact</h3>
          <h1>Get in touch</h1>
          <p>
            Have a question about a project, a bug to report or an idea for
            Geofence.chat?
          </p>
          <div className="contact-name">
            <div className="initials">CT</div>
            <div>
              <strong>Charles Thomas</strong>
              <a href={'mailto:' + email}>{email}</a>
            </div>
          </div>
          <div className="startbuttons">
            <a className="solid" href={'mailto:' + email}>
              <Mail />
              Email Charles
            </a>
            <CopyButton label="Copy email" value={email} />
          </div>
          <small>
            Please leave out passwords, invitation links and private location
            data.
          </small>
        </article>
      ) : (
        <article className="lesson">
          <section className="lesson-top">
            <h3>
              <BookOpen />
              Studio tutorial
            </h3>
            <h1>Build your first route</h1>
            <p>
              Make a message appear at one stop when someone enters another. You
              can test it without leaving your desk.
            </p>
            <a className="solid" href="#studio">
              Open Studio <ArrowRight />
            </a>
          </section>
          <section className="sample template-tip">
            <h2>Start from a template</h2>
            <p>
              Browse <a href="#templates">Templates</a> and open an example.
              Give your copy a project name. Choose Change location, pick the
              geofence to place at your address, search and confirm the layout.
              Choose Use template to open your copy. Try Simulate and switch
              players to check each role.
            </p>
            <p>
              You can also open the project name menu → Move project later. To
              adjust one stop, select it and choose Move by address. Review
              schedules, example notes and boundaries before sharing. Edits save
              in your browser. Use My projects → Save a copy after signing in,
              or Export JSON to keep a file.
            </p>
          </section>
          <div className="steps">
            {steps.map(([Icon, title, description], i) => (
              <section key={title}>
                <span>
                  <Icon />
                </span>
                <div>
                  <h2>
                    {i + 1}. {title}
                  </h2>
                  <p>{description}</p>
                </div>
              </section>
            ))}
          </div>
          <section className="sample">
            <h3>
              <Sparkles />
              Try a working example
            </h3>
            <h2>The Cutout</h2>
            <p>
              In Simulate, visit Firehouse first. Cedar Door stays locked. Move
              Courier into Garage to copy the code RAVEN to Firehouse. Now enter
              Firehouse again. Its rule checks the code and activates Cedar
              Door.
            </p>
            <p>
              To build this yourself, add a variable called <b>code</b> to
              Garage. Connect Garage to Firehouse using Copy variable and write
              to <b>code</b>. Uncheck Active at start on Cedar Door. On the
              Firehouse → Cedar Door connection choose Activate zone and require{' '}
              <b>code</b> to equal <b>RAVEN</b>.
            </p>
            <button className="primary" onClick={example}>
              <Play />
              Open The Cutout
            </button>
          </section>
          <section className="sample">
            <h2>Who can see what?</h2>
            <p>
              Geofences, connections, participants, items and chats can each
              have an audience, a condition and a schedule. All enabled checks
              must pass. In Items & notes, expand Visibility, visits & points.
              For example, give Courier a variable named level with value 3.
              Choose Require a condition on a zone, check the viewing player’s
              level and choose At least 3. Players without that variable won’t
              see the zone.
            </p>
            <p>
              Use a geofence variable to reveal a place after a connection
              changes its value. Hidden zones and their items stay off the
              player’s map. Hiding a participant hides their name, chat
              messages, notes and activity from others. Players always see
              themselves. You can show a connection line on phones when both
              ends are visible.
            </p>
            <p>
              Choose Once for a start or end date, Every day for a daily window,
              or Selected weekdays for a weekly routine. Enable Alert when it
              appears for a banner. Tap Sound off in the Player to enable a
              short beep. Alerts require an open, visible Player and a live
              walk. Allow a few seconds for updates. Repeating a schedule leaves
              the expiration time unchanged.
            </p>
          </section>
          <section className="privacy">
            <h2>What gets shared?</h2>
            <p>
              The map uses OpenFreeMap tiles. During tests and published
              sessions, phones check GPS on the device. Supabase receives zone
              IDs, visit history, notes, chat messages and scores. Your GPS
              coordinates stay on your device. Anyone with a role link can act
              as that participant and see zone boundaries, names, messages,
              copied values and shared activity. The server filters the map,
              people, items, chats and activity by role and reported visits. The
              organizer can open any role link. Use sample data, keep links and
              exports private, and only open attachments from people you trust.
              Walk tests cannot verify someone’s physical presence.
            </p>
            <a href="#contact">
              Contact Charles <ArrowRight />
            </a>
          </section>
        </article>
      )}
    </div>
  )
}
export function Modal({ title, close, children }) {
  const dialog = useRef()
  useEffect(() => {
    const node = dialog.current
    node.showModal()
    return () => node.close()
  }, [])
  return (
    <dialog
      ref={dialog}
      className="sheet"
      aria-label={title}
      onCancel={(e) => {
        e.stopPropagation()
        e.preventDefault()
        close()
      }}
      onClick={(e) => {
        if (e.target === dialog.current) close()
      }}
    >
      <div className="sheet-body">
        <div className="row">
          <h2>{title}</h2>
          <button onClick={close} title="Close dialog">
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}
