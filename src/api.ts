import type { Account, Guide, Venue } from '../shared/types.ts'

export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}
async function response(path: string, init: RequestInit = {}) {
  let result: Response
  try {
    result = await fetch('/api/' + path, { ...init, credentials: 'same-origin' })
  } catch {
    throw new ApiError(0, 'You’re offline. Reconnect and try again.')
  }
  if (!result.ok) {
    const info = await result.json().catch(() => null)
    throw new ApiError(
      result.status,
      info?.error ?? 'The guide is temporarily unavailable. Please try again.',
    )
  }
  return result
}
export async function read<T>(path: string): Promise<T> {
  return (await response(path)).json()
}
export async function getGuide() {
  const result = await response('guide')
  const data: Guide = await result.json()
  const offline = result.headers.has('X-VT-Offline')
  if (offline) data.nights = [] // offline cannot confirm nightly facts
  return { data, offline }
}
export function write<T = unknown>(
  path: string,
  method: string,
  data: unknown,
  csrf?: string | null,
): Promise<T> {
  return response(path, {
    method,
    headers: {
      'Content-Type': 'application/json',
      'X-VT-Request': '1',
      ...(csrf ? { 'X-VT-CSRF': csrf } : {}),
    },
    body: JSON.stringify(data),
  }).then((r) => r.json())
}
// Only complete a bookmark the visitor explicitly requested before signing in.
export async function saveOnReturn(venue: Venue, me: Account, refresh: () => Promise<Account>) {
  try {
    if (!me.favourites.includes(venue.id)) {
      await write('favourites/' + venue.id, 'PUT', {}, me.csrf)
      await refresh()
    }
    return venue.name + ' saved'
  } catch {
    return 'Signed in. Tap the bookmark again to retry saving.'
  }
}
export const guest: Account = { user: null, csrf: null, reports: [], favourites: [], demo: false }
export const errorText = (e: unknown) =>
  e instanceof Error ? e.message : 'Something went wrong. Please try again.'
