import { vancouver } from '../shared/time.ts'
import { Problem } from '../shared/validate.ts'
import { admin } from './admin.ts'
import { account, authentication, authorize } from './auth.ts'
import { publicGuide, publicReports } from './catalog.ts'
import { join, member } from './community.ts'
import { demoAllowed, guardWrite, json, safeOrigin, type Context, type Env } from './http.ts'

export async function handle(
  request: Request,
  env: Env,
  execution?: ExecutionContext,
  now = Date.now(),
): Promise<Response> {
  const url = new URL(request.url)
  if (!/^\/api(?:\/|$)/.test(url.pathname)) return env.ASSETS.fetch(request)
  if (!safeOrigin(env, url)) return json({ error: 'Use the configured app address.' }, 403)
  const ctx: Context = {
    request,
    url,
    db: env.DB,
    env,
    demo: demoAllowed(env, url),
    now,
    today: vancouver(now).date,
  }
  try {
    guardWrite(ctx)
    const path = url.pathname
    const action = request.method + ' ' + path
    if (action === 'GET /api/guide') return await publicGuide(ctx, execution)
    if (action === 'GET /api/me') return await account(ctx)
    if (action === 'POST /api/waitlist') return await join(ctx)
    const reports = path.match(/^\/api\/venues\/([a-z0-9-]+)\/reports$/)
    if (reports && request.method === 'GET') return await publicReports(ctx, reports[1])
    if (path.startsWith('/api/auth/')) return await authentication(ctx)
    if (path.startsWith('/api/admin/')) {
      await authorize(ctx, true)
      return await admin(ctx)
    }
    if (/^\/api\/(?:me|reports|claims|favourites)(?:\/|$)/.test(path))
      return await member(ctx, await authorize(ctx))
    throw new Problem(404, 'Page not found.')
  } catch (e) {
    if (e instanceof Problem) return json({ error: e.message }, e.status)
    // Keep DB, OAuth, report and personal data out of responses and production logs.
    if (ctx.demo)
      console.error(e instanceof Error ? e.name : 'Local request failed', request.method, url.pathname)
    return json({ error: 'We couldn’t reach the guide. Try again in a moment.' }, 503)
  }
}
export default {
  fetch(request: Request, env: Env, execution: ExecutionContext) {
    return handle(request, env, execution)
  },
} satisfies ExportedHandler<Env>
