// This adapter is bundled only for the static review. It issues no HTTP requests.
import type { GuideHost } from '../src/guideHost.ts'
import { guideCSV } from '../shared/export.ts'
import { claimLimit } from '../shared/config.ts'
import { samples } from '../data/samples.ts'
import profiles from '../data/venues.json'
import type { Account, Claim, Guide, Night, Report, Role, Summary, Venue } from '../shared/types.ts'
import { addDays, canReport, dayOf, vancouver, weekend } from '../shared/time.ts'
import {
  blankNight,
  email,
  line,
  nightInput,
  reportInput,
  requireThat,
  venueInput,
  Problem,
} from '../shared/validate.ts'
import { visibleNight } from '../shared/catalog.ts'

type Visitor = { name: string; favourites: string[] }
type Feedback = Report & { userId: string; flags: string[] }
type Store = {
  friday: string
  role: Role | null
  members: Record<Role, Visitor>
  venues: Venue[]
  nights: Night[]
  reports: Feedback[]
  claims: (Claim & { userId: string })[]
  waitlist: number
}
const visitor = (role: Role): Visitor => ({ name: 'Demo ' + role, favourites: [] })
const key = 'vancouver-tonight:review:v1'
function initial(now: number): Store {
  const seed = samples(now)
  return {
    friday: weekend(now).friday,
    role: null,
    members: { user: visitor('user'), admin: visitor('admin') },
    venues: structuredClone(profiles) as Venue[],
    nights: seed.nights,
    reports: seed.reports.map((r) => ({ ...r, flags: [] })) as Feedback[],
    claims: seed.claims.map((c) => ({ ...c, status: 'pending' })),
    waitlist: 0,
  }
}
function load() {
  const now = Date.now()
  if (import.meta.env.SSR) return initial(now)
  try {
    const saved = JSON.parse(sessionStorage.getItem(key) || 'null')
    if (saved?.friday === weekend(now).friday) return saved as Store
  } catch {
    /* Allow in-memory browsing when storage is unavailable. */
  }
  return initial(now)
}
let state = load()
const approved = (s: Store, id: string) =>
  s.reports.filter((r) => r.venueId === id && r.status === 'approved')
