import { readFileSync, writeFileSync } from 'node:fs'
import { site } from '../shared/config.ts'
const read = (name) => JSON.parse(readFileSync('data/' + name + '.json', 'utf8'))
const venues = read('venues')
const notes = read('notes')
const cost = (low, high) =>
  low == null
    ? 'TBC'
    : low === high
      ? '$' + low.toFixed(2)
      : '$' + low.toFixed(2) + '–' + high.toFixed(2)
const count = (field) =>
  venues.filter((v) => (Array.isArray(v[field]) ? v[field].length : v[field] != null)).length
const coverage = [
  ['Name, address and verification date', 'lastVerified'],
  ['Website', 'website'],
  ['Editorial vibe tags', 'vibes'],
  ['Approximate SkyTrain suggestion', 'skytrain'],
  ['Usual hours', 'hours'],
  ['Usual genres', 'genres'],
  ['Age policy', 'ageLimit'],
  ['Door label', 'door'],
  ['Dress code', 'dressCode'],
  ['Ticket or guestlist link', 'ticketUrl'],
  ['Official Instagram link', 'instagram'],
  ['Regular beer selection', 'beerMin'],
  ['Regular cocktail selection', 'cocktailMin'],
  ['At least one drink price', 'menuUrl'],
]
const link = (url) => '[' + new URL(url).hostname.replace(/^www\./, '') + '](' + url + ')'
const text = [
  '# Venue evidence register',
  '',
  'Regenerate with `npm run sources` after a seed change. All dates are ISO calendar dates in Vancouver. These public pages were reviewed individually. A directory entry supports an address. Check a dated listing before relying on tonight’s hours.',
  '',
  `The seed contains **${venues.length} verified venue names and addresses**. ${count('hours')} have typical weekend hours. ${count('menuUrl')} venues have verified menu examples, including ${count('beerMin')} with beer and ${count('cocktailMin')} with cocktails. The production seed has **zero tonight claims**. Missing tonight rows mean TBC for every night field, including act, genre, door charge, free-before terms, hours, queue and verdict.`,
  '',
  '## Coverage by field',
  '',
  '| Profile field | Populated | TBC or absent |',
  '| --- | ---: | ---: |',
  ...coverage.map(
    ([title, field]) => `| ${title} | ${count(field)} | ${venues.length - count(field)} |`,
  ),
  '',
  'The counts include editorial descriptions and approximate station suggestions, as described below. The dated venue sources are separate from the illustrative reports.',
  '',
  '## How to read these records',
  '',
  '- Each date applies to the linked public sources in the same row. Typical hours and recurring genres do not establish tonight’s lineup or close. Tags are editorial summaries of the format on the linked pages. Only venue-specific age information is shown. The pilot itself is always 19+.',
  '- Prices are selected regular menu examples in CAD, excluding tips and any extra tax. Equal endpoints represent a single listed price. Never use a promo, a previous report, a ticket range or a minimum spend as the door price. The absence of a ticket link does not imply free entry.',
  '- Areas are browsing clusters. Rail suggestions are approximate nearest stations by block, using the [TransLink downtown map](' +
    site.stationMap +
    '). They are not measured routes. Check the [trip planner](' +
    site.tripPlanner +
    ') and [NightBus](' +
    site.nightBus +
    ') before travel. No last-train promises.',
  '- A door label summarizes published dress guidance. Admission is up to the venue. Unclear fields are TBC. See the links for dress exceptions.',
  '',
  ...[...new Set(venues.map((v) => v.area))].flatMap((area) => {
    const group = venues.filter((v) => v.area === area)
    return [
      '## ' + area + ' · ' + group.length,
      '',
      '| Venue · checked | Profile and sources | Typical Fri/Sat · door | Beer · cocktail |',
      '| --- | --- | --- | --- |',
      ...group.map((v) =>
        [
          '**' +
            v.name +
            '** · ' +
            v.address +
            '<br>' +
            v.lastVerified +
            '<br>Rail · ' +
            (v.skytrain ?? 'TBC'),
          v.vibes.join(', ') +
            '<br>Genres · ' +
            (v.genres.join(', ') || 'TBC') +
            '<br>' +
            v.sources.map(link).join(' · ') +
            '<br>' +
            (v.website ? '[Website](' + v.website + ')' : 'Website TBC') +
            (v.instagram ? ' · [Instagram](' + v.instagram + ')' : '') +
            '<br>' +
            (v.ticketUrl ? '[Tickets or guestlist](' + v.ticketUrl + ')' : 'Ticket link TBC') +
            (notes[v.id] ? '<br>' + notes[v.id] : ''),
          (v.hours ?? 'TBC') +
            '<br>Venue age · ' +
            (v.ageLimit ?? 'TBC') +
            '<br>Door · ' +
            (v.door ?? 'TBC') +
            '<br>Dress · ' +
            (v.dressCode ?? 'TBC'),
          cost(v.beerMin, v.beerMax) +
            ' · ' +
            cost(v.cocktailMin, v.cocktailMax) +
            (v.menuUrl ? '<br>[' + v.menuNote + '](' + v.menuUrl + ')' : ''),
        ]
          .map((s) => s.replaceAll('|', '/'))
          .join(' | '),
      ),
      '',
    ]
  }),
  '## Local examples only',
  '',
  'Three sample editorial verdicts illustrate the interface. Dated source material is used only when the seeded night is 2026-12-26, checked 2026-12-27 during the same operating night. See [the event listing for Gorg-O-Mish](https://ra.co/events/2604198) and [the dated Twelve West listing](https://app.discotech.me/events/38152266-saturdays-at-twelve-west). A conditional waiver does not establish what someone arriving later will pay. For other dates the sample picks keep only profile-based editorial copy. No cover is assumed. Historical SAMPLE survey answers are simulated examples. They cannot establish a venue price. All examples live in `data/samples.ts`.',
  '',
  '## Left out during the timebox',
  '',
  '- [The Morrissey](https://dailyhive.com/vancouver/morrissey-pub-vancouver) and [The Living Room / The Basement](https://dailyhive.com/vancouver/hotel-belmont-vancouver-restaurant) had closure or pause reports. A historic menu page is insufficient.',
  '- [Bar None / Heist](https://dailyhive.com/vancouver/vancouver-nightlife-heist-venue) changed identity. Current first-party operations were unclear. [The Stock Room](https://nomsmagazine.com/report-hundy-yaletown-closed/) also had a closure report.',
  '- [The Irish Heather](https://www.irishheather.com/about) now describes a Chinatown location. [Studio X](https://www.studioxvancouver.ca/venue) is a different entertainment format from the music and bar pilot. Mansion, Fortune Sound Club and Village Studios are outside the chosen core blocks.',
  '',
].join('\n')
if (process.argv.includes('--check')) {
  if (readFileSync('docs/DATA_SOURCES.md', 'utf8') !== text) throw Error('Run npm run sources')
} else writeFileSync('docs/DATA_SOURCES.md', text)
