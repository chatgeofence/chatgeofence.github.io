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

## Move the domain

Namecheap remains the registrar. Until Cloudflare is authoritative, keep the live Pages records and check both deployments independently.

1. Onboard geofence.chat as a full zone on the Free plan. Review the DNS scan against the Namecheap records. Keep the four GitHub Pages apex A records, the www CNAME to chatgeofence.github.io and the GitHub ownership TXT record. Keep these website records DNS-only during the transition. Review any other records, including SPF, mail and DNSSEC, before switching. Namecheap free forwarding depends on its nameservers. The dedicated Gmail inbox is independent.
2. Enter only the nameservers assigned to this specific zone under Namecheap → Domain → Nameservers → Custom DNS. Confirm that Cloudflare reports Active and both HTTPS hosts still work.
3. Check that Cloudflare can present a trusted certificate for both hosts before switching website traffic. The certificate served by Pages and the one for workers.dev do not verify that step. Cloudflare issues [Universal SSL](https://developers.cloudflare.com/ssl/edge-certificates/universal-ssl/enable-universal-ssl/) after zone activation.
4. Use separate Worker custom domain entries for geofence.chat and www.geofence.chat. Review `npx wrangler triggers deploy --dry-run --show-diff` and any record conflicts before confirming. Only the web records should change. Leave the ownership TXT and mail records in place. Never place a Cloudflare API token in the repository.
5. Verify that www links, including a link to #studio, land on the secure apex. The Worker redirects the app entry point to keep drafts on one origin. The _redirects rule supports cached Pages HTML that still uses /studio-assets/. Test browser sign-in, location permissions, files, template movies and player invites. Keep Pages available during the transition.

## Enable verified email later

The default release keeps username signup and login with the existing validation hook. Do not change confirmation settings for the old signup form. Legacy username aliases have no inbox. Existing users should keep their original login and a password manager.

1. Configure and verify a [custom SMTP sender](https://supabase.com/docs/guides/auth/auth-smtp) in Supabase Auth. Configure the sending domain’s DNS records per the chosen mail provider. Use Gmail for replies if desired. Incoming forwarding alone cannot send verification emails.
2. Test on an isolated project before cutover. Keep the production Site URL and the exact return URL at https://geofence.chat/. Configure email confirmation and test delivery, password reset, expired links and current-password enforcement. Supabase PKCE links must be opened in the same browser where the flow started.
3. During a coordinated cutover, enable email confirmation in hosted Auth and set `enable_confirmations = true` in supabase/config.toml. Apply `supabase/launch/email-auth.sql` to replace only the before-create validation hook. It is deliberately outside normal migrations. Build and deploy both sites with `VITE_EMAIL_AUTH=true`. Never store mail credentials in Vite variables.
4. Optionally set up the Google provider in Supabase, including its exact OAuth callback URL. Enable `VITE_GOOGLE_AUTH=true` only after verifying that provider. Keep both flags consistent for later releases. Existing username logins must continue to work. Verify the owner and preserve the original user ID before converting any legacy account to a real email.
5. Before opening enrollment more broadly, test mail limits and abuse controls, define data retention and removal procedures, and review privacy notices. Account removal currently requires administrator help. No transactional email or social provider is enabled by this release.
