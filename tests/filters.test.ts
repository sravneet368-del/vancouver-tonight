import assert from 'node:assert/strict'
import test from 'node:test'
import { venues } from '../scripts/seed.ts'
import { cardsFor, filtered, initial, visibleNight } from '../shared/catalog.ts'
import { blankNight } from '../shared/validate.ts'
const now = Date.parse('2026-12-27T07:30Z')
const date = '2026-12-26'
const night = { ...blankNight('the-roxy', date), closes: '03:00', verdict: 5, genre: 'Rock', cover: 0 }
const guide = {
  venues,
  nights: [night, { ...night, venueId: 'the-moose', closes: '02:00', verdict: 3, cover: 15 }],
  friday: '2026-12-25',
  demo: false,
  summaries: [],
  now,
}
test('TBC is never zero or a presumed late close. Show exactly how many could not be checked.', () => {
  const cards = cardsFor(guide, date, now)
  assert.equal(cards.length, 35)
  assert.equal(cards[0].venue.id, 'the-roxy')
  const result = filtered(cards, { ...initial, maxCover: 0, openLate: true }, [])
  assert.equal(result.items.length, 1)
  assert.equal(result.unknown, 33)
  assert.deepEqual(result.fields, ['cover', 'closing time'])
  assert.equal(filtered(cards, { ...initial, favourites: true }, ['the-moose']).items.length, 1)
  assert.equal(
    filtered(cards, { ...initial, search: "Donnellan's", area: 'Granville' }, []).items.length,
    1,
  )
  assert.equal(filtered(cards, { ...initial, genre: 'Rock' }, []).unknown, 33)
  assert.equal(filtered(cards, { ...initial, vibe: 'Jukebox' }, []).items.length, 1)
})
test('expired facts disappear at the actual close, even on an already open screen', () => {
  const expired = Date.parse('2026-12-27T10:00Z')
  assert.equal(visibleNight(night, expired - 1).cover, 0)
  const hidden = visibleNight(night, expired)
  assert.equal(hidden.cover, null)
  assert.equal(hidden.verdict, null)
  assert.equal(hidden.stale, true)
  const early = visibleNight(guide.nights[1], expired)
  assert.equal(
    cardsFor({ ...guide, nights: [early] }, date, expired).find((c) => c.venue.id === 'the-moose')
      ?.stale,
    true,
  )
  assert.equal(cardsFor(guide, date, expired).find((c) => c.venue.id === 'the-roxy')?.night, null)
})
