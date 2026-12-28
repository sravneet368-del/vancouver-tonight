# Vancouver Tonight · Sprint 1 handoff

> This report records the December 27 handoff. On December 28 the repository became public and the [GitHub Pages demo](https://sravneet368-del.github.io/vancouver-tonight/) went live. See the [current review instructions](../README.md#github-pages-review).

**27 December 2026** · The local pilot is built, seeded and tested. Spend was **$0**. The only external write was the requested private GitHub repository. The site remains undeployed. There was no live Google sign-in, account or OAuth client creation, hosted Cloudflare resource, purchase, public post or outreach.

## Review it now

From the new `vancouver-tonight` folder in the prepared workspace, run

```sh
npm run dev
```

Open [the local app](http://127.0.0.1:8787/) in Chrome or Firefox. The test server was stopped after verification so this command can refresh the weekend examples. On a fresh clone, run `npm ci` first. For Safari, see the local HTTPS instructions in the [README](../README.md#run-locally).

1. Browse as a guest. Switch nights, filter on price or closing time, and check the exclusion count. Compare a sourced menu with a TBC door.
2. Tap a bookmark, confirm 19+ and select **Continue as demo user**. File a report and a correction. Check the pending report under **Account**.
3. Sign out. Choose **Continue as demo admin** and review the queues. Try the nightly editor, the TBC lists, a Featured toggle and both downloads.

## What shipped

- A mobile-first React and TypeScript PWA, Vite static assets, one Worker API and a SQL migration for D1. A cached public guide remains usable offline with nightly details hidden. The working name is in [one config](../shared/config.ts).
- A two-night lineup, search, all requested filters and explicit counts for unknowns. Venue pages separate nightly evidence, usual prices and policies, public reports and getting home. Old shared dates remain identifiable after expiry.
- A Google authorization-code provider with local demo roles, revocable cookie sessions, CSRF checks and server-side permissions. Members manage their display name, reports, favourites, claims and deletion. Guests can join a write-only waitlist.
- Curator tools for venue edits, manual feature placement, batch entry, tabular paste, safe copy, profile and nightly gaps, moderation and CSV/JSON. A changed submission requires another review. The dashboard counts unique interest across accounts and the waitlist.
- A [weekly curator routine](CURATOR_GUIDE.md), [30-day plan](PILOT_30_DAY.md), [draft-only launch copy](LAUNCH_CONTENT.md), [privacy and access matrix](SECURITY_AND_PRIVACY.md), [source register](DATA_SOURCES.md) and [decision log](DECISIONS.md). No second sprint was started.

## Screenshots

These are real captures of the local Dec 26, 2026 operating night. All example ratings and reports are marked SAMPLE. Sample picks follow the current weekend at seeding time. Dated event details clear on other weekends.

<p>
  <img src="screenshots/home-390.png" width="230" alt="Mobile weekend lineup">
  <img src="screenshots/venue-390.png" width="230" alt="Venue and dated event details">
  <img src="screenshots/report-390.png" width="230" alt="One-screen visit report form">
</p>

[Home](screenshots/home-390.png) · [Venue](screenshots/venue-390.png) · [Report](screenshots/report-390.png) · [Sign-in](screenshots/sign-in-390.png) · [Admin queue](screenshots/admin-queue-390.png) · [Desktop home](screenshots/home-desktop.png)

Five mobile captures are 390 × 844. The desktop capture is 1440 × 960.

## Evidence and omissions

All 35 names and addresses have public evidence and a verification date of 2026-12-27. The clusters contain **18 Granville, 11 Gastown and 6 Yaletown**. The [field-by-field register](DATA_SOURCES.md#coverage-by-field) identifies the actual sources, serving sizes and dropped candidates.

| Field | Sourced or populated | TBC or absent |
| --- | ---: | ---: |
| Name, address, website | 35 | 0 |
| Typical hours | 25 | 10 |
| Usual music | 10 | 25 |
| Published dress guidance and door label | 3 | 32 |
| Regular beer price | 11 | 24 |
| Regular cocktail price | 11 | 24 |
| At least one regular drink price | 14 | 21 |
| Ticket or guestlist URL | 14 | 21 |
| Walk-up cover for either night in the production seed | 0 | 35 |

Eight venues have both drink categories. Vibe tags are editorial descriptions. The 34 station suggestions are approximate by block. A missing amount stays TBC. No ticket tier or waiver became a regular door charge.

The review store contains three SAMPLE night entries, five approved and two pending SAMPLE reports and one SAMPLE claim. It contains zero active sessions and zero waitlist entries at handoff. Factual details for two date-matched samples came from [Resident Advisor](https://ra.co/events/2604198) and [Discotech](https://app.discotech.me/events/38152266-saturdays-at-twelve-west). Those dated facts clear on other weekends. Sample report payments are fictional historical examples. **The production seed includes only profiles.** Each nightly field starts TBC.

## Verification

| Check | Result |
| --- | --- |
| Fresh local clone | Cached npm install, strict TypeScript checks and production Vite build passed. |
| Worker bundle | Wrangler 4.177.0 dry run with dummy bindings passed. 21.46 KiB gzipped. No upload. |
| Unit and integration | **28 passed**. Covers night boundaries, expiry, TBC filters, approved-only aggregates, seed validation, roles, ownership, report uniqueness, moderation races, session lifecycle, CSRF, production demo denial and offline Google token checks. |
| Chromium | **15 passed**, including first-visit offline recovery, 10 automated accessibility scans and layout checks at 11 widths from 320 through 1920. |
| WebKit and Firefox | **13 passed in each**. The two Chromium-specific checks for offline service-worker inspection and automated accessibility are intentionally skipped in each other engine. |
| Browser flows | Guest, member and curator scenarios completed without monitored console errors. A 40-row paste saved in a single API write. A bad last row saved nothing. |
| D1 | Applied both seed variants twice in isolated local stores. The venue-only run kept 35 profiles, zero tonight rows and zero private data. Sample removal preserved the profiles. D1 foreign-key checks returned no violations. |

Wrangler’s local D1 interface declined the optional SQLite `integrity_check` pragma. The supported foreign-key checks passed. Both seed modes separately passed full integrity checks in fresh in-memory SQLite databases. No provider login or hosted database was needed.

## Readiness and owner decisions

**Packaged for a future launch.** The app, OAuth code, D1 schema, venue-only seed generator and production config generator are ready for the owner’s steps. Loopback demo login, preview reports and examples remain local. Live OAuth and consent approval, actual hosted Worker and D1 behavior, production cache and CPU metrics, physical phone installation and door conditions are unverified. Automated checks cannot certify accessibility or legal compliance.

Before release, review the coverage gaps and sample verdict voice. Confirm the working name, 19+ self-attestation, handling of deletion requests, local-time publication routine and manual cleanup at day 30. The pilot defines return as at least 30% of the original cohort in each of weeks 2 and 3. No visitor tracking is installed. Choose a voluntary or approved measurement approach before relying on those thresholds.

**Next owner actions if proceeding** · Follow the [owner launch checklist](../README.md#owner-launch-checklist) in order. Confirm a personal free workers.dev address, create the External Google web client with the exact callback, create D1, generate the ignored config, migrate and seed profiles, then provide the two secrets and deploy only when ready. Sign in yourself, promote your own Google-backed ID in D1, and check consent and domain requirements before inviting anyone. Pause if a required provider step would involve a purchase or unresolved domain ownership.

## Git receipt

**Pushed to private GitHub.** The [application checkpoint](https://github.com/sravneet368-del/vancouver-tonight/commit/3e0a8e4a519ed01d5a81ae0be9f9e56069c95fee) matched `origin/main` at `3e0a8e4a519ed01d5a81ae0be9f9e56069c95fee`. The final documentation commit adds this report and records the handoff. See [the private main branch](https://github.com/sravneet368-del/vancouver-tonight/commits/main/) for that commit’s own hash.

| Commit | Work |
| --- | --- |
| `f8ffaa8` | Pilot scope and source rules |
| `fb5ea9a` | Vite, Wrangler and Vancouver time |
| `f014940` | Sourced district profiles |
| `e980f28` | D1 migration and repeatable seeds |
| `e2e6125` | Google provider and sessions |
| `835f08c` | API roles and community workflows |
| `3c6195e` | PWA and member screens |
| `8f22649` | Curator desk |
| `a3c3cc6` | Browser, accessibility and offline tests |
| `9889e72` | Late close and shared-date handling |
| `aad24d0` | 40-row workflow and review safeguards |
| `52ff5dd` | Guest bookmark through sign-in |
| `53d5e2f` | Production config and bundle checks |
| `a530bff` | Pilot counts and weekday tests |
| `34a49c8` | Curation, launch and pilot guides |
| `e0f5d5f` | Privacy matrix and persistent demo indicator |
| `945723d` | Six screenshots |
| `79eac69` | Source coverage and licence notices |
| `7fc68db` | Local and go-live instructions |
| `3e0a8e4` | Final menu evidence and display checks |
