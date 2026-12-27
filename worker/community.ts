import { claimLimit } from '../shared/config.ts'
import { canReport, weekend } from '../shared/time.ts'
import { email, line, Problem, reportInput, requireThat, slug } from '../shared/validate.ts'
import { expiredCookie, type Session } from './auth.ts'
import { venueExists } from './catalog.ts'
import { body, json, limit, type Context } from './http.ts'
const success = () => json({ ok: true })

export async function join(ctx: Context) {
  const data = await body(ctx)
  const address = email(data.email)
  await limit(ctx, 'waitlist', 8)
  await ctx.db
    .prepare('INSERT INTO waitlist(email,createdAt) VALUES (?,?) ON CONFLICT DO NOTHING')
    .bind(address, ctx.now)
    .run()
  return success()
}

export async function member(ctx: Context, active: Session) {
  const { db, request, url, now } = ctx
  const uid = active.user.id
  const path = url.pathname
  const action = request.method + ' ' + path
  if (action === 'PATCH /api/me') {
    const displayName = line((await body(ctx)).displayName, 'display name', 40)
    await db.prepare('UPDATE users SET displayName=? WHERE id=?').bind(displayName, uid).run()
    return success()
  }
  if (action === 'DELETE /api/me') {
    requireThat((await body(ctx)).confirm === true, 'Confirm account deletion.')
    await db.batch([
      db.prepare('DELETE FROM waitlist WHERE email=?').bind(active.user.email),
      db.prepare('DELETE FROM users WHERE id=?').bind(uid),
    ])
    return json({ ok: true }, 200, { 'Set-Cookie': expiredCookie() })
  }
  const fav = path.match(/^\/api\/favourites\/([\w-]+)$/)
  if (fav && ['PUT', 'DELETE'].includes(request.method)) {
    const id = slug(fav[1])
    await venueExists(ctx, id)
    const sql =
      request.method === 'PUT'
        ? 'INSERT INTO favourites(userId,venueId) VALUES (?,?) ON CONFLICT DO NOTHING'
        : 'DELETE FROM favourites WHERE userId=? AND venueId=?'
    await db.prepare(sql).bind(uid, id).run()
    return success()
  }
  if (action === 'POST /api/claims') {
    const data = await body(ctx)
    const id = slug(data.venueId)
    const message = line(data.message, 'correction or claim', claimLimit, 5)
    await limit(ctx, 'claims', 3, uid)
    await venueExists(ctx, id)
    await db
      .prepare('INSERT INTO claims(id,userId,venueId,message,submittedAt) VALUES (?,?,?,?,?)')
      .bind(crypto.randomUUID(), uid, id, message, now)
      .run()
    return json({ ok: true }, 201)
  }
  const flag = path.match(/^\/api\/reports\/([\w-]+)\/flag$/)
  if (flag && request.method === 'POST') {
    await limit(ctx, 'flags', 12, uid)
    const report = await db
      .prepare(`SELECT id FROM reports WHERE id=? AND status='approved' AND comment<>''`)
      .bind(flag[1])
      .first()
    requireThat(report, 'This comment is no longer public.', 404)
    await db
      .prepare('INSERT INTO flags(reportId,userId,submittedAt) VALUES (?,?,?) ON CONFLICT DO NOTHING')
      .bind(flag[1], uid, now)
      .run()
    return success()
  }
  const own = path.match(/^\/api\/reports\/([\w-]+)$/)
  if (own && request.method === 'DELETE') {
    const result = await db
      .prepare('DELETE FROM reports WHERE id=? AND userId=?')
      .bind(own[1], uid)
      .run()
    requireThat(result.meta.changes, 'We couldn’t find that report in your account.', 404)
    return success()
  }
  if (action === 'POST /api/reports' || (own && request.method === 'PUT')) {
    const data = await body(ctx)
    const r = reportInput(data)
    const { friday, saturday } = weekend(now)
    const preview =
      ctx.demo &&
      data.demoPreview === true &&
      r.night > ctx.today &&
      [friday, saturday].includes(r.night)
    requireThat(
      canReport(r.night, now) || preview,
      'Reports open on the night and close at noon the next day in Vancouver.',
      409,
    )
    await limit(ctx, 'reports', 12, uid)
    const values = [r.coverPaid, r.drinks, Number(r.predrank), r.busy, r.worth, r.comment, now]
    if (own) {
      // Match the original date and venue as well as the owner. An edit returns to moderation.
      const updated = await db
        .prepare(
          `UPDATE reports SET coverPaid=?,drinks=?,predrank=?,busy=?,worth=?,comment=?,submittedAt=max(submittedAt+1,?),status='pending'
         WHERE id=? AND userId=? AND venueId=? AND night=?`,
        )
        .bind(...values, own[1], uid, r.venueId, r.night)
        .run()
      requireThat(updated.meta.changes, 'We couldn’t find that report in your account.', 404)
      return success()
    }
    await venueExists(ctx, r.venueId)
    const id = crypto.randomUUID()
    const result = await db
      .prepare(
        `INSERT INTO reports(id,userId,venueId,night,coverPaid,drinks,predrank,busy,worth,comment,submittedAt,sample)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(userId,venueId,night) DO NOTHING`,
      )
      .bind(id, uid, r.venueId, r.night, ...values, Number(preview))
      .run()
    requireThat(result.meta.changes, 'You already reported this night. Edit it in My reports.', 409)
    return json({ id, status: 'pending' }, 201)
  }
  throw new Problem(404, 'We couldn’t find that action.')
}
