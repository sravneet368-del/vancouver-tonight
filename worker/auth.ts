import { Problem, requireThat } from '../shared/validate.ts'
import type { Account, Report } from '../shared/types.ts'
import {
  body,
  cookie,
  demoAllowed,
  digest,
  json,
  limit,
  randomToken,
  redirect,
  setCookie,
  type Context,
} from './http.ts'
import { googleProvider, endHandshake, type Identity, type Provider } from './provider.ts'

const sessionName = '__Host-vt-session'
const lifetime = 14 * 24 * 60 * 60
type User = NonNullable<Account['user']>
export type Session = { user: User; hash: string; csrf: string }
export const expiredCookie = () => setCookie(sessionName, '', 0)
async function createSession(ctx: Context, identity: Identity) {
  const { db, now } = ctx
  let id: string
  if (identity.kind === 'demo') {
    requireThat(demoAllowed(ctx.env, ctx.url), 'Not found.', 404)
    id = 'demo-' + identity.role
    await db
      .prepare(
        `INSERT INTO users(id,email,displayName,role,createdAt) VALUES (?,?,?,?,?)
      ON CONFLICT(id) DO NOTHING`,
      )
      .bind(
        id,
        id + '@example.invalid',
        identity.role === 'admin' ? 'Demo admin' : 'Demo user',
        identity.role,
        now,
      )
      .run()
  } else {
    const saved = await db
      .prepare(
        `INSERT INTO users(id,googleSub,email,displayName,createdAt) VALUES (?,?,?,'Night owl',?)
      ON CONFLICT(googleSub) DO UPDATE SET email=excluded.email RETURNING id`,
      )
      .bind(crypto.randomUUID(), identity.subject, identity.email, now)
      .first<string>('id')
    requireThat(saved, 'We could not save this sign-in.', 503)
    id = saved
  }
  const token = randomToken()
  const old = cookie(ctx.request, sessionName)
  const statements = [
    db.prepare('DELETE FROM sessions WHERE expiresAt<=?').bind(now),
    db
      .prepare('INSERT INTO sessions(tokenHash,userId,expiresAt) VALUES (?,?,?)')
      .bind(await digest(token), id, now + lifetime * 1000),
  ]
  if (old) statements.push(db.prepare('DELETE FROM sessions WHERE tokenHash=?').bind(await digest(old)))
  await db.batch(statements)
  return setCookie(sessionName, token, lifetime)
}

export async function session(ctx: Context): Promise<Session | null> {
  const token = cookie(ctx.request, sessionName)
  if (!/^[\w-]{43}$/.test(token)) return null
  const hash = await digest(token)
  const user = await ctx.db
    .prepare(
      `SELECT u.id,u.role,u.displayName,u.email FROM sessions s JOIN users u ON u.id=s.userId
     WHERE s.tokenHash=? AND s.expiresAt>? AND u.sample=0 AND (u.googleSub IS NOT NULL OR ?=1)`,
    )
    .bind(hash, ctx.now, Number(ctx.demo))
    .first<User>()
  return user ? { user, hash, csrf: await digest('csrf:' + token) } : null
}
export async function authorize(ctx: Context, admin = false) {
  const current = await session(ctx)
  requireThat(current, 'Sign in again to continue.', 401)
  if (admin) requireThat(current.user.role === 'admin', 'An admin account is required.', 403)
  if (ctx.request.method !== 'GET')
    requireThat(
      ctx.request.headers.get('X-VT-CSRF') === current.csrf,
      'Your session changed. Refresh and try again.',
      403,
    )
  return current
}

export function reportRow(r: Report): Report {
  return { ...r, sample: !!r.sample, predrank: !!r.predrank }
}
export async function account(ctx: Context) {
  const active = await session(ctx)
  const result: Account = {
    demo: ctx.demo,
    user: active?.user ?? null,
    csrf: active?.csrf ?? null,
    reports: [],
    favourites: [],
  }
  if (active) {
    const { db } = ctx
    const [favs, owned] = await db.batch([
      db.prepare('SELECT venueId FROM favourites WHERE userId=?').bind(active.user.id),
      db
        .prepare(
          `SELECT id,venueId,night,coverPaid,drinks,predrank,busy,worth,comment,status,submittedAt,sample
        FROM reports WHERE userId=? ORDER BY submittedAt DESC`,
        )
        .bind(active.user.id),
    ])
    result.favourites = (favs.results as { venueId: string }[]).map((f) => f.venueId)
    result.reports = (owned.results as Report[]).map(reportRow)
  }
  return json(result)
}

export async function authentication(ctx: Context, provider: Provider = googleProvider()) {
  const { url, request } = ctx
  const action = request.method + ' ' + url.pathname
  if (action === 'GET /api/auth/google/callback' && !ctx.demo) {
    try {
      const identity = await provider.finish(ctx)
      const sessionCookie = await createSession(ctx, identity)
      return redirect('/?signin=ok', [sessionCookie, endHandshake()])
    } catch {
      return redirect('/signin?signin=failed', [endHandshake()])
    }
  }
  if (action === 'POST /api/auth/demo' && demoAllowed(ctx.env, url)) {
    const data = await body(ctx)
    requireThat(data.ageConfirmed === true, 'Confirm you’re 19 or older.')
    requireThat(data.role === 'admin' || data.role === 'user', 'Choose a demo account.')
    const newSession = await createSession(ctx, { kind: 'demo', role: data.role })
    return json({ ok: true }, 200, { 'Set-Cookie': newSession })
  }
  if (action === 'POST /api/auth/google' && !ctx.demo) {
    const data = await body(ctx)
    requireThat(data.ageConfirmed === true, 'Confirm you’re 19 or older.')
    await limit(ctx, 'signin', 25)
    const start = await provider.start(ctx)
    return json({ url: start.url }, 200, { 'Set-Cookie': start.cookie })
  }
  if (action === 'POST /api/auth/logout') {
    const user = await authorize(ctx)
    await ctx.db.prepare('DELETE FROM sessions WHERE tokenHash=?').bind(user.hash).run()
    return json({ ok: true }, 200, { 'Set-Cookie': expiredCookie() })
  }
  throw new Problem(404, 'Sign-in option unavailable.')
}
