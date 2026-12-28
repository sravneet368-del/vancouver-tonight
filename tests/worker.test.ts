import assert from 'node:assert/strict'
import test from 'node:test'
import { seed } from '../scripts/seed.ts'
import { handle } from '../worker/index.ts'
import { blankNight } from '../shared/validate.ts'
import { database, appOrigin, request, now } from './db.ts'
import { afterHours, cardsFor } from '../shared/catalog.ts'
import { csvCell } from '../shared/export.ts'
import type { Account, Guide, PublicReport, Queues, Night } from '../shared/types.ts'

const report = {
  night: '2026-12-26',
  venueId: 'the-moose',
  coverPaid: 0,
  drinks: 1,
  predrank: false,
  busy: 3,
  worth: 4,
  comment: 'Good music.',
}
const claim = { venueId: 'the-roxy', message: 'Please review weekend hours.' }
const entry = {
  ...blankNight('the-pint', report.night),
  cover: 0,
  verdict: 4,
  reason: 'Test entry',
  sourceUrl: 'https://example.invalid/event',
  checkedOn: '2026-12-25',
}

function setup(production = false) {
  const { env, db } = database(production)
  function client() {
    const headers: Record<string, string> = {}
    const send = (
      path: string,
      method = 'GET',
      data?: unknown,
      at = now,
      overrides: Record<string, string> = {},
    ) => {
      const ctx = request(env, '/api/' + path, method, data, { ...headers, ...overrides }, at)
      return handle(ctx.request, env, undefined, at)
    }
    function get(path: 'me'): Promise<Account>
    function get(path: 'guide' | 'admin/export?format=json'): Promise<Guide>
    function get(path: 'admin/queue'): Promise<Queues>
    function get(path: `venues/${string}/reports`): Promise<PublicReport[]>
    function get(path: string): Promise<Night[]>
    async function get(path: string): Promise<unknown> {
      const r = await send(path)
      assert.equal(r.status, 200, path)
      return r.json()
    }
    async function login(role: 'admin' | 'user') {
      const response = await send('auth/demo', 'POST', { role, ageConfirmed: true })
      assert.equal(response.status, 200)
      headers.Cookie = response.headers.get('Set-Cookie')!.split(';')[0]
      const me = (await get('me')) as Account
      assert.equal(me.user?.role, role)
      headers['X-VT-CSRF'] = me.csrf!
    }
    return { get, send, login, headers }
  }
  return { guest: client(), user: client(), admin: client(), db, env }
}
test('only public guide and approved anonymized comments reach guests, waitlist is write-only', async () => {
  const { guest, db } = setup()
  assert.equal((await guest.get('guide')).venues.length, 35)
  const comments = await guest.get('venues/gorg-o-mish/reports')
  assert.equal(comments.length, 3)
  assert.ok(
    comments.every(
      (r: object) => !('userId' in r) && !('email' in r) && !('predrank' in r) && !('drinks' in r),
    ),
  )
  assert.deepEqual(await guest.get('venues/the-pint/reports'), [])
  assert.equal((await guest.get('me')).user, null)
  for (const address of ['test@example.invalid', 'Test@Example.invalid'])
    assert.equal((await guest.send('waitlist', 'POST', { email: address })).status, 200)
  assert.equal(db.prepare('SELECT count(*) AS n FROM waitlist').get()!.n, 1)
  assert.equal((await guest.send('waitlist')).status, 404)
  assert.equal((await guest.send('waitlist', 'POST', { email: 'wrong' })).status, 400)
  const paths = [
    'reports',
    'reports/sample-report-1/flag',
    'claims',
    'favourites/the-pint',
    'me',
    'auth/logout',
  ]
  for (const path of paths) assert.equal((await guest.send(path, 'POST', report)).status, 401)
})
test('guest and member denied every admin operation, role changes take effect immediately', async () => {
  const { guest, user, admin, db } = setup()
  await user.login('user')
  await admin.login('admin')
  for (const [path, method] of [
    ['queue', 'GET'],
    ['guide', 'GET'],
    ['venues/the-pint', 'POST'],
    ['export?format=csv', 'GET'],
    ['nights', 'GET'],
    ['nights', 'PUT'],
    ['copy', 'POST'],
    ['reports/sample-report-1', 'PUT'],
    ['claims/sample-claim', 'PUT'],
    ['venues/the-pint', 'PUT'],
    ['venues/the-pint/featured', 'PUT'],
  ]) {
    for (const [who, code] of [
      [guest, 401],
      [user, 403],
    ] as const)
      assert.equal((await who.send('admin/' + path, method)).status, code, path)
  }
  assert.equal((await admin.get('admin/queue')).reports.length, 2)
  db.exec("UPDATE users SET role='user' WHERE id='demo-admin'")
  assert.equal((await admin.send('admin/queue')).status, 403)
})
test('one editable report per night, pending on change, owner checks, moderation, flags and noon boundary', async () => {
  const { user, admin, guest } = setup()
  await user.login('user')
  await admin.login('admin')
  assert.equal((await user.send('reports', 'POST', { ...report, comment: 'a'.repeat(161) })).status, 400)
  const created = await user.send('reports', 'POST', {
    ...report,
    status: 'approved',
    userId: 'demo-admin',
  })
  assert.equal(created.status, 201)
  const { id } = (await created.json()) as { id: string }
  assert.equal((await user.send('reports', 'POST', report)).status, 409)
  assert.equal((await user.get('me')).reports[0].status, 'pending')
  assert.equal((await guest.get('venues/the-moose/reports')).length, 1)
  assert.equal((await admin.send('reports/' + id, 'PUT', report)).status, 404)
  assert.equal((await admin.send('reports/' + id, 'DELETE')).status, 404)
  assert.equal(
    (await admin.send('admin/reports/' + id, 'PUT', { status: 'approved', seenAt: now })).status,
    200,
  )
  assert.equal((await guest.get('venues/the-moose/reports')).length, 2)
  assert.equal((await guest.send('reports/' + id + '/flag', 'POST')).status, 401)
  for (let i = 0; i < 2; i++)
    assert.equal((await user.send('reports/' + id + '/flag', 'POST')).status, 200)
  assert.equal((await admin.get('admin/queue')).reports[0].flags, 1)
  assert.equal((await user.send('reports/' + id, 'PUT', { ...report, worth: 2 })).status, 200)
  assert.equal((await user.get('me')).reports[0].status, 'pending')
  assert.equal((await guest.get('venues/the-moose/reports')).length, 1)
  assert.equal((await user.send('reports/' + id, 'PUT', { ...report, venueId: 'the-pint' })).status, 404)
  assert.equal(
    (await user.send('reports/' + id, 'PUT', report, Date.parse('2026-12-27T19:00Z'))).status,
    409,
  )
  assert.equal(
    (await user.send('reports/' + id, 'DELETE', {}, Date.parse('2026-12-27T19:00Z'))).status,
    200,
  )
  assert.deepEqual((await user.get('me')).reports, [])
})
test('favourites, display names, claims queue, write limits, CSRF and deletion are scoped to the account', async () => {
  const { user, admin, db } = setup()
  await user.login('user')
  await admin.login('admin')
  const path = 'favourites/the-pint'
  assert.equal((await user.send(path, 'PUT', {}, now, { 'X-VT-CSRF': '' })).status, 403)
  assert.equal((await user.send(path, 'PUT', {}, now, { Origin: appOrigin })).status, 403)
  assert.equal((await user.send(path, 'PUT', { userId: 'demo-admin' })).status, 200)
  assert.equal((await admin.send(path, 'DELETE')).status, 200)
  assert.deepEqual((await user.get('me')).favourites, ['the-pint'])
  assert.deepEqual((await admin.get('me')).favourites, [])
  const profile = await user.send('me', 'PATCH', { displayName: 'Updated', role: 'admin' })
  assert.equal(profile.status, 200)
  const me = await user.get('me')
  assert.ok(me.user)
  assert.equal(me.user.role, 'user')
  assert.equal(me.user.displayName, 'Updated')
  await user.send('waitlist', 'POST', { email: me.user.email })
  for (let i = 0; i < 3; i++) assert.equal((await user.send('claims', 'POST', claim)).status, 201)
  assert.equal((await user.send('claims', 'POST', claim)).status, 429)
  const next = (await admin.get('admin/queue')).claims.find((c: { sample: boolean }) => !c.sample)
  assert.ok(next)
  assert.equal(
    (
      await admin.send('admin/claims/' + next.id, 'PUT', {
        status: 'resolved',
        seenAt: next.submittedAt,
      })
    ).status,
    200,
  )
  assert.equal((await admin.get('admin/queue')).claims.length, 3)
  await user.send('reports', 'POST', report)
  await user.send('reports/sample-report-0/flag', 'POST')
  assert.equal((await user.send('me', 'DELETE', {})).status, 400)
  assert.equal((await user.send('me', 'DELETE', { confirm: true })).status, 200)
  assert.equal((await user.get('me')).user, null)
  for (const table of ['favourites', 'reports', 'claims', 'sessions', 'rate_limits', 'flags'])
    assert.equal(
      db.prepare('SELECT count(*) AS n FROM ' + table + " WHERE userId='demo-user'").get()!.n,
      0,
    )
  assert.equal(db.prepare('SELECT count(*) AS n FROM waitlist').get()!.n, 0)
  assert.equal((await admin.get('me')).user?.role, 'admin')
})
test('report attempts are capped per hour even across venues or duplicate attempts', async () => {
  const { user } = setup()
  await user.login('user')
  for (let i = 0; i < 12; i++)
    assert.equal((await user.send('reports', 'POST', report)).status, i === 0 ? 201 : 409)
  assert.equal((await user.send('reports', 'POST', report)).status, 429)
  assert.equal((await user.send('reports', 'POST', report, now + 3600000)).status, 409)
})
test('admin atomic bulk update, safe copy, venue editor, featured flag and private exports', async () => {
  const { admin, guest } = setup()
  await admin.login('admin')
  const put = (...entries: unknown[]) => admin.send('admin/nights', 'PUT', { entries })
  const invalid = { ...entry, venueId: 'the-roxy', sourceUrl: null, checkedOn: null }
  assert.equal((await put(entry, invalid)).status, 400)
  assert.equal((await admin.get('admin/nights?date=' + entry.date)).length, 3)
  const guide = await guest.get('guide')
  const venue = guide.venues[0]
  assert.equal(
    (await admin.send('admin/venues/' + venue.id, 'PUT', { ...venue, genres: ['Dance'] })).status,
    200,
  )
  assert.equal(
    (await admin.send('admin/venues/' + venue.id + '/featured', 'PUT', { featured: true })).status,
    200,
  )
  assert.equal((await guest.get('guide')).venues[0].featured, true)
  const group = guide.venues
    .slice(0, 28)
    .map((v: { id: string }) => ({ ...entry, venueId: v.id, date: '2026-12-19' }))
  assert.equal((await put(...group)).status, 200)
  assert.equal((await put({ ...entry, venueId: venue.id })).status, 200)
  const copy = () => admin.send('admin/copy', 'POST', { date: entry.date })
  await copy()
  assert.equal(((await (await copy()).json()) as { copied: number }).copied, 0)
  const rows = await admin.get('admin/nights?date=' + entry.date)
  assert.equal(rows.find((r: { venueId: string }) => r.venueId === venue.id)?.cover, 0)
  const copied = rows.find((r: { venueId: string }) => r.venueId === group[1].venueId)
  assert.ok(copied)
  assert.equal(copied.cover, null)
  assert.equal(copied.verdict, null)
  assert.equal(copied.sourceUrl, null)
  const csv = await admin.send('admin/export?format=csv')
  assert.match(csv.headers.get('Content-Disposition')!, /attachment/)
  assert.equal((await csv.text()).split('\r\n').length, 36)
  assert.equal(csvCell('=SUM(1,2)'), '"\'=SUM(1,2)"')
  const exported = await admin.get('admin/export?format=json')
  assert.equal(exported.venues.length, 35)
  assert.doesNotMatch(JSON.stringify(exported), /tokenHash|googleSub|example.invalid@/)
})
test('hosted demo impersonation blocked, local launch on remote host fails closed', async () => {
  const { guest, env } = setup(true)
  assert.equal(
    (await guest.send('auth/demo', 'POST', { role: 'admin', ageConfirmed: true })).status,
    404,
  )
  assert.equal((await guest.get('guide')).demo, false)
  const misconfigured = { ...env, ENVIRONMENT: 'local' } as const
  const ctx = request(misconfigured, '/api/auth/demo', 'POST', { role: 'admin', ageConfirmed: true })
  assert.equal((await handle(ctx.request, misconfigured)).status, 403)
  assert.equal((await guest.send('auth/google/callback?state=bad')).status, 303)
})

