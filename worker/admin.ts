import { addDays, dayOf, weekend } from '../shared/time.ts'
import type { Claim, Night, Queues, Report } from '../shared/types.ts'
import {
  line,
  nightDate,
  nightInput,
  Problem,
  requireThat,
  slug,
  venueInput,
} from '../shared/validate.ts'
import { reportRow } from './auth.ts'
import { loadGuide, nightRow } from './catalog.ts'
import { body, json, sqlValue, type Context } from './http.ts'

// Keys are produced by the whitelisting validators. No identifier comes from request keys.
function save(ctx: Context, table: 'venues' | 'tonight', row: object, create = false) {
  const columns = Object.keys(row)
  const key = table === 'venues' ? ['id'] : ['venueId', 'date']
  const update = columns.filter((col) => !key.includes(col)).map((col) => col + '=excluded.' + col)
  return ctx.db
    .prepare(
      `INSERT INTO ${table}(${columns.join(',')}) VALUES (${columns.map(() => '?').join(',')})
      ON CONFLICT(${key.join(',')}) DO ${create ? 'NOTHING' : 'UPDATE SET ' + update.join(',')}`,
    )
    .bind(...Object.values(row).map(sqlValue))
}
async function queue(ctx: Context) {
  const { db } = ctx
  const [reports, claims, totals] = await db.batch([
    db.prepare(`SELECT r.id,r.venueId,r.night,r.coverPaid,r.drinks,r.predrank,r.busy,r.worth,r.comment,
      r.status,r.submittedAt,r.sample,(SELECT count(*) FROM flags WHERE reportId=r.id) AS flags
      FROM reports r WHERE r.status='pending' OR r.id IN (SELECT reportId FROM flags)
      ORDER BY flags DESC,r.submittedAt LIMIT 100`),
    db.prepare(
      `SELECT id,venueId,message,status,submittedAt,sample FROM claims WHERE status='pending' ORDER BY submittedAt LIMIT 100`,
    ),
    db.prepare(`SELECT (SELECT count(*) FROM waitlist) AS waitlist,
      (SELECT count(*) FROM users WHERE googleSub IS NOT NULL) AS users,
      (SELECT count(*) FROM (
        SELECT email FROM waitlist
        UNION SELECT email FROM users WHERE googleSub IS NOT NULL
      )) AS interest,
      (SELECT count(*) FROM reports WHERE sample=0) AS reports,
      (SELECT count(*) FROM reports WHERE status='approved' AND sample=0) AS approved`),
  ])
  const result: Queues = {
    reports: (reports.results as (Report & { flags: number })[]).map((r) => ({
      ...reportRow(r),
      flags: r.flags,
    })),
    claims: (claims.results as Claim[]).map((c) => ({ ...c, sample: !!c.sample })),
    totals: totals.results[0] as Queues['totals'],
  }
  return json(result)
}
export function csvCell(value: unknown) {
  const s = Array.isArray(value) ? value.join(' | ') : String(value ?? 'TBC')
  return '"' + (/^\s*[=+\-@]/.test(s) ? "'" : '') + s.replaceAll('"', '""') + '"'
}
async function exportFile(ctx: Context) {
  const format = ctx.url.searchParams.get('format')
  requireThat(format === 'json' || format === 'csv', 'Choose CSV or JSON.')
  const requested = ctx.url.searchParams.get('date')
  const date = requested ? nightDate(requested) : weekend(ctx.now).selected
  const guide = await loadGuide(ctx, dayOf(date) === 5 ? date : addDays(date, -1), true)
  let result: string
  if (format === 'json') result = JSON.stringify(guide)
  else {
    const rows = guide.venues.map((v) => {
      const n = guide.nights.find((row) => row.venueId === v.id && row.date === date)
      const s = guide.summaries.find((row) => row.venueId === v.id)
      return {
        ...v,
        date,
        act: n?.act,
        genre: n?.genre,
        cover: n?.cover,
        guestlist: n?.guestlist,
        opens: n?.opens,
        closes: n?.closes,
        verdict: n?.verdict,
        reason: n?.reason,
        queue: n?.queue,
        sourceUrl: n?.sourceUrl,
        checkedOn: n?.checkedOn,
        updatedAt: n?.updatedAt ? new Date(n.updatedAt).toISOString() : null,
        sampleNight: !!n?.sample,
        count: s?.count ?? 0,
        medianCover: s?.medianCover,
        busy: s?.busy,
        worth: s?.worth,
        lastDate: s?.lastDate,
        sampleReports: !!s?.sample,
      }
    })
    result = rows.length
      ? [Object.keys(rows[0]), ...rows.map((r) => Object.values(r))]
          .map((row) => row.map(csvCell).join(','))
          .join('\r\n')
      : ''
  }
  return new Response(result, {
    headers: {
      'Content-Type': format === 'json' ? 'application/json; charset=utf-8' : 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="pilot-${date}.${format}"`,
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'private, no-store',
    },
  })
}
export async function admin(ctx: Context) {
  const { request, url, db, now, today } = ctx
  const path = url.pathname
  const action = request.method + ' ' + path
  if (action === 'GET /api/admin/guide') return json(await loadGuide(ctx, weekend(now).friday))
  if (action === 'GET /api/admin/queue') return queue(ctx)
  if (action === 'GET /api/admin/export') return exportFile(ctx)
  if (action === 'GET /api/admin/nights') {
    const date = nightDate(url.searchParams.get('date'))
    const rows = await db.prepare('SELECT * FROM tonight WHERE date=?').bind(date).all<Night>()
    return json(rows.results.map(nightRow))
  }
  if (action === 'PUT /api/admin/nights') {
    const { entries } = await body(ctx, 96 * 1024)
    requireThat(
      Array.isArray(entries) && entries.length > 0 && entries.length <= 40,
      'Save from 1 to 40 rows at once.',
    )
    const nights = entries.map((raw, i) => {
      try {
        requireThat(!raw?.sample, 'Reset the sample before saving a curator entry.')
        return nightInput(raw, today, now)
      } catch (e) {
        if (e instanceof Problem) throw new Problem(e.status, 'Row ' + (i + 1) + ' · ' + e.message)
        throw e
      }
    })
    const ids = nights.map((n) => n.venueId)
    requireThat(
      new Set(ids).size === ids.length && nights.every((n) => n.date === nights[0].date),
      'Choose one row per venue for a single night.',
    )
    const found = await db
      .prepare(`SELECT count(*) AS n FROM venues WHERE id IN (${ids.map(() => '?').join(',')})`)
      .bind(...ids)
      .first<number>('n')
    requireThat(found === ids.length, 'Check the venue IDs.')
    await db.batch(nights.map((n) => save(ctx, 'tonight', n)))
    return json({ saved: nights.length })
  }
  if (action === 'POST /api/admin/copy') {
    const date = nightDate((await body(ctx)).date)
    // Copy the roster only. Even the previous source, times and verdict are discarded.
    const result = await db
      .prepare(
        `INSERT INTO tonight(venueId,date,updatedAt)
      SELECT venueId,?,? FROM tonight WHERE date=? AND sample=0
      ON CONFLICT(venueId,date) DO NOTHING RETURNING venueId`,
      )
      .bind(date, now, addDays(date, -7))
      .all()
    return json({ copied: result.results.length })
  }
  const venue = path.match(/^\/api\/admin\/venues\/([a-z0-9-]+)$/)
  if (venue && ['PUT', 'POST'].includes(request.method)) {
    const data = venueInput(await body(ctx, 16384), today)
    requireThat(data.id === slug(venue[1]), 'The venue ID cannot change.')
    const result = await save(ctx, 'venues', data, request.method === 'POST').run()
    requireThat(
      result.meta.changes,
      'This ID is already in use. Edit the existing venue or choose a new ID.',
      409,
    )
    return json({ ok: true })
  }
  const feature = path.match(/^\/api\/admin\/venues\/([a-z0-9-]+)\/featured$/)
  if (feature && request.method === 'PUT') {
    const { featured } = await body(ctx)
    requireThat(typeof featured === 'boolean', 'Choose featured or standard.')
    const result = await db
      .prepare('UPDATE venues SET featured=? WHERE id=?')
      .bind(Number(featured), slug(feature[1]))
      .run()
    requireThat(result.meta.changes, 'Unknown venue.', 404)
    return json({ ok: true })
  }
  const decision = path.match(/^\/api\/admin\/(claims|reports)\/([\w-]+)$/)
  if (decision && request.method === 'PUT') {
    const { status: raw, seenAt } = await body(ctx)
    const status = line(raw, 'decision', 16)
    requireThat(
      typeof seenAt === 'number' && Number.isSafeInteger(seenAt),
      'Refresh the queue before deciding.',
    )
    const reports = decision[1] === 'reports'
    requireThat(
      (reports ? ['approved', 'rejected'] : ['resolved', 'dismissed']).includes(status),
      'Choose a valid decision.',
    )
    const result = await db
      .prepare(
        reports
          ? `UPDATE reports SET status=? WHERE id=? AND submittedAt=? AND
            (status='pending' OR (status='approved' AND EXISTS(SELECT 1 FROM flags WHERE reportId=reports.id)))`
          : `UPDATE claims SET status=? WHERE id=? AND submittedAt=? AND status='pending'`,
      )
      .bind(status, decision[2], seenAt)
      .run()
    requireThat(result.meta.changes, 'This item changed. Refresh the queue and review it again.', 409)
    return json({ ok: true })
  }
  throw new Problem(404, 'Unknown admin action.')
}
