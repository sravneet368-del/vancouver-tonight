import { object, Problem, requireThat } from '../shared/validate.ts'

export type Env = {
  DB: D1Database
  ASSETS: Fetcher
  ENVIRONMENT: 'production' | 'local'
  APP_ORIGIN?: string
  GOOGLE_CLIENT_ID?: string
  GOOGLE_CLIENT_SECRET?: string
}
export type Context = {
  env: Env
  db: D1Database
  request: Request
  url: URL
  demo: boolean
  now: number
  today: string
}
export const json = (value: unknown, status = 200, headers: Record<string, string> = {}) =>
  Response.json(value, {
    status,
    headers: {
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
      ...headers,
    },
  })

export function loopback(url: URL) {
  return ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
}
export function demoAllowed(env: Env, url: URL) {
  return env.ENVIRONMENT === 'local' && loopback(url)
}
export function safeOrigin(env: Env, url: URL) {
  return (
    demoAllowed(env, url) ||
    (env.ENVIRONMENT === 'production' &&
      url.protocol === 'https:' &&
      env.APP_ORIGIN === url.origin &&
      !loopback(url))
  )
}
export function guardWrite({ request, url }: Context) {
  if (request.method === 'GET') return
  const h = request.headers
  requireThat(
    h.get('Origin') === url.origin &&
      h.get('X-VT-Request') === '1' &&
      (!h.has('Sec-Fetch-Site') || h.get('Sec-Fetch-Site') === 'same-origin'),
    'Open the app in this browser and try again.',
    403,
  )
  requireThat(
    h.get('Content-Type')?.split(';')[0].trim().toLowerCase() === 'application/json',
    'Send JSON data.',
    415,
  )
}
export async function body({ request }: Context, max = 8192) {
  const reader = request.body?.getReader()
  if (!reader) return {}
  const decoder = new TextDecoder()
  let value = '',
    bytes = 0
  while (true) {
    const part = await reader.read()
    if (part.done) break
    bytes += part.value.byteLength
    if (bytes > max) {
      await reader.cancel()
      throw new Problem(413, 'This entry is too long. Try a smaller batch.')
    }
    value += decoder.decode(part.value, { stream: true })
  }
  value += decoder.decode()
  try {
    return object(JSON.parse(value))
  } catch {
    throw new Problem(400, 'Check the form data and try again.')
  }
}

export function cookie(request: Request, key: string) {
  const prefix = key + '='
  return (
    (request.headers.get('Cookie') ?? '')
      .split(';')
      .map((s) => s.trim())
      .find((s) => s.startsWith(prefix))
      ?.slice(prefix.length) ?? ''
  )
}
export const setCookie = (key: string, value: string, age: number) =>
  `${key}=${value}; Path=/; Max-Age=${age}; HttpOnly; Secure; SameSite=Lax`
export function redirect(location: string, cookies: string[]) {
  const headers = new Headers({
    Location: location,
    'Cache-Control': 'no-store',
    'Referrer-Policy': 'no-referrer',
  })
  for (const value of cookies) headers.append('Set-Cookie', value)
  return new Response(null, { status: 303, headers })
}
export function base64url(bytes: Uint8Array) {
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '')
}
export const randomToken = () => base64url(crypto.getRandomValues(new Uint8Array(32)))
export const digest = async (value: string) =>
  base64url(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))))

// Atomic counters have a fixed hourly boundary. No raw IP is written.
export async function limit(ctx: Context, kind: string, max: number, userId?: string) {
  const hour = Math.floor(ctx.now / 3600000)
  const key =
    userId ?? (await digest(hour + ':' + (ctx.request.headers.get('CF-Connecting-IP') ?? 'local')))
  const hits = await ctx.db
    .prepare(
      `INSERT INTO rate_limits(bucket,slot,userId) VALUES (?,?,?)
     ON CONFLICT(bucket,slot) DO UPDATE SET hits=hits+1 WHERE hits<? RETURNING hits`,
    )
    .bind(kind + ':' + key, hour, userId ?? null, max)
    .first<number>('hits')
  requireThat(hits != null, 'Too many attempts. Try again next hour.', 429)
  if (hits === 1) await ctx.db.prepare('DELETE FROM rate_limits WHERE slot<?').bind(hour).run()
}
export function sqlValue(value: unknown): string | number | null {
  if (value == null) return null
  if (typeof value === 'string' || typeof value === 'number') return value
  if (typeof value === 'boolean') return Number(value)
  if (Array.isArray(value)) return JSON.stringify(value)
  throw new Error('Invalid database value')
}