test('Sunday after 4am keeps the one confirmed late close accessible until 8am', async () => {
  const { guest } = setup()
  const early = Date.parse('2026-12-27T11:00:00Z')
  const close = Date.parse('2026-12-27T15:00:00Z')
  const guide: Guide = await (await guest.send('guide', 'GET', undefined, early)).json()
  assert.equal(guide.friday, '2027-01-01')
  assert.deepEqual(
    guide.nights.map((n) => n.venueId),
    ['gorg-o-mish'],
  )
  assert.equal(afterHours(guide, early), '2026-12-26')
  assert.equal(afterHours(guide, close), null)
  assert.equal(
    cardsFor(guide, '2026-12-26', close).find((c) => c.venue.id === 'gorg-o-mish')?.stale,
    true,
  )
  const fresh: Guide = await (await guest.send('guide', 'GET', undefined, close)).json()
  assert.deepEqual(fresh.nights, [])
})

test('a stale moderation view cannot publish a comment the curator never saw', async () => {
  const { user, admin, guest } = setup()
  await user.login('user')
  await admin.login('admin')
  const { id } = (await (await user.send('reports', 'POST', report)).json()) as { id: string }
  const seen = (await admin.get('admin/queue')).reports.find((r) => r.id === id)!
  const review = (seenAt: number) =>
    admin.send('admin/reports/' + id, 'PUT', { status: 'approved', seenAt })
  await user.send('reports/' + id, 'PUT', { ...report, comment: 'New text' })
  assert.equal((await review(seen.submittedAt)).status, 409)
  assert.equal((await guest.get('venues/the-moose/reports')).length, 1)
  const latest = (await admin.get('admin/queue')).reports.find((r) => r.id === id)!
  assert.equal(latest.comment, 'New text')
  assert.equal((await review(latest.submittedAt)).status, 200)
  assert.equal((await review(latest.submittedAt)).status, 409)
})

