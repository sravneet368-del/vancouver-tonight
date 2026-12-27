import test from 'node:test'
import assert from 'node:assert/strict'
import { canReport, isNight, weekend, vancouver, expiresAt, late, editDeadline } from '../shared/time.ts'
const t = Date.parse
test('Vancouver weekend follows the opening date through the early morning', () => {
  assert.equal(weekend(t('2026-12-25T00:00Z')).thursday, true)
  assert.equal(weekend(t('2026-12-25T00:00Z')).friday, '2026-12-25')
  assert.equal(weekend(t('2026-12-26T10:59Z')).selected, '2026-12-25')
  assert.equal(weekend(t('2026-12-26T11:00Z')).selected, '2026-12-26')
  assert.equal(weekend(t('2026-12-27T08:00Z')).selected, '2026-12-26')
  assert.equal(weekend(t('2026-12-27T11:00Z')).selected, '2027-01-01')
  assert.equal(weekend(t('2026-12-29T01:00Z')).saturday, '2027-01-02')
})
test('local closing time supports same day, overnight, midnight and default', () => {
  assert.equal(expiresAt('2026-12-26'), t('2026-12-27T11:00Z'))
  assert.equal(expiresAt('2026-12-26', '23:00'), t('2026-12-27T06:00Z'))
  assert.equal(expiresAt('2026-12-26', '00:00'), t('2026-12-27T07:00Z'))
  assert.equal(expiresAt('2026-12-26', '02:30'), t('2026-12-27T09:30Z'))
  assert.deepEqual([null, '02:00', '02:01', '23:00'].map(late), [null, false, true, false])
})
test('spring transition and permanent Pacific time even with stale tzdata', () => {
  assert.equal(vancouver(t('2026-03-08T09:59Z')).minutes, 119)
  assert.equal(vancouver(t('2026-03-08T10:00Z')).minutes, 180)
  assert.equal(vancouver(t('2027-01-01T07:00Z')).minutes, 0)
  assert.equal(expiresAt('2025-12-26'), t('2025-12-27T12:00Z'))
})
test('real Fri/Sat dates and report deadline, exclusive of noon', () => {
  assert.equal(isNight('2026-02-30'), false)
  assert.equal(isNight('2026-12-27'), false)
  assert.equal(canReport('2026-12-26', t('2026-12-25T12:00Z')), false)
  const deadline = editDeadline('2026-12-26')
  assert.equal(deadline, t('2026-12-27T19:00Z'))
  assert.equal(canReport('2026-12-26', deadline - 1), true)
  assert.equal(canReport('2026-12-26', deadline), false)
})
