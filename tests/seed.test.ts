import test from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { readFileSync } from 'node:fs'
import { samples } from '../data/samples.ts'
import { seed, venues, cleanSamples } from '../scripts/seed.ts'
import { venueInput, nightInput, blankNight } from '../shared/validate.ts'
const now = Date.parse('2026-12-27T07:30Z')
const today = '2026-12-27'
function database() {
  const db = new DatabaseSync(':memory:')
  db.exec(readFileSync('migrations/0001_pilot.sql', 'utf8'))
  return db
}
const count = (db: DatabaseSync, table: string) =>
  db.prepare('SELECT count(*) AS n FROM ' + table).get()!.n
test('venue data has a unique ID, source and real check date per record and menu proof for prices', () => {
  assert.ok(venues.length >= 30 && venues.length <= 40)
  assert.equal(new Set(venues.map((v: { id: string }) => v.id)).size, venues.length)
  for (const v of venues) {
    assert.deepEqual(venueInput(v, today), v)
    if (v.menuUrl) assert.ok(v.sources.includes(v.menuUrl))
    assert.match(v.address, /^\d+ /)
  }
  assert.throws(() => venueInput({ ...venues[0], beerMin: 0, beerMax: 0 }, today))
  assert.throws(() => venueInput({ ...venues[0], sources: [] }, today))
  assert.throws(() => venueInput({ ...venues[0], website: 'javascript:void(0)' }, today))
})
test('even zero cover needs a URL and date, including sample nights', () => {
  const trial = blankNight('the-moose', '2026-12-26')
  for (const change of [
    { cover: 0 },
    { guestlist: 'test' },
    { act: 'test' },
    { opens: '23:00' },
    { genre: 'test' },
    { queue: 'test' },
    { verdict: 3, reason: 'test' },
  ]) {
    assert.throws(() => nightInput({ ...trial, ...change }, today, now))
    assert.throws(() => nightInput({ ...trial, ...change, sourceUrl: venues[0].sources[0] }, today, now))
  }
  for (const n of samples(now).nights) {
    assert.equal(n.sample, true)
    assert.ok(n.checkedOn && n.sourceUrl)
    assert.equal(n.cover, null)
    assert.doesNotThrow(() => nightInput(n, today, now))
  }
  for (const n of samples(now + 7 * 86400000).nights)
    for (const f of ['act', 'genre', 'opens', 'closes', 'cover', 'guestlist', 'queue'])
      assert.equal(n[f as keyof typeof n], null)
})
test('seed twice, rotate, clean and preserve operator changes', () => {
  const db = database()
  const sql = seed('local', now)
  db.exec(sql)
  db.exec("UPDATE venues SET name='Updated' WHERE id='the-moose'")
  db.exec(sql)
  assert.equal(count(db, 'venues'), venues.length)
  assert.equal(db.prepare("SELECT name FROM venues WHERE id='the-moose'").get()?.name, 'Updated')
  for (const [table, n] of Object.entries({ users: 3, reports: 7, tonight: 3, claims: 1 }))
    assert.equal(count(db, table), n)
  db.exec(seed('local', now + 86400000 * 7))
  assert.equal(count(db, 'tonight'), 3)
  assert.equal(count(db, 'reports'), 7)
  db.exec(cleanSamples)
  db.exec(cleanSamples)
  assert.equal(count(db, 'venues'), venues.length)
  for (const table of ['users', 'reports', 'tonight', 'claims']) assert.equal(count(db, table), 0)
})
test('production seed is idempotent and contains no accounts, reports or night rows', () => {
  const db = database()
  const sql = seed('production', now)
  db.exec(sql)
  db.exec(sql)
  assert.equal(count(db, 'venues'), venues.length)
  assert.doesNotMatch(sql, /sample-|INSERT INTO (users|tonight|reports|claims)/)
  for (const table of ['users', 'reports', 'tonight', 'claims']) assert.equal(count(db, table), 0)
})
test('summary uses approved rows only, includes free entry and interpolates even medians', () => {
  const db = database()
  db.exec(seed('local', now))
  const summary = () => db.prepare("SELECT * FROM approved_summary WHERE venueId='gorg-o-mish'").get()!
  assert.equal(summary().medianCover, 25)
  assert.equal(summary().busy, 4.3)
  assert.equal(summary().worth, 4.7)
  db.exec(
    "UPDATE reports SET coverPaid=0 WHERE id='sample-report-0';UPDATE reports SET status='pending' WHERE id='sample-report-2'",
  )
  assert.equal(summary().medianCover, 15)
  assert.equal(summary().count, 2)
  db.exec("UPDATE reports SET status='rejected' WHERE id='sample-report-1'")
  assert.equal(summary().medianCover, 0)
  assert.equal(summary().worth, 5)
  assert.equal(summary().busy, 5)
  assert.equal(summary().lastDate, '2026-12-19')
})