test('pilot interest counts a waitlist member with an account once and returns only counts', async () => {
  const { admin, db } = setup()
  await admin.login('admin')
  db.exec(
    "INSERT INTO users(id,googleSub,email,displayName,createdAt) VALUES ('test-member','fixture','unique@example.invalid','Private',1)",
  )
  for (const email of ['unique@example.invalid', 'standalone@example.invalid']) {
    await admin.send('waitlist', 'POST', { email })
  }
  const q = await admin.get('admin/queue')
  assert.deepEqual(q.totals, { users: 1, waitlist: 2, interest: 2, reports: 0, approved: 0 })
  assert.doesNotMatch(JSON.stringify(q), /example.invalid|test-member|Private/)
})

test('a weekday demo rehearsal is explicit, labelled and survives ordinary reseeding', async () => {
  const { user, db } = setup()
  await user.login('user')
  const thursday = Date.parse('2027-01-01T01:00Z')
  const future = { ...report, night: '2027-01-01' }
  assert.equal((await user.send('reports', 'POST', future, thursday)).status, 409)
  assert.equal(
    (await user.send('reports', 'POST', { ...future, demoPreview: true }, thursday)).status,
    201,
  )
  db.exec(seed('local', thursday))
  const me = (await (await user.send('me', 'GET', undefined, thursday)).json()) as Account
  assert.equal(me.reports.length, 1)
  assert.equal(me.reports[0].sample, true)
  assert.equal(me.reports[0].status, 'pending')
})