function summaries(s: Store): Summary[] {
  return s.venues.flatMap(({ id }) => {
    const rows = approved(s, id).sort((a, b) => a.coverPaid - b.coverPaid)
    const count = rows.length
    if (!count) return []
    const mean = (field: 'busy' | 'worth') =>
      Math.round((rows.reduce((n, r) => n + r[field], 0) * 10) / count) / 10
    const median =
      (rows[Math.floor((count - 1) / 2)].coverPaid + rows[Math.floor(count / 2)].coverPaid) / 2
    return [
      {
        venueId: id,
        count,
        medianCover: Math.round((median + Number.EPSILON) * 100) / 100,
        busy: mean('busy'),
        worth: mean('worth'),
        lastDate: rows
          .map((r) => r.night)
          .sort()
          .at(-1)!,
        sample: rows.some((r) => r.sample),
      },
    ]
  })
}
function reviewGuide(s = state, now = Date.now(), friday = weekend(now).friday, raw = false): Guide {
  const nights = s.nights.filter((n) => n.date === friday || n.date === addDays(friday, 1))
  return {
    demo: true,
    now,
    friday,
    venues: [...s.venues].sort((a, b) => a.name.localeCompare(b.name, 'en')),
    nights: raw ? nights : nights.map((n) => visibleNight(n, now)),
    summaries: summaries(s),
  }
}
function account(s: Store): Account {
  const role = s.role
  if (!role) return { demo: true, user: null, csrf: null, reports: [], favourites: [] }
  const m = s.members[role]
  return {
    demo: true,
    user: { id: 'demo-' + role, role, displayName: m.name, email: 'demo-' + role + '@example.invalid' },
    csrf: null,
    reports: s.reports
      .filter((r) => r.userId === role)
      .sort((a, b) => b.submittedAt - a.submittedAt)
      .map(({ flags, userId, ...r }) => r),
    favourites: m.favourites,
  }
}
function dispatch(s: Store, path: string, method: string, payload: string, now: number) {
  const [route, query] = path.split('?')
  const [group, id, sub, detail] = route.split('/')
  const data = JSON.parse(payload || '{}')
  const ok = { ok: true }
  const today = vancouver(now).date
  const write = method !== 'GET'
  if (route === 'guide' && !write) return reviewGuide(s, now)
  if (!navigator.onLine && route === 'me' && !write) return account({ ...s, role: null })
  requireThat(navigator.onLine, 'Reconnect to make changes.', 503)
  if (route === 'me' && !write) return account(s)
  if (group === 'venues' && sub === 'reports' && !write) {
    return guestReports(id)
  }
  if (route === 'waitlist' && method === 'POST') {
    email(data.email) // Check format, then discard the address.
    s.waitlist++
    return ok
  }
  if (route === 'auth/demo' && method === 'POST') {
    requireThat(
      data.ageConfirmed && ['user', 'admin'].includes(data.role),
      'Choose a demo role and confirm your age.',
    )
    s.role = data.role
    return ok
  }
  const role = s.role
  requireThat(role, 'Choose a demo role first.', 401)
  const me = s.members[role]
  if (route === 'auth/logout') {
    s.role = null
    return ok
  }
  if (route === 'me' && method === 'PATCH') {
    me.name = line(data.displayName, 'display name', 40)
    return ok
  }
  if (route === 'me' && method === 'DELETE' && data.confirm) {
    s.members[role] = visitor(role)
    s.reports = s.reports.filter((r) => r.userId !== role)
    s.reports.forEach((r) => (r.flags = r.flags.filter((v) => v !== role)))
    s.claims = s.claims.filter((c) => c.userId !== role)
    s.role = null
    return ok
  }
  const exists = (vid: string) =>
    requireThat(
      s.venues.some((v) => v.id === vid),
      'Unknown venue.',
      404,
    )
  if (group === 'favourites') {
    exists(id)
    me.favourites = me.favourites.filter((i) => i !== id)
    if (method === 'PUT') me.favourites.push(id)
    return ok
  }
  if (group === 'claims') {
    exists(data.venueId)
    s.claims.push({
      userId: role,
      id: crypto.randomUUID(),
      venueId: data.venueId,
      message: line(data.message, 'correction or claim', claimLimit, 5),
      submittedAt: now,
      sample: true,
      status: 'pending',
    })
    return ok
  }
  if (group === 'reports') {
    if (sub === 'flag') {
      const r = s.reports.find((r) => r.id === id && r.status === 'approved')
      requireThat(r, 'Comment unavailable.', 404)
      if (!r.flags.includes(role)) r.flags.push(role)
      return ok
    }
    const own = id ? s.reports.find((r) => r.id === id && r.userId === role) : undefined
    if (id) requireThat(own, 'Unknown report.', 404)
    if (method === 'DELETE' && own) {
      s.reports = s.reports.filter((r) => r !== own)
      return ok
    }
    const r = reportInput(data)
    exists(r.venueId)
    const dates = weekend(now)
    requireThat(
      canReport(r.night, now) ||
        (data.demoPreview && r.night > today && [dates.friday, dates.saturday].includes(r.night)),
      'Reports open on the night and close at noon the next day in Vancouver.',
      409,
    )
    const match = s.reports.find(
      (v) => v.venueId === r.venueId && v.night === r.night && v.userId === role,
    )
    requireThat(match === own, 'You already reported this night. Edit it in My reports.', 409)
    const report: Feedback = {
      ...r,
      id: own?.id || crypto.randomUUID(),
      userId: role,
      submittedAt: now,
      flags: [],
      sample: true,
      status: 'pending',
    }
    if (own) Object.assign(own, report)
    else s.reports.push(report)
    return { id: report.id, status: 'pending' }
  }
  requireThat(group === 'admin' && role === 'admin', 'Choose the demo admin role.', 403)
  if (id === 'guide') return reviewGuide(s, now)
  if (id === 'queue')
    return {
      reports: s.reports
        .filter((r) => r.status === 'pending' || r.flags.length)
        .map(({ userId, flags, ...r }) => ({ ...r, flags: flags.length }))
        .sort((a, b) => b.flags - a.flags || a.submittedAt - b.submittedAt),
      claims: s.claims.filter((c) => c.status === 'pending').map(({ userId, ...c }) => c),
      totals: { waitlist: s.waitlist, interest: s.waitlist, users: 0, reports: 0, approved: 0 },
    }
  if (id === 'claims' || id === 'reports') {
    const row = s[id].find((r) => r.id === sub && r.submittedAt === data.seenAt)
    requireThat(row, 'This item changed. Refresh the queue and review it again.', 409)
    row.status = data.status
    if ('flags' in row) row.flags = []
    return ok
  }
  if (id === 'venues') {
    const v = s.venues.find((v) => v.id === sub)
    if (detail === 'featured' && v) {
      v.featured = !!data.featured
      return ok
    }
    const newVenue = venueInput(data, today)
    requireThat(
      !v || method !== 'POST',
      'This ID is already in use. Edit the existing venue or choose a new ID.',
      409,
    )
    if (v) Object.assign(v, newVenue)
    else s.venues.push(newVenue)
    return ok
  }
  if (id === 'nights' && !write)
    return s.nights.filter((n) => n.date === new URLSearchParams(query).get('date'))
  if (id === 'nights') {
    const entries: Night[] = data.entries.map((n: Night, i: number) => {
      try {
        exists(n.venueId)
        requireThat(!n.sample, 'Reset the sample before saving a curator entry.')
        return nightInput(n, today, now)
      } catch (e) {
        throw new Problem(400, 'Row ' + (i + 1) + ' · ' + (e as Error).message)
      }
    })
    requireThat(
      entries.length > 0 &&
        entries.length <= 40 &&
        entries.every((e) => e.date === entries[0].date) &&
        new Set(entries.map((e) => e.venueId)).size === entries.length,
      'Choose up to 40 different venues for a single night.',
    )
    s.nights = s.nights
      .filter((n) => !entries.some((e) => e.date === n.date && e.venueId === n.venueId))
      .concat(entries)
    return { saved: entries.length }
  }
  if (id === 'copy') {
    const rows = s.nights.filter(
      (n) =>
        n.date === addDays(data.date, -7) &&
        !n.sample &&
        !s.nights.some((e) => e.venueId === n.venueId && e.date === data.date),
    )
    s.nights.push(...rows.map((n) => ({ ...blankNight(n.venueId, data.date), updatedAt: now })))
    return { copied: rows.length }
  }
  throw new Problem(404, 'Unavailable in this review.')
}
function reviewResponse(path: string, init: RequestInit = {}) {
  const method = init.method || 'GET'
  try {
    const now = Date.now()
    if (state.friday !== weekend(now).friday) state = initial(now)
    const next = method === 'GET' ? state : structuredClone(state)
    const result = dispatch(next, path, method, String(init.body || ''), now)
    if (method !== 'GET') {
      state = next
      try {
        sessionStorage.setItem(key, JSON.stringify(state))
      } catch {
        /* Memory only. */
      }
    }
    return Response.json(result, { headers: navigator.onLine ? {} : { 'X-VT-Offline': '1' } })
  } catch (e) {
    return Response.json(
      { error: e instanceof Problem ? e.message : 'Check your entry.' },
      { status: e instanceof Problem ? e.status : 400 },
    )
  }
}
function downloadReview(format: string, date: string) {
  if (state.role !== 'admin') return
  const guide = reviewGuide(state, Date.now(), dayOf(date) === 5 ? date : addDays(date, -1), true)
  const data = format === 'json' ? JSON.stringify(guide) : guideCSV(guide, date)
  const blob = URL.createObjectURL(
    new Blob([data], { type: format === 'json' ? 'application/json' : 'text/csv' }),
  )
  const a = document.createElement('a')
  a.href = blob
  a.download = 'pilot-' + date + '.' + format
  a.click()
  setTimeout(() => URL.revokeObjectURL(blob), 3000)
}
function guestReports(id: string) {
  return approved(state, id)
    .sort((a, b) => b.night.localeCompare(a.night) || b.submittedAt - a.submittedAt)
    .slice(0, 30)
    .map(({ flags, userId, drinks, predrank, status, ...r }) => r)
}

export const host: GuideHost = {
  review: true,
  request: async (path, init) => reviewResponse(path, init),
  download: (format, date) => ({
    href: '#export',
    onClick(event) {
      event.preventDefault()
      downloadReview(format, date)
    },
  }),
  snapshot: import.meta.env.SSR ? { guide: reviewGuide(), comments: guestReports } : undefined,
}
