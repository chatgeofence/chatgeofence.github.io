# Geofence.chat Studio

[Studio](https://geofence.chat/) · [Tutorial](https://geofence.chat/#tutorial) · [Contact](https://geofence.chat/#contact)

Draw polygon boundaries on Map, connect them on Map or Logic, then simulate movement or invite phones to test a route. The application is a prototype for informal walk tests. No billing is enabled.

## Start a route

1. New visitors start on a blank map. Select **Draw first zone**, choose three or more corners, finish the polygon, name it and save. The location button centers the map once with permission. The crosshair accepts latitude, longitude. The menu on mobile opens project tools.
2. Add a second zone. Choose **Connect** and pick the source and destination in order. Configure an entry or exit event, team filter, optional source variable condition, and action. The diagram positions in Logic are independent of map coordinates.
3. Add a participant outside the zones. In **Simulate**, move a participant by clicking the map. Stop discards simulation state.
4. To explore the demo choose **Try demo** on a blank map or **Restore The Cutout** in the project menu. Visit Garage first to copy RAVEN into the Firehouse code variable. Enter Firehouse to activate Cedar Door. A different participant may complete the sequence.

## Place a geofence by address

Choose **Address** next to Draw zone, or **add by address** on a blank map. Submit a street address with city and state, a public place name, or latitude and longitude. Check the match and tap the preview to adjust its center if needed. Pick a circle, square, wide rectangle or tall rectangle, choose a size and select **Add geofence**. Sizes are in feet. Circle sizes are diameters. **Center map only** jumps to the result without adding anything. To move an existing zone, select it and use **Move by address**. Keep the original outline or select a new preset. Its ID, rules and variables stay intact.

All shapes use the existing editable version 1 polygons. Circles are approximated with 32 vertices. Address text is not added to exported JSON unless you put it in the zone name. Typed coordinates bypass address lookup. Map tiles still reflect the area in view.

For the prototype, the public Supabase function `zone-address` accepts explicit submissions from Studio without a user session. It uses the [U.S. Census geocoder](https://geocoding.geo.census.gov/geocoder/Geocoding_Services_API.html) for numbered addresses. Results can be along a street rather than a building center. For other searches and misses, the browser queries [Photon](https://github.com/komoot/photon) using OpenStreetMap data. Avoid confidential addresses. The tab reuses recent results for 15 minutes. The server stores aggregate counters only. Each provider is limited to one search per second across Studio and daily budgets are 1,500 Census requests and 60 occasional Photon requests. Use a dedicated provider before scaling. No public Nominatim endpoint is called.

Apply the address budget migration before deploying `zone-address` with the Supabase CLI. The Edge Function uses its own runtime environment for the budget RPC. The browser only uses the project’s publishable key. Changes to the shared provider module in `supabase/functions/zone-address/` require rebuilding Studio and redeploying the function.

## Accounts and storage

- A working draft stays in browser storage, separate for each account and the guest editor. The first sign-in on a browser can start with its guest draft. Signing out returns to the guest draft. Use a trusted device. Signing out does not wipe local drafts.
- **Export JSON** before clearing browser data, switching domains or replacing a draft. JSON includes coordinates, participant names, teams and variables. Use sample data.
- Supabase Auth uses username and password. The email field holds a non-deliverable username alias under studio.invalid. An Auth hook enforces the format at registration. Password changes require the current password. No recovery email is available. Use a password manager.
- **My projects → Save a copy** creates a private snapshot. Open a copy to edit it locally. Each account can store 100 copies of up to 3 MB each. A save is explicit, so edits never overwrite previous versions. Project access uses row-level security.

## Walk tests

**Test on phones → Create walk test** creates a 24-hour version with distinct QR codes and links for up to 24 participants, 100 zones and 250 rules, within 500 KB. Use one phone per role. A link grants control of that role. Keep links private. No player account is required. Use **End test** to revoke links. Expired runs are inaccessible immediately and cleared by the hourly database job.

Phones check GPS locally after permission. The first fix counts as entry into any occupied active zones. Stop location, hiding the page and closing it stop observation. The browser reports occupied zone IDs. It does not send device coordinates to Supabase. The map requests OpenFreeMap tiles for the visible area. Location is approximate and a client can misreport membership. Do not use this for access control, safety or proof of attendance.

The server serializes moves per run and shares the last 30 activity entries. Players see zone geometry, nicknames in activity, messages and copied variable values. Never put secrets or sensitive data in the project. The player polls every five seconds while visible and checks for updates on zone transitions. Edits to the original project do not change a running test.

## Development

Use Node 24 and npm. Run `npm ci` and `npm run dev`. Edit `studio/`. The JSON model in `studio/model.js` uses open rings of longitude/latitude pairs. Rules apply in array order on boundary changes in active zones. Keep the simulation and the SQL runtime aligned when adding actions.

Run `npm test` for model checks. For browser tests run `npx playwright install chromium`, `npm run build` and `npm run e2e`. Set STUDIO_CHROME to a compatible Chromium executable if needed. The optional `node tests/live.mjs` test creates two real, disposable Auth accounts on the configured project and prints their IDs for cleanup. Run it only against a project you administer. It tests sign-in, data isolation, shared state and revocation.

GitHub Pages serves main from the repository root. Run `npm run stage` before committing to regenerate index.html and studio-assets. Keep CNAME and .nojekyll. The publishable key in studio/cloud.js is public by design. Never commit server keys, passwords or local CLI state.

Supabase CLI configuration and migrations are in `supabase/`. Use a dedicated project and inspect the linked target and config diff before any remote deployment. The private schema must remain outside the Data API exposed schemas. Auth settings depend on the username validation hook. Apply the migrations before pushing Auth configuration. The runtime role has no login and only manages test data. Revisit account recovery, abuse controls, privacy and hosting before commercial launch.

The prototype uses MapLibre, OpenFreeMap, OpenMapTiles, OpenStreetMap, React Flow, Turf, Inter, QRCode.react, Lucide and Supabase. Sample boundaries are illustrative.
