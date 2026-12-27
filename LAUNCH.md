# Geofence.chat preview operations

The public homepage is at [geofence.chat](https://geofence.chat/). Studio is at [#studio](https://geofence.chat/#studio). Guests can design and export projects. Sign in to save copies, test on phones or redeem a publishing pass. There is no checkout, automatic renewal or outbound mail job.

## Review early access and feedback

Open the Supabase SQL editor for the Geofence.chat project with an administrator account. Submissions can contain personal information. Keep the results out of the public repository, logs and issue tracker.

```sql
select id, created_at, kind, creator, email, message
from private.launch_requests
order by created_at desc limit 50;
```

A null creator means the person submitted the form while signed out. Email addresses in the form are unverified. Confirm control of the intended creator account before issuing a pass. The pilot list keeps one submission per normalized address. Feedback is stored separately. Handle removal requests at chatgeofence@gmail.com and verify ownership before changing account data.

## Give one creator a pilot pass

Find the creator’s user ID in Authentication → Users. Replace both placeholders. Use a unique stable reference per grant. Repeating the same reference cannot create a second pass. Run only from a trusted admin session.

```sql
insert into private.publish_passes (owner,source,reference)
values ('<creator-uuid>'::uuid, 'pilot', 'pilot:<unique-grant-id>')
on conflict (reference) do nothing
returning id,issued;
```

The creator can refresh **My projects → Passes**, then publish a saved copy. The server validates ownership and consumes one pass in the same transaction as creating or extending the run. The 24-hour test feature stays separate. An expired publication keeps its title and dates in history. Role links stop working on expiry. The hourly cleanup removes expired runs and their active player data. The hosted database limits on active walks include both tests and publications. Leave the private schema outside the Data API exposed schemas.

Use `tests/creator.sql` in the SQL editor to exercise authorization, scheduling, invitations, extension, expiry and revocation in one rolled-back transaction. Run the entire file together. For future payments, issue a checkout pass only from a verified successful server-side payment notification. Use a unique order reference across retries. No payment provider is configured.

## Deploy from VS Code

1. With Node 24 installed, run `npm ci`, `npm test`, then `npm run stage`. Staging builds the Worker assets, refreshes the video length table and prepares the generated Pages files. Use `npx playwright install chromium` once or set STUDIO_CHROME to your browser executable. Run `npm run e2e`.
2. For Cloudflare, check `npx wrangler whoami`, then run `npm run deploy`. The [Worker preview](https://geofence-studio.chatgeofence.workers.dev/) serves only the build in dist. A small Worker handles video byte ranges so mobile players can seek. The generated media lengths must match the files in the same release. To verify the live version in PowerShell, set `$env:STUDIO_URL='https://geofence-studio.chatgeofence.workers.dev/'` and run `npm run e2e`. Clear the variable to resume local tests.
3. For GitHub Pages, commit source, index.html, studio-assets and scripts/film-sizes.json together and push to main. A push to GitHub updates Pages independently of the Wrangler deployment. Leave CNAME and .nojekyll in place while Pages is the fallback. For a rollback, redeploy a known-good build and revert the corresponding Pages release. Preserve database history and saved copies.
4. The two origins share account snapshots. Browser drafts and sessions are local to each origin. Use **Save a copy** or **Export JSON** before moving between sites.

## Domain and HTTPS

Namecheap remains the registrar. Cloudflare hosts DNS for geofence.chat on the Free plan. Namecheap free forwarding depends on its nameservers. The dedicated Gmail inbox is independent.

- The `geofence-studio` Worker has two [routes](https://developers.cloudflare.com/workers/configuration/routing/routes/) for `geofence.chat/*` and `www.geofence.chat/*`. These use the existing GitHub Pages records. Keep the four apex A records and the www CNAME to chatgeofence.github.io. The ownership TXT and mail records are separate.
- Confirm [Universal SSL](https://developers.cloudflare.com/ssl/edge-certificates/universal-ssl/enable-universal-ssl/) for both names. To send traffic to the Worker, set the four A records and the www CNAME to **Proxied** in Cloudflare DNS. When set to **DNS only**, browsers go directly to Pages. Never place a Cloudflare API token in the repository.
- Use `npx wrangler triggers deploy --dry-run --show-diff` to check route changes before applying them. Deploy website updates with `npm run deploy`. Keep GitHub Pages synchronized as a manual fallback and monitor its certificate separately.
- Verify that www links, including a link to #studio, land on the secure apex. Check the HTTPS certificate, browser sign-in, location permissions, files, videos and player invites. The Worker serves its homepage from / with scripts under /assets/. The _redirects rule also supports Pages HTML that uses /studio-assets/.
- To roll back a Worker release, redeploy a tested version. Before switching DNS back to **DNS only**, confirm the Pages origin has a valid certificate for both hosts and the correct build. Keep the Cloudflare nameservers unchanged.

## Email confirmation and password recovery

New accounts use an email address and password. Existing creators can still sign in by username. Their internal addresses end in `@studio.invalid` and cannot receive mail. A new account has a different owner ID and cannot open the original projects. Verify ownership and preserve the existing ID before changing any legacy account.

- **Delivery** uses [Resend's Supabase integration](https://supabase.com/partners/catalog/resend). Keep the sending domain `auth.geofence.chat` verified in Resend and preserve its DNS records in Cloudflare. Check Authentication → Emails → SMTP Settings in Supabase. Keep credentials in the hosted integration. Never include a sending key in Git or a browser build.
- **Signup and recovery** use the templates in `supabase/templates`. Both offer an eight-digit code or a one-time link, valid for 15 minutes. Use the link in the same browser on the production site where the request started, or enter the code in the original form. Leave click tracking off. The production Site URL and allowed redirect point to https://geofence.chat/. Users can request another email after one minute.
- **Deployment** uses verified email by default. Keep email confirmation enabled. The migration `20261227164000_verified_email.sql` updates the existing before-create hook. On a new project, keep public enrollment closed until the hook, confirmation requirement, SMTP and redirect URLs are configured. Inspect the remote config diff before pushing. Recheck the one-minute interval after reconnecting Resend. Only use `VITE_EMAIL_AUTH=false` against an older username-only backend. Google sign-in remains disabled.
- **Testing** runs through `npm run e2e` with mocked Auth responses. For delivery diagnostics, use [Resend's test addresses](https://resend.com/docs/dashboard/emails/send-test-emails) and inspect the message status in Resend. Test with an inbox you control to check real delivery and layout. Never paste passwords, private links or codes into a ticket. Check both an existing login and a verified email login before changing account settings.
- **Before wider enrollment**, review Supabase and Resend sending limits, abuse controls, privacy notices and data retention. Account removal still requires administrator help.
