import test from 'node:test'
import assert from 'node:assert/strict'
import { parseSheet, importHeader, missing } from '../shared/bulk.ts'
import { venues } from '../scripts/seed.ts'
const date = '2027-01-01',
  today = '2026-12-27'
const price = [
  'the-pint',
  'TBC',
  'TBC',
  '0',
  '20:00',
  '02:30',
  'TBC',
  '4',
  'Editorial test only',
  'TBC',
  'https://example.invalid/test',
  today,
]
test('tabular paste preserves zeros, dates and blank fields, rejects bad or repeated rows', () => {
  const input = [importHeader, price.join('\t')].join('\r\n')
  const row = parseSheet(input, venues, date, today)['the-pint']
  assert.equal(row.cover, 0)
  assert.equal(row.checkedOn, today)
  assert.equal(row.date, date)
  assert.equal(row.queue, null)
  assert.equal(row.act, null)
  assert.equal(row.sample, false)
  assert.deepEqual(missing(row), ['DJ / act', 'Genre', 'Guestlist', 'Queue'])
  assert.throws(() => parseSheet(input + '\n' + price.join('\t'), venues, date, today), /Duplicate/)
  assert.throws(() =>
    parseSheet(input.replace('https://example.invalid/test', 'TBC'), venues, date, today),
  )
  assert.throws(() => parseSheet(input.replace('the-pint', 'unknown'), venues, date, today))
  assert.throws(() => parseSheet(input.replace('20:00', '25:00'), venues, date, today))
  assert.throws(() => parseSheet('the-pint\tTBC', venues, date, today), /column/)
})
test('all 40 slots can be entered at once, over-sized batches stop before a save', () => {
  const roster = Array.from({ length: 41 }, (_, i) => ({ ...venues[0], id: 'place-' + i }))
  const rows = roster.map((v) => [v.id, ...Array(11).fill('TBC')].join('\t'))
  assert.equal(Object.keys(parseSheet(rows.slice(0, 40).join('\n'), roster, date, today)).length, 40)
  assert.throws(() => parseSheet(rows.join('\n'), roster, date, today))
})
