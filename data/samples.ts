// The only fixture inventory. Excluded entirely by the production seed.
import { addDays, localInstant, weekend } from '../shared/time.ts'
import { blankNight } from '../shared/validate.ts'

export function samples(now: number) {
  const date = weekend(now).selected
  const historical = addDays(date, -7)
  const recorded = localInstant(historical, 23 * 60)
  const boxingDay = date === '2026-12-26'
  const nights = [
    {
      ...blankNight('gorg-o-mish', date),
      verdict: 5,
      reason: 'Go for the long sets and stay for the sunrise.',
      sourceUrl: 'https://www.gorgomish.com/faq',
      ...(boxingDay
        ? {
            act: 'Mathew Jonson (live), DJ D.Dee, Overland & Leon V',
            genre: 'Techno',
            opens: '23:00',
            closes: '08:00',
            sourceUrl: 'https://ra.co/events/2604198',
          }
        : {}),
    },
    {
      ...blankNight('twelve-west', date),
      verdict: 4,
      reason: 'A big sound system for a dress-up night with friends.',
      sourceUrl: 'https://twelvewest.ca/',
      ...(boxingDay
        ? {
            genre: 'Top 40',
            opens: '21:30',
            guestlist: 'Discotech listed a waiver before 10:30 pm. Later cover TBC.',
            sourceUrl: 'https://app.discotech.me/events/38152266-saturdays-at-twelve-west',
          }
        : {}),
    },
    {
      ...blankNight('the-moose', date),
      verdict: 4,
      reason: 'Pick the jukebox and a draft over a packed dance floor.',
      sourceUrl: 'https://themoosevancouver.ca/pages/drink-menu',
    },
  ].map((n) => ({ ...n, sample: true, checkedOn: '2026-12-27', updatedAt: now }))
  const users = ['a', 'b', 'c'].map((key, i) => ({
    id: 'sample-' + key,
    displayName: 'Sample ' + (i + 1),
    email: 'sample-' + key + '@example.invalid',
    createdAt: recorded,
    sample: true,
  }))
  const reports = [
    ['a', 'gorg-o-mish', 25, 2, true, 5, 5, 'The floor filled up late. Plenty of room near the back.'],
    ['b', 'gorg-o-mish', 30, 1, false, 4, 4, 'Great sound from the middle of the room.'],
    ['c', 'gorg-o-mish', 25, 0, false, 4, 5, 'Stayed for the closing set.'],
    ['b', 'twelve-west', 20, 2, false, 4, 4, 'The line moved faster than it looked.'],
    ['c', 'the-moose', 0, 1, false, 3, 4, 'We found seats by the jukebox.'],
    ['a', 'the-pint', 10, 1, false, 4, 4, 'A good mix of throwbacks after the game.'],
    ['b', 'hello-goodbye', 15, 1, false, 3, 3, 'The entrance took us a minute to find.'],
  ].map(([key, venueId, coverPaid, drinks, predrank, busy, worth, comment], i) => ({
    id: 'sample-report-' + i,
    userId: 'sample-' + key,
    venueId,
    night: historical,
    coverPaid,
    drinks,
    predrank,
    busy,
    worth,
    comment,
    status: i < 5 ? 'approved' : 'pending',
    submittedAt: recorded + i * 60000,
    sample: true,
  }))
  const claims = [
    {
      id: 'sample-claim',
      userId: 'sample-c',
      venueId: 'the-roxy',
      message: 'The contact page and the guestlist have different closing times. Please check.',
      submittedAt: recorded,
      sample: true,
    },
  ]
  return { nights, users, reports, claims }
}
