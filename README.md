# Geofence.chat Studio

[Home](https://geofence.chat/) · [Studio](https://geofence.chat/#studio) · [My projects](https://geofence.chat/#dashboard) · [Templates](https://geofence.chat/#templates) · [Tutorial](https://geofence.chat/#tutorial) · [Contact](https://geofence.chat/#contact)

Draw polygon boundaries on Map, connect them on Map or Logic, then simulate movement or invite phones to test a route. The public preview includes 24-hour walk tests and invitation-only publishing. No billing is enabled.

## Start a route

1. Choose **Open Studio** from the homepage to start on a blank map. Select **Draw first zone**, choose three or more corners, finish the polygon, name it and save. The location button centers the map once with permission. The crosshair accepts latitude, longitude. The menu on mobile opens project tools.
2. Add a second zone. Choose **Connect** and pick the source and destination in order. Configure an entry or exit event, team filter, optional source variable condition, and action. The diagram positions in Logic are independent of map coordinates.
3. Add a participant outside the zones. In **Simulate**, move a participant by clicking the map. Stop discards simulation state.
4. To explore the demo choose **Try demo** on a blank map or **Restore The Cutout** in the project menu. Visit Garage first to copy RAVEN into the Firehouse code variable. Enter Firehouse to activate Cedar Door. A different participant may complete the sequence.

## Project templates

Open **Templates** from the welcome panel, sidebar or New project dialog. Filter by topic or search for a feature, a stop or a role. Each card opens a shareable preview with a map, a walkthrough and a list of connections. The sample locations are fictional layouts in Austin, Texas.

| Topic | Five examples |
| --- | --- |
| Games | Cipher trail, Color relay, Split signal, Flag run, Mural bingo |
| Security | Patrol circuit, Visitor escort, Shift handover, Gate desk drill, Assembly rehearsal |
| Marketing | Coffee passport, Lunch drop, VIP preview, Sponsor sprint, Street team |
| Asset Tracking | Tool checkout, Parcel relay, Rental return, Crate sorting, Exhibit transfer |

Choose a name and, for timed examples, a schedule time zone. **Change location** places a chosen geofence at an address, coordinates or your device location with permission. It translates the remaining boundaries and participant markers while preserving neighborhood-scale distances. Review the map and choose **Move layout**, then **Use template**. The preview leaves the active draft alone until you apply the template. Export your current draft first if you want to keep it. Every copy receives fresh IDs and saves to this browser. Sign in and use **My projects → Save a copy** for an account snapshot.

Use the project name menu → **Move project** to reposition the whole layout later. Existing schedules keep their time zones. Select any individual zone to adjust it with **Move by address**. Check real-world boundaries and replace sample notes before sharing. Security examples are practice exercises. Asset Tracking uses participant phones and manual handoffs. No independent device tracking, attendance verification, physical access controls or automated coupon redemption are provided.

Recipes are in `studio/templates.js`. Each returns a standard Studio project. Test new examples with a walkthrough in `tests/template-routes.js`. The older `node tests/templates-live.mjs` script requires a username-only test backend and ends each walk. Remove its disposable account afterward.

### One-minute template demos

Every card in the [template gallery](https://geofence.chat/#templates) has a **Watch demo** button. Use a link like [Parcel relay](https://geofence.chat/#templates/parcel-relay/demo) to open the player directly. Each silent video illustrates a route through a miniature Austin neighborhood, with an animated Studio map and phone. **Use template** opens a preview without changing the active draft. The gallery loads covers on demand and only requests a movie when opened.

The 19 new stories live in `studio/walkthroughs.js`. Each beat specifies a participant, stop, shot order, text and optional Austin time. The renderer in `scripts/films/` samples Studio's movement and visibility rules. The shots use the real shapes, notes, permissions and points with illustrated locations and example conversations. Coffee Passport has its own timeline in `scripts/coffee/film.js`. The films share vector illustration and character code.

Install project dependencies, Playwright Chromium with AVC encoding, and FFmpeg. Set `FFMPEG` or `STUDIO_CHROME` to the executable path if needed.

- Run `node scripts/render-films.mjs --sheet parcel-relay` to inspect the cover and all shots in `node_modules/.cache/template-films/`.
- Run `node scripts/render-films.mjs parcel-relay split-signal` to export selected demos or omit the slugs for all 19. Each movie is 1280 × 720 at 24 fps.
- For Coffee Passport, `node scripts/render-coffee.mjs --stills 2 8 14 34 55` makes previews. `node scripts/render-coffee.mjs` renders the full movie using FFmpeg with libx264.
- Commit each matching `studio/media/<slug>.jpg` and `studio/media/<slug>.mp4` along with changes generated by `npm run stage`. The production build uses these same paths to avoid duplicate files on GitHub Pages.

## Place a geofence by address

Choose **Address** next to Draw zone, or **add by address** on a blank map. Submit a street address with city and state, a public place name, or latitude and longitude. Check the match and tap the preview to adjust its center if needed. Pick a circle, square, wide rectangle or tall rectangle, choose a size and select **Add geofence**. Sizes are in feet. Circle sizes are diameters. **Center map only** jumps to the result without adding anything. To move an existing zone, select it and use **Move by address**. Keep the original outline or select a new preset. Its ID, rules and variables stay intact.

All shapes use the existing editable version 1 polygons. Circles are approximated with 32 vertices. Address text is not added to exported JSON unless you put it in the zone name. Typed coordinates bypass address lookup. Map tiles still reflect the area in view.

For the prototype, the public Supabase function `zone-address` accepts explicit submissions from Studio without a user session. It uses the [U.S. Census geocoder](https://geocoding.geo.census.gov/geocoder/Geocoding_Services_API.html) for numbered addresses. Results can be along a street rather than a building center. For other searches and misses, the browser queries [Photon](https://github.com/komoot/photon) using OpenStreetMap data. Avoid confidential addresses. The tab reuses recent results for 15 minutes. The server stores aggregate counters only. Each provider is limited to one search per second across Studio and daily budgets are 1,500 Census requests and 60 occasional Photon requests. Use a dedicated provider before scaling. No public Nominatim endpoint is called.

Apply the address budget migration before deploying `zone-address` with the Supabase CLI. The Edge Function uses its own runtime environment for the budget RPC. The browser only uses the project’s publishable key. Changes to the shared provider module in `supabase/functions/zone-address/` require rebuilding Studio and redeploying the function.

## Accounts and storage

- A working draft stays in browser storage, separate for each account and the guest editor. The first sign-in on a browser can start with its guest draft. Signing out returns to the guest draft. Use a trusted device. Signing out does not wipe local drafts.
- **Export JSON** before clearing browser data, switching domains or replacing a draft. JSON includes coordinates, participant names, teams and variables. Use sample data.
- Create an account with an email and password. Enter the eight-digit code or open the link in the same browser within 15 minutes. Choose **Forgot password?** on the sign-in form to reset an email account. Existing username accounts still open their saved projects with their original login. Those accounts have no recovery email. Creating another account keeps its projects separate.
- **My projects → Save a copy** creates a private snapshot. Open a copy to edit it locally. Each account can store 100 copies of up to 3 MB each. A save is explicit, so edits never overwrite previous versions. Project access uses row-level security.

## Publishing in early access

Open **My projects → Save a copy**. Select **Publish** beside that copy. Start now or choose a future local date within 90 days. A pass covers 720 hours from the start. Repeating visibility schedules use the project’s time zone. Invites only work in the scheduled window.

**Published** lists scheduled, live, ended and expired projects. Select a participant to view their QR code and link. Each publication is a frozen version with its own state. An extension adds another 720 hours to the expiry time, keeping the same invitations and progress. Ending a publication revokes invitations and clears the run. Expired or ended projects need a fresh publication. Passes are single use and never renew automatically. Account removal is handled by request.

**Passes** lists availability and history. Early access and feedback forms store submissions privately. See [launch operations](LAUNCH.md) for reviewing requests, issuing a pass, email setup and deployment.

## Project style

Select the project name → **Project style**. Set an optional game title of up to 80 characters. A blank title follows the project name. Choose from Inter, Fredoka, Bitter, Barlow Condensed and Monospace, set the title between 20 and 44 pixels, then choose banner, text and button colors. The preview checks title contrast and the Player picks light or dark button text. **Save style** commits the design to this browser. Use **My projects → Save a copy** for a private snapshot. Undo, redo and **Reset style** work on the draft.

One PNG, JPEG or WebP of up to 500,000 bytes is accepted. The browser fits it into a transparent 256 × 256 square and saves one static PNG. The logo travels inside the project JSON, independent of the item attachment library. All players see the design. The project name stays available for managing saved copies. Existing walk tests keep their snapshot. Start a new walk to distribute changes.

The optional `appearance` object is included in the normal project size budget. Apply the project style migration before publishing. It freezes and validates each walk's appearance separately from the 500 KB logic limit and includes it only in the initial invitation response. The walk ID links to the style with cascading removal on revocation or expiration. Leave the field out to use the original layout. Local font licenses ship in `studio-assets`.

## Visibility and schedules

Expand **Visibility & schedule** on any geofence, connection or participant. For items, use **Visibility, visits & points**. Visibility defaults to everyone. Choose a list of players or hide from everyone. People always see themselves. Combine this with a viewing player's variable, team or a geofence variable. Comparisons are case-sensitive. Missing variables fail every comparison. **Has a value** requires a nonempty value. **At least** and **At most** compare decimal numbers.

A one-time window needs a start, an end or both. Daily and weekly windows repeat in the saved time zone and may have date limits. Openings are inclusive and closings exclusive. A Friday 9 PM to 2 AM window continues through early Saturday morning. During clock changes, the same local wall-clock rule applies to both occurrences of a repeated minute. In Simulate, **Preview time** uses the editor's local clock. Changing it starts a fresh simulation. The role selector and editable project remain available to the author.

**Alert when it appears** shows a banner for a newly visible place, participant, connection, item or chat room in an open Player. Sound starts muted. Players may enable it in the header. These alerts require a visible page and a connection. No background push, system alarm or extension to the 24-hour test is created. Walk notes support recipients, prior visits and scheduling without access to project variables.

In walk tests the server evaluates each invitation against the same snapshot and current shared state. Invisible zones cannot count as visits. A connection only runs for eligible players at a visible source, and can still write a variable that reveals its destination. The optional phone line and activity require both ends to be visible. Participant visibility filters peer lists, authored notes and activity. Visibility changes do not undo shared state, earned points, earlier downloads or visits. Avoid sharing sensitive data in names, messages and values. Private invitation links identify roles, and the organizer holds every link.

## Items and notes

Select a geofence and choose **Items & notes**. The quick note, HTTPS link and attachment can each stand alone or appear together. **Add item** updates the local draft immediately. Use **My projects** to save a cloud copy. Use the pencil to edit a saved item. The editor allows 25 items per zone and 250 per project.

**Visibility, visits & points** starts with everyone in the active zone. Choose any combination of participant roles and other geofences. Each participant must have visited all selected zones during the current simulation or walk. Points (0–9,999 per item) are credited automatically the first time the item appears for that role. Simulate uses its own temporary scores and visit history. Restart clears them. An item that references a participant or prerequisite must be updated before you can delete that participant or zone.

Anyone with an active walk invitation can use **Leave a note** inside an active zone. Choose a zone if several overlap. Notes and links can use the same visibility and visit settings. Each role can post 20 notes, with a limit of 100 per walk. These disappear when the walk ends. Only project authors can attach files or set rewards.

Visibility applies to the Player. Organizers have all role links. Project JSON and cloud snapshots contain all author notes, links, visibility settings and file references. Keep these private. Files stay in the signed-in author's account. Removing an item keeps the attachment for old copies. **Attach file → My files** reuses or permanently deletes it across copies and walks. Only open files and links from trusted people.

### Supabase setup for attachments

Create the private Storage bucket `zone-items` through the Storage API with `public: false`, `fileSizeLimit: 499999` and `allowedMimeTypes` set to `image/png`, `image/jpeg`, `image/webp`, `application/pdf`, `text/plain` and `audio/mpeg`. Apply the SQL migrations and deploy the `zone-file` Edge Function. Uploads are nonempty and smaller than 500,000 bytes. The bucket permits up to 100 files per account. Storage RLS limits direct reads, inserts and deletes to the author's folder.

The server filters each role's view, checks for a recent report of active zone membership and awards points inside the walk lock. Item contents stay out of shared activity. The Player sends its last accepted zone IDs on visible location polls, and downloads require another access check. The Edge Function uses its service credential only on the server. Keep the private schema out of the Data API. The server trusts the phone's membership report. Do not use this for sensitive materials or valuable prizes.

## Shared checklists

Select a geofence and open **Shared checklist**. Choose **Create checklist**, name the list, then add item names and quantities or leave it empty. Each row starts on **Manual**. For an automatic check, choose **On entry** and the specific participant who will carry that item. Use the list's **Visibility & schedule** to narrow the zone's audience. Choose **Save changes**. A zone can hold 50 rows, and a design can start with up to 250 rows across all zones.

For a store transfer, add one automatic row for the courier arriving. Keep the cartons, cups and other supplies manual for someone to confirm. In **Simulate**, move the courier into the destination. On a phone, open the participant link, start location and keep the Player visible. Everyone allowed to see the list inside the active zone can check or uncheck a row and add a new item with its quantity. Location is reported by the browser and can be inaccurate. An automatic check only records the assigned phone entering the zone.

The shared list belongs to one walk or publication. Changes refresh on other participating phones on the next sync. Unchecking an automatic row holds until another entry. Simulation changes are temporary. Saved copies and JSON exports keep the initial design. Start a new walk for design changes.

Deploy the checklist SQL migration before the updated Player. Run the rolled-back tests in `tests/checklists.sql` for access and shared state, then run the browser checks in `tests/checklists.spec.js`.

## Chat rooms

Choose the project name → **Chat rooms → New chat room**. Add a name and optional rules. **Whole map** works anywhere in this walk, including with location off. **One geofence** requires a current visit to that active zone. **Two connected geofences** also appears under **Connect → Chat between zones**. Both zones must be active and visible. Players in either can talk. In **One-way**, players must be in the starting zone to send. Leaving the room area or pausing location closes local chat.

Under **Access & schedule**, combine participant visibility, team, variables, required visits, schedules and alerts. **Who can send** limits posting to a subset of eligible players. For a map-wide announcement, add a participant for the host and select only that role as a sender. Give the host the corresponding link. A player only sees messages from participants currently visible to them. A newly eligible player can read earlier messages. Keep role links private and use nicknames.

Try **Simulate**, open **Chat**, send a message and switch participants. Restart or change the preview time to clear these local conversations. New walk tests each start empty. Copies and exports include room rules and omit conversations. Start a new test to distribute edits.

The walk chat migration adds a private table and a ticket-based `walk_chat` RPC. The server checks eligibility for discovery, reading and sending, using the same phone-reported zone membership as items. Chat stays out of shared activity. The last 30 messages per room are available until the walk ends. Text is limited to 500 characters and each role can send up to 10 messages in 10 seconds. Expiration blocks access immediately. The walk cleanup job removes expired data.

## Walk tests

**Test on phones → Create walk test** creates a 24-hour version with distinct QR codes and links for up to 24 participants, 100 zones and 250 rules, within 500 KB. Use one phone per role. A link grants control of that role. Keep links private. No player account is required. Use **End test** to revoke links. Expired runs are inaccessible immediately and cleared by the hourly database job.

Phones check GPS locally after permission. The first fix counts as entry into any occupied active zones. Stop location, hiding the page and closing it stop observation. The browser reports occupied zone IDs. It does not send device coordinates to Supabase. The map requests OpenFreeMap tiles for the visible area. Location is approximate and a client can misreport membership. Do not use this for access control, safety or proof of attendance.

The server serializes moves per run and shares the last 30 activity entries. Players see zone geometry, nicknames in activity, messages and copied variable values. Never put secrets or sensitive data in the project. The player polls every five seconds while visible and also reports zone transitions immediately. Edits to the original project do not change a running test.

## Development

Use Node 24 and npm. Run `npm ci` and `npm run dev`. Edit `studio/`. The JSON model in `studio/model.js` uses open rings of longitude/latitude pairs. Rules apply in array order on boundary changes in active zones. Keep the simulation and the SQL runtime aligned when adding actions.

Run `npm test` for model checks. For browser tests run `npx playwright install chromium`, `npm run build` and `npm run e2e`. Set STUDIO_CHROME to a compatible Chromium executable if needed. The legacy live scripts require a separate username-only test backend. Production rejects their disposable username registrations. On a compatible test project, `node tests/live.mjs` creates two Auth accounts and prints their IDs for cleanup. It tests sign-in, data isolation, shared state, file size boundaries, role visibility, downloads, scoring and revocation. The optional `node tests/chat-live.mjs` uses one disposable account to check room access, direction, retries, hidden authors, history, isolation, and walk revocation. Remove the printed test account after the run.

GitHub Pages serves main from the repository root. Run `npm run stage` before committing to regenerate index.html and studio-assets. Keep CNAME and .nojekyll. The publishable key in studio/cloud.js is public by design. Never commit server keys, passwords or local CLI state.

Supabase CLI configuration and migrations are in `supabase/`. Use a dedicated project and inspect the linked target and config diff before any remote deployment. The private schema must remain outside the Data API exposed schemas. Follow the [email setup notes](LAUNCH.md#email-confirmation-and-password-recovery) when configuring Supabase. The before-create hook validates new addresses. Require email confirmation before accepting real addresses. The runtime role has no login. Its access to projects and publishing passes is scoped by owner. Review legacy account recovery, abuse controls, privacy and hosting before commercial launch.

The prototype uses MapLibre, OpenFreeMap, OpenMapTiles, OpenStreetMap, React Flow, Three.js, Turf, Inter, QRCode.react, Lucide and Supabase. Sample boundaries are illustrative.
