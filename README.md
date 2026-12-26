# Geofence.chat Studio

[Open the prototype](https://chatgeofence.github.io/)

Draw geofences, connect them with directional rules and test a scenario before exporting the application definition as JSON. This is a public, client-side prototype. Use sample data.

## A two-minute tour

1. Select **Simulate**. With Courier selected, click **Garage** and then **Firehouse** on the map. Garage passes the code RAVEN to Firehouse. Entering Firehouse unlocks Cedar Door. **Stop** discards simulation changes.
2. Select **Draw zone**. Click at least three corners and finish by clicking the first corner or **Finish**. Name the zone, add variables and save. Drag white corners to adjust its boundary.
3. Select **Connect** and choose two zones in order. Choose an entry or exit event, an optional team filter and an action. Click any arrow to edit its rule.
4. Use **Logic** to rearrange the diagram or connect the right port of one zone to the left port of another. Diagram positions are independent of map coordinates.
5. **Participant** adds a simulated person at the next map click. Switch back to Select to drag people. The crosshair control jumps to latitude, longitude.
6. Use the project name menu to rename, start fresh or restore the demo. On phones the menu icon opens the sidebar.

## Keeping your work

One draft is stored in local storage per browser profile and origin. Export JSON before clearing browser data, changing devices, domains or projects. Import that file to resume. JSON includes names, coordinates, teams and variables. Avoid sensitive data. The map requests public map tiles from OpenFreeMap. No project contents are sent to a project server.

## Development

Use Node 24 and npm. Run `npm ci` then `npm run dev`. Edit the files under `studio/`. The model and simulation are in `studio/model.js`. Geometry is an open ring of longitude/latitude pairs. Version 1 evaluates one move at a time, fires only on boundary transitions in active zones, and evaluates matching rules in array order. Message actions appear in the activity log.

Run `npm test` for model checks. For UI tests run `npx playwright install chromium`, `npm run build`, then `npm run e2e`. Set STUDIO_CHROME to an existing Chromium executable if needed.

GitHub Pages serves the main branch root. Run `npm run stage` to regenerate index.html and studio-assets from the source before committing. Review the diff and publish only the intended files. Keep credentials outside the public repository.

## Next development milestones

- A separate Supabase project with sign-in, private project ownership, access policies and immutable published versions.
- A browser player with permission-based location updates, per-session state and server-side rule evaluation.
- Address lookup, templates, notification delivery, and billing with a defined access period. Decide whether to use one-time passes or subscriptions.
- Production hosting appropriate for a commercial service, followed by domain configuration.

The prototype uses MapLibre, OpenFreeMap, OpenMapTiles, OpenStreetMap, React Flow, Turf, Inter and Lucide. The sample venue boundaries are illustrative.
