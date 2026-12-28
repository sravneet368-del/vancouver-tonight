# Pilot decision log

## Scope and setup · 2026-12-27

- Built in a new nested Git repository so the surrounding workspace stays untouched. Used a project-only neutral commit identity. The conditional private GitHub push is the single authorized external write. Verify the specified personal CLI login and private visibility before pushing. No remote Cloudflare work or Google login during this sprint.
- Use npm and a lockfile, TypeScript, Vite static output, one Wrangler Worker and local D1. Isolate local Wrangler state from any host profile. No external fonts, images, analytics, messaging or map embeds. A link out to a public source is deliberate.
- Checked [asset routing](https://developers.cloudflare.com/workers/static-assets/routing/worker-script/), [bindings](https://developers.cloudflare.com/workers/wrangler/configuration/), [D1 batches](https://developers.cloudflare.com/d1/worker-api/d1-database/), [migrations](https://developers.cloudflare.com/d1/reference/migrations/), [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/), [D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/) and [limits](https://developers.cloudflare.com/d1/platform/limits/) before implementation. Use static-first routing with explicit API paths and parameterized queries. Use D1 batches for multi-statement atomic writes.
- Checked [Google web-server OAuth](https://developers.google.com/identity/protocols/oauth2/web-server), [OIDC](https://developers.google.com/identity/openid-connect/openid-connect), [ID verification](https://developers.google.com/identity/gsi/web/guides/verify-google-id-token) and the [live discovery document](https://accounts.google.com/.well-known/openid-configuration). Use authorization code, S256 PKCE, state and nonce. Keep provider tokens out of storage and use the stable subject as the identifier.
- A local Node time-zone database returned UTC−8 for December 2026. [B.C. adopted permanent UTC−7](https://news.gov.bc.ca/releases/2026AG0013-000209) after the March 8, 2026 change. Use explicit Pacific offsets from that transition onward so the Worker, phone and curator agree even on older devices. Preserve historical daylight saving rules for earlier dates.

## Venue research

- Settled on 35 public names and street addresses, with 18 on or close to Granville, 11 in the Gastown cluster and six in Yaletown. Include pubs, music rooms and lounges to offer different types of night out. Keep the age notice separate from the event’s own policy. Use a block-level rail suggestion from the TransLink map. No real-time transport predictions.
- Prefer venue pages, supplemented by local tourism directories, promoters and public event listings. Drop closure conflicts and locations outside the cluster. Record details, reasons and the exact menu selection in [the source register](DATA_SOURCES.md), generated from the seed and notes. Use TBC instead of timeboxing into a guess.
- Keep price ranges as CAD with up to two decimals. A single verified menu price can serve as both bounds and is displayed as one figure. No regular charge inferred from a free-before offer. Never convert a range of ticket prices to a cover charge.

## Database and local examples

- Store normalized records with small JSON arrays for tags and links. SQLite constraints backstop the API, including foreign keys, a per-user venue/night key and source requirements. Use SQL NULL for unknown values and keep free entry as numeric zero. Use 24-hour venue clocks and millisecond instants.
- Aggregate across the pilot’s approved reports, including the last reported night and both middle values for an even median. Count drinks bought as a number. Pre-drinks and the count of drinks stay out of the public feed. Keep comments to 160 characters.
- Production seeding emits an ignored venue-only SQL file for later explicit remote use. Local fixtures add three illustrative verdicts, five approved and two pending surveys from the prior week, and one correction. They use reserved test domains and are removable together. On a new local seed night, rotate example dates without overwriting real curator rows. Only date-matched public facts are included. Neither a waived charge nor a listing for an advance ticket establishes a current walk-up price.
- Local checks applied the schema and ran the seed twice against Wrangler D1. Counts stayed at 35 venues, three examples and seven reports. Verified idempotence and foreign-key behavior independently with SQLite.

## Identity and privacy defaults

- Use Google’s web client and only openid/email. Server-side code exchange, a short-lived host-only cookie for nonce, state and PKCE, jose ID-token verification and a fixed origin. Discard Google tokens. Never assign privileges based on email. Keep display names private and editable, with a neutral default.
- Require a 19+ acknowledgment on each sign-in. No identity document, phone, age or date of birth stored. Clients receive a 14-day opaque Secure, HttpOnly, SameSite=Lax cookie. Store a SHA-256 digest in D1 and derive a separate form token. Require matching Origin and an explicit JSON request header on all mutations. The OAuth callback instead checks the protected state cookie.
- Default to local-only loopback. Reject an incorrectly configured hosted environment. Production requires its exact HTTPS origin and refuses demo routes and demo sessions. Local demo roles are synthetic and never involve a login to another service.
- Use a same-process SQLite adapter for deterministic Worker integration tests and a separate real Wrangler database for browser tests. Use an in-memory signing key and simulated Google token endpoint for offline OIDC verification.

## Worker and discovery behavior

- Two initial requests, one for the public weekend and one uncached account check. Both nights share the same profiles. Filter and sort locally. Cache only the anonymous guide in production for up to 45 seconds and apply closing-time expiry on both sides. Load the latest 30 anonymous approved reports on demand. Never cache account or moderation responses.
- Sort by verdict, then labelled Featured for ties, then name. Only confirmed nightly genres, cover and closing times qualify for their respective filters. Usual genres remain searchable. Unknowns that would otherwise qualify are counted once, with the missing fields listed.
- Reports can be entered on the local date through 11:59 am the following day. Editing returns a report to pending and clears obsolete flags. Deletion always stays available. A local user can explicitly rehearse on an upcoming weekend date. Such a report is marked SAMPLE. No production date override.
- Per fixed hour, allow 12 report submissions or edits, three claims and 12 comment flags per member. Use eight waitlist attempts and 25 Google starts per network address, storing only an hourly digest. Clean expired counters on new activity. No waitlist lookup, duplicate disclosure or public display names. Account deletion also removes a matching waitlist email.
- Use explicit moderation, 100 queued rows at a time, and a reviewer action to clear flags. Export only venue data, tonight data and public summaries. CSV represents the selected night and JSON the weekend. Escape spreadsheet formulas. Google-backed signups and non-fixture reports have separate counts. Copy-last-week carries over only a roster, preserves existing work, and resets all night fields including sources.

## Frontend and PWA

- Design for 390px first. Use a dark, high-contrast palette, one lime action colour, an original illustrated Vancouver skyline and original SVG music icons. No venue photographs. Bundle Archivo and DM Sans locally through Fontsource. Use the same working title for the wordmark, page and generated web manifest.
- Use real routes with static fallback, a bottom mobile navigation bar and a three-column desktop layout. Keep search and filters in memory, a linkable venue/date and a direct route back after sign-in. Favourites are bookmarks. Display the regular beer range first when available, otherwise cocktails. The detail page lists both.
- Install a versioned offline shell and retain only the latest public guide for connection loss. Offline shows its snapshot date and removes all nightly details. No private API, public comment or token storage in the service worker. Require connectivity to write. Use responsive images from code and PNG app icons rendered at build time.

## Curator interface

- Give moderators a separate report and claim inbox, with flagged comments first. A compact editable table on desktop and expanding rows on phones share a single validated batch. Pasted tab-separated rows replace complete rows only after review. A last-week copy only prepares empty rows. Keep data in memory when switching admin sections and prompt on browser unload with pending work.
- Add a protected venue-create action with duplicate detection, in addition to editing. Refresh the curator view without the public edge cache after writes. Label feature placement wherever the public sees it. Queue review stays separate from editing a venue, including any proposed corrections.

## Browser and layout checks

- Use Playwright with fresh isolated local D1 stores for Chromium, Firefox and WebKit. Exercise the offline service worker and automated accessibility rules in Chromium. Keep the latter separate from manual visual inspection. Include a narrow 320px viewport through 1920px in the layout checks.
- WebKit would not persist the required Secure cookie over loopback HTTP here. Retained cookie protections and added a local-only HTTPS command for that engine. Ignore the temporary certificate only inside the WebKit test context.
- Fixed a demo admin redirect race by finishing the sign-in action before routing. Preload an anonymous snapshot at service-worker installation for first-visit offline use. Keep the skyline inside its container at every width and use static text for desktop editor row labels. Review the 390px form with the submission control in view.

## Overnight links

- Keep the Sunday 04:00 default changeover. From then to noon, include any Saturday entry that has a later confirmed close in the same D1 query. A separate after-hours link keeps it available up to the actual close. Previously shared venue links keep their own date and show expired facts as TBC.
- When no verdict exists, a card can still show explicitly typical hours or a published door policy. Neither substitutes for tonight’s times in the late filter. Keep locally rehearsed member submissions when rotating the built-in sample reports.

## Curator safeguards

- Verified a full 40-row paste and save with one API write and an isolated Wrangler database. Five clearly synthetic slots exist only inside that test store. A bad final row rejects the entire batch before any write. Leave saved cells disabled during a request and prevent edits on a failed load.
- Highlight the invalid venue, accept keyboard entry of other weekend dates and show separate venue-profile and nightly TBC lists. Warn on an in-app link or page unload with an unsaved nightly batch. An in-memory draft is still temporary. Save before using browser history or switching devices.
- Each moderation decision must match the submission timestamp the curator saw and still be eligible for review. Editing a report invalidates the earlier decision even if both writes occur in one millisecond. A changed report must be read again.

## Guest bookmark

- A guest who taps a bookmark sees the selected venue in the sign-in explanation. Complete just that bookmark after the 19+ confirmation and successful sign-in. A plain sign-in has no side effect on saved places. Use route state for local sign-in and a one-use, same-tab return path and venue ID for Google. The server still derives the owner from its session.

## Deployment preparation

- Generate an ignored production config from the local template, validating the D1 UUID and exact Worker subdomain. Declare the two Google inputs as [required secrets](https://developers.cloudflare.com/workers/configuration/secrets/). Keep the exact HTTPS origin as a non-secret config value. Keep preview URLs off.
- Verified installed Wrangler help, [D1 commands](https://developers.cloudflare.com/d1/cli-commands/), [location hints](https://developers.cloudflare.com/d1/configuration/data-location/), [workers.dev naming](https://developers.cloudflare.com/workers/configuration/routing/workers-dev/), [static asset billing](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/) and [limit symptoms](https://developers.cloudflare.com/workers/observability/errors/). A local Wrangler dry run uses a zero UUID, placeholder origin and inert secret values. It compiles and discards the files without uploading or accessing a Cloudflare account.
- Use an External Google web client for the eventual pilot. The owner must confirm [Audience and Data Access](https://developers.google.com/workspace/guides/configure-oauth-consent), [redirect URIs](https://developers.google.com/workspace/guides/create-credentials) and [branding requirements](https://developers.google.com/identity/protocols/oauth2/production-readiness/brand-verification) in a personal project. No domain purchase assumed. Stop at any paid or unresolved domain step.

## Pilot counts and date rehearsals

- Count waitlist and Google-account emails once across both lists in the admin total. Expose only totals to the curator. Keep member names and emails out of downloads. Visitor and repeat-visit measurement still require a choice of method before the pilot. No analytics beacon is installed.
- Exercise Thursday and Sunday morning with a fixed browser clock and public responses from the same Worker handler using disposable SQLite. Verify venue-only production mode routes to the Google button. Keep real login and the hosting account untouched.

## Pilot protocol

- Budget 110 curator minutes per week. Thursday is the first pass and Friday at 6 pm is the main manual update. No automatic publication or outreach. Keep all launch material in a draft state.
- Treat the return threshold conservatively. Both weekend 2 and weekend 3 must reach 30% of the same original cohort. Use genuine approved reports, deduplicated interest and distinct venues replying. Require all continuation targets together and all three kill conditions together. A missing measure is unknown. Use owner review for the middle range.
- A voluntary code tally can supply a lower bound for an invited group. It cannot establish a low public visitor count. Decide the measurement plan before the pilot. Use no undisclosed tracking, private attendee list or paid tooling.

## Demo clarity

- Pin the header so the local badge stays visible even at the end of 35 cards. Show the actual cached guide timestamp on a disconnected visit. Run Chromium against the bottom of the list as well as the initial screen.

## Handoff checks

- Use a personal-only Wrangler shell function with an isolated home in the future launch instructions. Set both secrets at the first deployment. Capture only the first-party app screenshots. The [Vite build](https://vite.dev/config/build-options#build-license) emits package licence notices. Include the two locally installed font notices separately because CSS font assets are outside that JavaScript list.
- Generate field coverage and per-venue website and ticket links with the register. Keep counts reproducible from the same JSON. Let the seed and production-config helpers be imported from a Node REPL without running the CLI actions.
- Verified a clean local clone, cached dependency install and a second independent Wrangler D1 store. The venue-only seed ran twice and kept 35 venues and zero user or night data. Local examples and their removal were then checked in the same isolated store.
- Confirmed the personal GitHub CLI identity and created the requested private repository. Verified private visibility while it was still empty. No deployment, outreach, sign-in as the owner, cloud database, OAuth client or paid resource was used.

## Final price review

- A short review of regular public menus added serving sizes and priced examples at The Yale Saloon, Malone’s, El Furniture Warehouse, GRETA and The Alibi Room. This brings menu coverage to 14 venues. Link both lists where a venue publishes beer and cocktails separately. Keep the older WestOak PDF out of current figures. See [the register](DATA_SOURCES.md) for the menus, selections and date.
- Keep a known filter active when the visitor chooses to clear only the filters with missing evidence. Verify posted menu prices never set the nightly cover. Recreate the review database from the updated seed after confirming the earlier store contained only synthetic activity.

## Final verification and transfer

- The local D1 interface rejected the optional SQLite integrity pragma. Used D1 foreign-key checks and repeated both seed modes in fresh SQLite stores with full integrity checks. All supported checks passed. Physical device installation, production CPU, hosted provider consent and live door information remain unverified.
- Stopped local servers after testing, leaving the migrated and seeded review state intact. A fresh startup aligns the sample picks with the current Vancouver weekend and leaves the documented port free. Keep only the six requested captures in Git.
- Pushed the completed application to the verified private personal repository. The branch matched local commit 3e0a8e4. Keep the handoff and this receipt in a closing documentation commit.

## 28 December 2026 · Public review

- The owner requested public visibility for the existing personal repository and a GitHub Pages deployment after the temporary preview expired. Reviewed the 21 existing commits, screenshots and repository activity before changing visibility. The original private handoff records describe the earlier state.
- Use the root of the dedicated `gh-pages` branch for the [review](https://sravneet368-del.github.io/vancouver-tonight/). Keep source on `main`. GitHub Pages did not support the original private repository on the current plan. No paid upgrade, new account, custom domain or second repository was needed.
- Build the React screens under `/vancouver-tonight/` with a browser-only adapter for review. Render guest pages at build time, provide real directories for deep links, and scope the manifest, service worker and cache to the project. Discard test email addresses and isolate simulated changes by tab. The normal Worker build keeps its original server authorization and loopback restrictions.
- Publish only the audited static output. Keep the Worker, D1 migration, local databases, credentials, production configuration and any temporary deployment access links out of the published site. The site is a simulation with labelled samples. It does not collect live reports.
