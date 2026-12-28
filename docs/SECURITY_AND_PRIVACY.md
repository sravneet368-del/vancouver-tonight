# Security and privacy

> This document covers the Worker and D1 application. The [GitHub Pages review](../README.md#github-pages-review) simulates actions in browser tab storage and uses fictional roles. Use test inputs only. The review provides no shared accounts or backend authorization.

**Boundary** · Static assets are public. The Worker checks the exact environment and origin, method, session, role, ownership and validated fields for each API action. Hiding a control is a usability choice. The database is accessible through the Worker binding and the owner’s personal Cloudflare account. Keep that account and the Google project restricted to their owner.

## Permissions

Every path below starts with `/api`. “Own” means the API takes the user ID from the authenticated session. A venue has no special write access.

| Action | Guest | User | Admin |
| --- | --- | --- | --- |
| `GET /guide` and `GET /venues/{id}/reports` | Public guide, summaries and approved rows | Same | Same |
| `GET /me` | Signed-out state | Own profile, saved venues, reports and CSRF token | Own data |
| `POST /waitlist` | Write only | Write only | Write only |
| `POST /auth/google` and `GET /auth/google/callback` | Production sign-in and state-checked return | Can start a new sign-in | Same |
| `POST /auth/demo` | Loopback local build only | Loopback local build only | Loopback local build only |
| `POST /auth/logout`, `PATCH /me`, `DELETE /me` | Denied | Own | Own |
| `PUT` or `DELETE /favourites/{venue}` | Denied | Own | Own |
| `POST /reports` and `PUT` or `DELETE /reports/{id}` | Denied | Own | Own |
| `POST /reports/{id}/flag` | Denied | Approved public comments | Same |
| `POST /claims` | Denied | Submit request | Submit request |
| `GET /admin/guide`, `GET /admin/queue` and `GET /admin/nights` | Denied | Denied | Curator view, private queues, counts and raw rows |
| `POST` or `PUT /admin/venues/{id}`, `PUT /admin/venues/{id}/featured` | Denied | Denied | Create, edit or label |
| `PUT /admin/nights` and `POST /admin/copy` | Denied | Denied | Update or prepare roster |
| `PUT /admin/reports/{id}` and `PUT /admin/claims/{id}` | Denied | Denied | Decide on a reviewed version |
| `GET /admin/export` | Denied | Denied | Public profiles, raw night records and approved summaries only |
| Change a role, read waitlist emails or list user identities | No API | No API | No API |

A role change takes effect on the next authorized request. Only the owner can manually promote a Google-backed user in D1. Admin review never confers venue editing rights. A logged-out protected action normally returns 401. Bad origin, CSRF or role checks return 403. Unavailable local auth on a properly hosted build returns 404.

## Sign-in and sessions

- The production start action requires an explicit 19+ acknowledgment. This is self-attestation. Each event can have its own age and ID policy. No phone number, date of birth or identity document is collected.
- The [Google web-server flow](https://developers.google.com/identity/protocols/oauth2/web-server) requests only `openid email`. [Discovery metadata](https://accounts.google.com/.well-known/openid-configuration) supplies the public endpoint references. The provider interface is in [worker/provider.ts](../worker/provider.ts). No password input, password hash, refresh token store or browser-side client secret.
- A ten-minute, host-only cookie binds random state, nonce and an S256 PKCE verifier to the browser. The callback checks state, exchanges the code server-side and validates the signed [OpenID Connect ID token](https://developers.google.com/identity/openid-connect/openid-connect) against Google’s rotating public keys. Checks include RS256, issuer, audience and authorized party, expiry, issue time, nonce, verified email and subject. The subject is the durable identity. Email changes never elevate a role.
- Successful sign-in creates a random 32-byte opaque token. The `__Host-vt-session` cookie uses Path `/`, Secure, HttpOnly, SameSite=Lax and a 14-day lifetime. D1 stores a SHA-256 digest, owner and absolute expiry. A replacement invalidates the previous browser cookie’s session. Sign-out revokes the current session. Deleting an account removes every session for that user. Expired records are ignored immediately and swept at sign-in.
- For every write the Worker requires a same-origin Origin header, JSON, `X-VT-Request: 1` and a same-origin fetch context when the browser supplies it. Signed-in writes also require `X-VT-CSRF` derived from the current token. The OAuth callback uses the state-bound handshake. No cross-origin access is granted.
- Demo login requires both `ENVIRONMENT=local` and a loopback URL. Production requires HTTPS at the configured origin and refuses demo identities even if a local database were copied. Test users and the demo administrator are shared fixtures for one developer’s machine. Never tunnel them onto a network. Local Wrangler uses an isolated profile. WebKit uses a local HTTPS test origin to preserve Secure cookies.

## What is stored

| Data | Why and who can see it |
| --- | --- |
| Account ID, Google subject, verified email, editable display name, role, creation time | Sign-in, ownership and access control. The profile endpoint returns only the caller’s ID, email, name and role. Public comments carry no author name. |
| Session digest, user ID and expiry | Session lookup and revocation. The token itself is a cookie. |
| Venue bookmarks | Private shortlist for the account. |
| Report ID, account, venue, local night, cover paid, drinks count, pre-drink answer, two scores, comment, moderation status and timestamp | The author can see their record. Administrators can receive queued answers. Public approved rows expose the report ID, venue, night, amount, scores, comment, submission time and sample flag. Keep names, faces, unique identifying stories and contact information out of text. |
| Claims, flags and times | Private review, deduplication and correction history. No personal details needed in the message. A curator sees the claim text or flag count. |
| Waitlist email and time | Voluntary pilot updates only. Normalized duplicates get the same success response. The dashboard counts distinct emails without returning the list. Nothing sends email automatically. |
| Hourly counters | Throttle abuse. Member actions use the account ID. Waitlist and sign-in starts use an hourly hash of the connecting address. The app stores no raw network address in D1. This is pseudonymous, and the hosting provider separately handles network requests. |

The app loads fonts, code and illustrations from its own origin. It has no advertising, analytics beacon, embedded map, third-party trackers, camera, microphone or location requirement. A visitor can choose to follow a source, ticket or transit link. The browser stores only an allowlisted return path and optional venue ID temporarily for the Google redirect. Signing in with Google involves that provider.

## Deletion and retention

- **Account → My reports → Delete report → Confirm deletion** removes the row and its flags. Editing an eligible report makes it pending again. The public aggregate reflects the next uncached query.
- **Account → Delete account → Confirm deletion** removes the matching waitlist address and user in a transaction. Foreign keys remove all sessions, bookmarks, reports, claims, user-linked counters and flags. Rejoining creates a fresh member. A Google account itself is unaffected.
- Guest waitlist addresses have no public lookup or delete-by-email route. Give participants a personal, owner-operated way to request removal alongside the invitation. Keep personal addresses out of Git. Have the owner handle verified removal requests privately in D1. At the end of the 30 days clear remaining waitlist entries as promised. Archive only aggregate pilot decisions. Review all other records for deletion if the pilot closes. These are owner duties, with no scheduled cleanup service.
- Removal affects the live database. Previously downloaded exports, provider recovery copies, private notes and browser snapshots have their own lifetimes. Delete obsolete exports and clear site data on shared devices. The app never caches private API responses or public comment feeds in the service worker. Offline mode retains an anonymous guide, including old aggregate values and public source data. It hides nightly facts and disables writes until reconnection.

## Integrity and abuse

The server enforces one report per account, venue and Friday/Saturday opening date. Submissions and edits close at noon the next day in Vancouver. Deletion remains available. Only a local demo can explicitly rehearse a future weekend. The public view filters for approved rows before calculating median cover, average busy and worth-it, total and last night. A zero cover participates in the median. Public comments require approval. A flag sends an approved comment back for review and leaves it visible pending a decision.

| Control | Limit |
| --- | --- |
| Reports, including edits | 12 attempts per account per fixed hour |
| Claims | 3 attempts per account per fixed hour |
| Comment flags | 12 attempts per account per fixed hour, one flag per member and report |
| Waitlist | 8 attempts per network address per fixed hour |
| Google sign-in starts | 25 attempts per network address per fixed hour |
| Plain-text comment / claim / display name | 160 / 600 / 40 characters, one line |
| Nightly updates | 40 rows, one date, 96 KiB per request, atomic D1 batch |

A limit returns 429. Expired hourly buckets are cleared on new activity. Fixed windows allow bursts at a boundary and shared networks can hit a common limit. No email verification is performed for guest waitlist entries. Treat them as expressions of interest. Moderate spam, abusive material and identifying information manually.

Only a currently queued version can be approved, rejected, dismissed or resolved. A changed submission requires another read. Use parameter binding and whitelisted columns. The Worker limits request body sizes, rejects unsupported links and validates CAD values, verdicts and source requirements. React renders untrusted copy as text. CSV fields are quoted and formula-like values escaped. The static [response headers](../public/_headers) limit code execution, framing, permissions and referrers.

## Secrets, cost and verification

- Put the Google client ID and secret into Wrangler secrets using the [owner checklist](../README.md#owner-launch-checklist). Put the exact HTTPS origin and D1 ID only in the ignored generated config. Never commit login material, private exports, databases, personal records, request traces or screenshots containing people’s accounts. Rotate a leaked client secret in the Google project and replace it in Wrangler. For a suspected stolen session, the owner can remove the affected user’s session rows from D1.
- Static-first assets keep the shell off the Worker’s dynamic request budget. A weekend guide and a private account check start the app. Service-worker installation may make an extra anonymous fetch. Search and filters are local. A venue requests the newest 30 approved reports. Public production guide freshness is 15 seconds for the browser and 45 seconds in a local edge cache. Private reads and writes bypass that cache.
- Use indexed SQLite lookups, a single batched guide read and batched writes. Aggregate work grows with approved rows on a cache miss. At this scale, watch the [Workers free limits](https://developers.cloudflare.com/workers/platform/limits/) of 100,000 requests/day and 10 ms CPU/request, plus [D1](https://developers.cloudflare.com/d1/platform/pricing/) at 5 million rows read and 100,000 rows written per day. Static asset requests are [free and unlimited](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/). Check real CPU and row metrics after an authorized deployment. Local wall time cannot establish edge CPU use.
- [Auth tests](../tests/auth.test.ts) use offline signing keys and a simulated exchange. [Worker tests](../tests/worker.test.ts) cover permission, ownership, input, moderation, deletion and sample guards. [Browser tests](../tests/browser/) run real local Wrangler with disposable D1. Automated accessibility checks supplement human review. Live Google, hosted D1, production caching, real devices, legal review and provider approval remain outside this local run.
