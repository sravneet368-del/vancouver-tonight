import type { Guide, Night, Venue, Summary, PublicReport } from '../shared/types.ts'
import { visibleNight } from '../shared/catalog.ts'
import { addDays, previousSaturday, weekend } from '../shared/time.ts'
import { requireThat } from '../shared/validate.ts'
import { json, type Context } from './http.ts'

export function venueRow(row: unknown) {
  const raw = row as Venue & { vibes: string; genres: string; sources: string }
  return {
    ...raw,
    vibes: JSON.parse(raw.vibes),
    genres: JSON.parse(raw.genres),
    sources: JSON.parse(raw.sources),
    featured: !!raw.featured,
  } as Venue
}
export const nightRow = (n: Night): Night => ({ ...n, sample: !!n.sample })

export async function loadGuide(ctx: Context, friday: string, raw = false): Promise<Guide> {
  const { db, now } = ctx
  const extra = raw ? null : previousSaturday(now)
  const [venues, nights, summaries] = await db.batch([
    db.prepare('SELECT * FROM venues ORDER BY name'),
    db.prepare('SELECT * FROM tonight WHERE date IN (?,?,?)').bind(friday, addDays(friday, 1), extra),
    db.prepare('SELECT * FROM approved_summary'),
  ])
  return {
    friday,
    now,
    demo: ctx.demo,
    venues: venues.results.map(venueRow),
    nights: (nights.results as Night[])
      .map((n) => (raw ? nightRow(n) : visibleNight(nightRow(n), now)))
      .filter((n) => n.date !== extra || !n.stale),
    summaries: (summaries.results as Summary[]).map((r) => ({ ...r, sample: !!r.sample })),
  }
}
export async function publicGuide(ctx: Context, execution?: ExecutionContext) {
  const friday = weekend(ctx.now).friday
  // Cache only the anonymous, canonical response. No auth/cookie material in the key or value.
  const cache =
    !ctx.demo && execution && typeof caches !== 'undefined'
      ? (caches as CacheStorage & { default: Cache }).default
      : null
  const key = ctx.url.origin + '/api/guide?friday=' + friday
  if (cache) {
    const found = await cache.match(key)
    if (found) return found
  }
  const guide = await loadGuide(ctx, friday)
  const response = json(
    guide,
    200,
    ctx.demo ? {} : { 'Cache-Control': 'public, max-age=15, s-maxage=45' },
  )
  if (cache) execution?.waitUntil(cache.put(key, response.clone()).catch(() => undefined))
  return response
}
export async function venueExists(ctx: Context, id: string) {
  const found = await ctx.db.prepare('SELECT id FROM venues WHERE id=?').bind(id).first()
  requireThat(found, 'We couldn’t find that venue.', 404)
}
export async function publicReports(ctx: Context, id: string) {
  await venueExists(ctx, id)
  const result = await ctx.db
    .prepare(
      `SELECT id,venueId,night,coverPaid,busy,worth,comment,submittedAt,sample
      FROM reports WHERE venueId=? AND status='approved' ORDER BY night DESC,submittedAt DESC LIMIT 30`,
    )
    .bind(id)
    .all<PublicReport>()
  return json(result.results.map((r) => ({ ...r, sample: !!r.sample })))
}
