# Vancouver Tonight

A 19+ Friday and Saturday guide for Granville, Gastown and Yaletown. Compare music, door prices, typical drinks and the curator’s verdict. Browse without an account. Sign in to save venues, report a visit or request a correction.

**[Open the interactive demo on GitHub Pages](https://sravneet368-del.github.io/vancouver-tonight/)** · [Try a demo role](https://sravneet368-del.github.io/vancouver-tonight/signin/) · [Review a venue](https://sravneet368-del.github.io/vancouver-tonight/venue/the-moose/)

The public demo uses 35 sourced profiles and labelled examples. Browse without signing in. Use fictional inputs when trying the demo roles. Bookmarks, reports and moderation changes stay in the current tab. The waitlist discards entered addresses. For the full Worker and database, [run locally](#run-locally).

**30-day pilot.** The deployment seed starts every nightly field at TBC. The screenshots are local examples from the Dec 26, 2026 operating night. A historical report median is separate from tonight’s cover.

<p>
  <img src="docs/screenshots/home-390.png" width="245" alt="Weekend lineup with a sample recommendation and unconfirmed cover">
  <img src="docs/screenshots/venue-390.png" width="245" alt="Venue details with the dated event source">
  <img src="docs/screenshots/report-390.png" width="245" alt="Compact signed-in report form">
</p>

[Mobile home](docs/screenshots/home-390.png) · [Venue](docs/screenshots/venue-390.png) · [Report](docs/screenshots/report-390.png) · [Sign-in](docs/screenshots/sign-in-390.png) · [Admin queue](docs/screenshots/admin-queue-390.png) · [Desktop](docs/screenshots/home-desktop.png)

## GitHub Pages review

The [public review](https://sravneet368-del.github.io/vancouver-tonight/) has no timed expiry. GitHub serves the root of the [gh-pages branch](https://github.com/sravneet368-del/vancouver-tonight/tree/gh-pages) over HTTPS. Keep Pages enabled and the repository public on GitHub Free. [GitHub Pages availability](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages)

1. Try a Friday or Saturday, filter by area and open a profile. Unknown values stay TBC. Example reports and verdicts carry sample labels.
2. To review moderation, choose **Sign in** and use the demo user. Save a venue and send a test report. Sign out from **Account**. In the same tab, choose the demo admin and open **Queue**.
3. Start a fresh tab directly from the review URL for an independent session. The demo also resets when the Vancouver weekend changes. Without JavaScript, guest and venue pages show a dated snapshot.

The [review build](review/build.mjs) uses the same React screens with a [browser-only data adapter](review/host.ts). It cannot test live Google sign-in, shared persistence or server authorization. The regular Vite build uses the Worker API. The two builds have separate output directories and offline caches.

After `npm ci`, run `npm run build:pages` and `npm run test:pages`. Use `npm run preview:pages` for a [local preview](http://127.0.0.1:8799/vancouver-tonight/). To verify the published site, run `TEST_GITHUB_PAGES=1 npm run test:pages`.

When a refresh is authorized, update a clean checkout of `gh-pages` with only the contents of `.local/pages-site/`, including `.nojekyll`. Remove obsolete build files in that checkout, review the staged files and push a normal commit. Never publish the parent `.local/` directory. Changes to `main` alone do not update the live review.

## Run locally

Use Node.js 24.13 or later with npm. Checked on Node 26.7.0 and npm 11.19.0. From the repository root on macOS or Linux, run

```sh
npm ci
npm run dev
```

Open [http://127.0.0.1:8787/](http://127.0.0.1:8787/) in Chrome or Firefox. The command type-checks the app, builds the PWA, applies local D1 migrations, seeds local examples and starts Wrangler. No Cloudflare login, Google client, environment file or remote database is required. The prepared workspace already has dependencies installed. Stop with **Control-C**.

For Safari or WebKit, use the same built assets and local database with **`npm run serve:https`** after setup. Open [https://127.0.0.1:8788/](https://127.0.0.1:8788/). This uses a temporary local certificate. Keep any exception limited to the local demo. The session cookie always stays Secure. If your browser rejects it, use the HTTP loopback in Chrome. Each origin has separate browser storage.

### Five-minute review

1. **Guest** · Try both dates. Search for The Moose and inspect the regular menu examples. Filter by a maximum cover, genre or late close. A count explains venues excluded by unknown facts. Check the night source, usual door policy, station, price range and approved comments on a profile.
2. **Member** · Tap a bookmark, confirm 19+ and choose **Continue as demo user**. Return to **Saved**, open the venue and add a report. On an upcoming date, **Try a demo report** makes a clearly marked rehearsal. Review the pending state and edit it in **Account → My reports**. Try a correction request.
3. **Curator** · Sign out, then choose **Continue as demo admin**. In **Queue**, approve a report and review a claim. Inspect **Tonight**, **Venues**, **TBC** and **Export**. The [curator guide](docs/CURATOR_GUIDE.md) includes the 40-row paste format and safe copy procedure.
4. **Back as a guest** · Check the updated anonymous report summary. Try **About → Join waitlist** with a test address such as `review@example.invalid`. Local entries stay on this machine. No email is sent.
5. **Offline** · After the first successful load, reload with the connection disabled. The shell and anonymous snapshot remain available. Live details return to TBC and writes require reconnection. Look for **Install app** or **Add to Home Screen** in a supported browser.

The two loopback identities are shared by local browser sessions. Use fictional inputs. Do not expose this server through a tunnel. The app uses Vancouver opening dates, switches at 4 am by default, honours confirmed later closes and accepts reports until noon the following day. Thursday visitors see the publication notice.

### Commands and state

| Command | Effect |
| --- | --- |
| `npm run dev` | Full local startup. Rerun after the weekend changes to rotate examples. |
| `npm run serve` | Serve the existing build and local database without reseeding. The wrapper runs `wrangler dev --local --ip 127.0.0.1 --port 8787` under an isolated profile. |
| `npm run watch` | Rebuild frontend assets during edits in a second terminal. Wrangler watches Worker changes. |
| `npm run db:setup` | Apply migrations and seed D1 locally. Individual steps are `npm run db:migrate` and `npm run db:seed`. |
| `npm run db:clean-samples` | Remove flagged nightly entries, sample users, sample reports including rehearsals, and sample claims. Use `npm run serve` afterwards to keep samples out. |
| `npm run db:production-sql` | Generate `.local/seed-production.sql` with venue inserts only. Makes no remote call. |
| `npm run sources` | Regenerate the [evidence register](docs/DATA_SOURCES.md) after editing the seed. |
| `npm run build` | Strict TypeScript checks and Vite build into `dist/`. |
| `npm run check:worker` | Compile a disposable production-like Wrangler bundle with placeholder secrets and `--dry-run`. Requires built assets. No upload. |
| `npm test` | Node unit and Worker integration tests with an in-memory SQLite adapter and local OIDC fixtures. |
| `npm run check` | Build, Worker dry run, source consistency, unit/integration tests and Chromium browser tests. |
| `npm run test:webkit` and `npm run test:firefox` | Other engines. Run sequentially after the build. Service-worker inspection and automated accessibility checks run in Chromium. |
| `npm run screenshots` | Recreate the six PNGs from the current build using an isolated local D1 database. Dates reflect the run. |

First browser test on a fresh machine may require `npx playwright install chromium firefox webkit`. Browser tests use loopback port 8797, inspector 9297 and disposable stores in `.local/`. The review database lives under `.wrangler/state/`. If old assets persist, close other tabs and clear site data only for the local origin. The SQLite state is independent of browser storage.

Repeat seeding inserts missing rows and preserves curator edits. To launch without examples in the prepared workspace, stop the server and run `npm run db:clean-samples && npm run serve`. Ordinary demo-member writes and waitlist tests are separate from the built-in fixtures.

## Repository map

| Path | Contents |
| --- | --- |
| [shared/config.ts](shared/config.ts) | Working product name, description, areas and common limits. Vite builds the HTML and manifest from this name. |
| [src/](src/) | Mobile-first React routes, original SVG artwork, locally served fonts, member screens and lazy curator UI. |
| [shared/](shared/) | Data contracts, Vancouver time, filters, expiry, form and bulk input validation. |
| [worker/](worker/) | API routing, origin and CSRF checks, Google provider, sessions, public catalog, community and admin operations. |
| [wrangler.toml](wrangler.toml) · [migrations/](migrations/) | Local bindings `DB` and `ASSETS`, static-first SPA routing and the D1 SQL schema. |
| [data/](data/) · [scripts/](scripts/) | Verified venue profiles, source notes, one sample inventory, repeatable seed and isolated local tooling. |
| [vite.config.ts](vite.config.ts) · [public/](public/) | Install assets, versioned offline cache, icons and browser security headers. |
| [tests/](tests/) | Unit, authorization, OIDC and browser coverage. See [working rules](AGENTS.md) before changes. |

[Decisions](docs/DECISIONS.md) · [Sources](docs/DATA_SOURCES.md) · [Curator guide](docs/CURATOR_GUIDE.md) · [30-day pilot](docs/PILOT_30_DAY.md) · [Launch drafts](docs/LAUNCH_CONTENT.md) · [Security and privacy](docs/SECURITY_AND_PRIVACY.md) · [Final report](docs/FINAL_REPORT.md)

## Owner launch checklist

**These are future owner actions for a live backend.** The GitHub Pages review works without these steps. The steps below create personal resources and ultimately make a public site. Use an isolated personal browser profile and a free personal Cloudflare account. Never use an employer identity, tenant, licence or payment method. Stop if a step asks for billing, a purchase, unapproved access or a domain you cannot verify.

### 1. Establish the personal Worker address

In the [Cloudflare dashboard](https://dash.cloudflare.com/), sign in personally. If needed choose **Sign up**, complete personal verification, then open **Workers & Pages** on the free plan. Use **Your subdomain** to read or choose a unique free [workers.dev subdomain](https://developers.cloudflare.com/workers/configuration/routing/workers-dev/). Only the personal owner should do this. The Worker address is `https://vancouver-tonight.YOUR-SUBDOMAIN.workers.dev`.

From this repo in a fresh macOS terminal, use the function below to keep the personal Wrangler session separate from existing profiles. It invokes the locked local Wrangler CLI. Run the remaining commands in this same shell and keep `.local/` private.

```sh
umask 077
mkdir -p .local/founder-profile
personal_pilot_wrangler() {
  env -i PATH="$PATH" HOME="$PWD/.local/founder-profile" \
    XDG_CONFIG_HOME="$PWD/.local/founder-profile" TMPDIR="${TMPDIR:-/tmp}" \
    WRANGLER_SEND_METRICS=false WRANGLER_LOAD_DOT_ENV=false \
    node node_modules/wrangler/bin/wrangler.js "$@"
}
personal_pilot_wrangler login --browser=false
```

Open the printed OAuth link only in the personal profile, approve the personal authorization, then run `personal_pilot_wrangler whoami`. Stop if account ownership is unclear. Replace the subdomain below with the actual lower-case label. Leave off any trailing slash.

```sh
ORIGIN='https://vancouver-tonight.YOUR-SUBDOMAIN.workers.dev'
printf '%s\n' "$ORIGIN/api/auth/google/callback"
```

### 2. Create the Google OAuth web client

1. In the personal [Google Cloud console](https://console.cloud.google.com/), choose the project selector → **New Project** → enter a personal pilot project name → **No organization** → **Create**. Select that project. Keep billing disabled.
2. Open **Google Auth platform → Branding → Get started**. Set the application name and personal support email. Choose **External** under Audience. Enter a personal contact email, review the terms and finish **Create**. Avoid the irreversible Personal audience option for a multi-user pilot.
3. Under **Audience → Test users → Add users**, add your own personal Google account and save. Keep the client in testing while verifying sign-in. Under **Data Access → Add or Remove Scopes**, select only `openid` and `https://www.googleapis.com/auth/userinfo.email`, then **Update → Save**. The code requests `openid email`.
4. Under **Clients → Create client → Web application**, give it a label. Leave **Authorized JavaScript origins** empty. In **Authorized redirect URIs → Add URI**, paste the exact output printed above, for example `https://vancouver-tonight.YOUR-SUBDOMAIN.workers.dev/api/auth/google/callback`. No wildcard, trailing slash, preview or local URI. Click **Create**.
5. Store the client ID and secret privately when shown. Do not put any credential in source, frontend variables, a terminal argument, a screenshot or Git. See [Google’s consent setup](https://developers.google.com/workspace/guides/configure-oauth-consent), [web client steps](https://developers.google.com/workspace/guides/create-credentials) and [server flow](https://developers.google.com/identity/protocols/oauth2/web-server).

### 3. Create D1 and prepare the production config

Create the database **once**. Western North America is a [location hint](https://developers.cloudflare.com/d1/configuration/data-location/). Copy the resulting `database_id` UUID. If the resource already exists in the intended personal account, use its UUID instead of creating another.

```sh
personal_pilot_wrangler d1 create vancouver-tonight --location=wnam --update-config=false
D1_UUID='PASTE_THE_DATABASE_UUID'
npm run config:production -- "$D1_UUID" "$ORIGIN"
git check-ignore wrangler.production.toml
```

The generated, ignored config sets production mode, the real D1 ID and `APP_ORIGIN`. It requires both Google secrets. Check the values locally. Leave the tracked template in local mode. If the template changes, regenerate the ignored file before the next release.

### 4. Apply the schema and seed only verified profiles

```sh
npm run check
npm run db:production-sql
personal_pilot_wrangler d1 migrations apply DB --remote --config wrangler.production.toml
personal_pilot_wrangler d1 execute DB --remote --config wrangler.production.toml --file .local/seed-production.sql
personal_pilot_wrangler d1 execute DB --remote --config wrangler.production.toml \
  --command "SELECT (SELECT count(*) FROM venues) AS venues, (SELECT count(*) FROM tonight) AS nights, (SELECT count(*) FROM users) AS users, (SELECT count(*) FROM reports) AS reports"
```

For a first clean seed expect **35 venues and zero nights, users and reports**. If those counts differ, inspect the selected database before continuing. Local seed files must never be imported into hosted D1. See [migrations](https://developers.cloudflare.com/d1/reference/migrations/) and [D1 CLI commands](https://developers.cloudflare.com/d1/cli-commands/).

### 5. Load both secrets and deploy only when ready

The next command prepares a private two-line file. Fill in the two values in your editor. The app origin already belongs in the generated config. The names-only template is [here](.env.example).

```sh
if [ ! -e .local/worker-secrets.env ]; then
  grep '^GOOGLE_' .env.example > .local/worker-secrets.env
fi
chmod 600 .local/worker-secrets.env
git check-ignore .local/worker-secrets.env
nano .local/worker-secrets.env
```

Confirm the venue register, 19+ copy, privacy and removal process, release timing and personal account. The following [Wrangler secrets command](https://developers.cloudflare.com/workers/configuration/secrets/) publishes the Worker and static assets to workers.dev with both secrets in the initial version.

```sh
personal_pilot_wrangler deploy --config wrangler.production.toml --secrets-file .local/worker-secrets.env
```

Verify the printed URL equals `$ORIGIN`. Remove the temporary secret file after secure storage and a successful launch. For later rotation, generate the replacement in the same personal Google client, then use `personal_pilot_wrangler secret put GOOGLE_CLIENT_SECRET --config wrangler.production.toml` and paste at the prompt. For an ID change, use `GOOGLE_CLIENT_ID` with the same command. A secret update can create a new live version.

### 6. Promote only yourself and verify

1. Open the exact Worker URL in your personal profile. Verify guest browsing and the absence of demo controls, then confirm 19+ and use **Continue with Google**. Check the email in **Account**.
2. Open `$ORIGIN/api/me` in that signed-in browser. Copy only the `user.id` UUID. Never share the full response, session cookie or CSRF token.
3. Substitute that UUID below and inspect the returned ID and role. The condition excludes all sample and demo identities.

```sh
MEMBER_ID='PASTE_YOUR_OWN_USER_UUID'
personal_pilot_wrangler d1 execute DB --remote --config wrangler.production.toml \
  --command "UPDATE users SET role='admin' WHERE id='$MEMBER_ID' AND googleSub IS NOT NULL AND sample=0 RETURNING id,role"
```

4. Reload the app. Confirm **Admin** appears. Sign out, open a private window, and verify admin access is denied and the public guide contains no SAMPLE data. A redirect mismatch usually means the scheme, host or callback path differs. Check all three before making changes.
5. Before inviting others, review Google Auth platform **Branding**, homepage `$ORIGIN/`, privacy page `$ORIGIN/about`, authorized domains, **Audience** and **Verification Center**. Follow the current [brand verification requirements](https://developers.google.com/identity/protocols/oauth2/production-readiness/brand-verification). Move from testing to production through **Audience → Publish app** only after the owner is ready and provider requirements are met. A workers.dev address may present a domain-verification issue. Keep the pilot restricted if the provider requires proof you cannot supply for free.
6. Recheck the [curator schedule](docs/CURATOR_GUIDE.md), decide on [visitor measurement](docs/PILOT_30_DAY.md) and verify the first live night before sharing. The waitlist stores entries only. No mailer, ad network or automated outreach is connected.

## Free-tier operating limits

Cloudflare’s quotas can be shared by other personal projects. Check the actual account before launch. In the dashboard use **Workers & Pages → vancouver-tonight → Metrics** and **D1 → vancouver-tonight → Metrics → Row Metrics**. Watch peak Friday and Saturday usage, CPU and error outcomes.

| Budget | Symptoms and response |
| --- | --- |
| [Static assets](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/) · free and unlimited requests | The shell can still load during an API outage. Only `/api` and `/api/*` are Worker-first. Do not count page assets as API calls. |
| [Worker](https://developers.cloudflare.com/workers/platform/limits/) · 100,000 requests/day account-wide | Error 1027 or HTTP 429 on Worker-first paths. API access can stop until 00:00 UTC. Pause traffic promotion and check other projects. A 429 carrying the app’s hourly message is its own rate limit. |
| [CPU](https://developers.cloudflare.com/workers/observability/errors/) · 10 ms per request | Error 1102 can mean CPU or memory exhaustion. Check the outcome and CPU distribution. Investigate heavy paths before resuming promotion. |
| [D1](https://developers.cloudflare.com/d1/platform/pricing/) · 5M rows read, 100k written per day | Queries can fail until the daily reset. The app can show a temporary service error. Inspect scans, cache hit behavior and index maintenance. A single write may update multiple indexed rows. |
| [D1 storage](https://developers.cloudflare.com/d1/platform/limits/) · 500 MB per free database and 5 GB total | Writes or growth can stop at the applicable cap. Review retention and storage with the owner. Do not upgrade automatically. |

The shell, icons, fonts and JavaScript are static. The public weekend and a private session check start the app. The service worker can request one additional public snapshot at install. Sorting and filtering happen on the device. An anonymous guide is edge-cacheable for 45 seconds. The local bundle check validates packaging only. Measure real usage on the hosted account after an authorized launch.
