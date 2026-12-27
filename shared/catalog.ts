import type { Card, Guide, Night, Summary, Venue } from './types.ts'
import { expiresAt, late, previousSaturday } from './time.ts'
import { blankNight } from './validate.ts'

export function visibleNight(night: Night, now: number) {
  if (now < expiresAt(night.date, night.closes) && !night.stale) return night
  return {
    ...blankNight(night.venueId, night.date),
    stale: true,
    sample: night.sample,
    updatedAt: night.updatedAt,
  }
}
export function afterHours(guide: Guide, now: number) {
  const previous = previousSaturday(now)
  return previous &&
    guide.nights.some((n) => n.date === previous && !n.stale && now < expiresAt(previous, n.closes))
    ? previous
    : null
}
export function cardsFor(guide: Guide, date: string, now: number): Card[] {
  const summaries = new Map<string, Summary>(guide.summaries.map((r) => [r.venueId, r]))
  const nights = new Map(guide.nights.filter((n) => n.date === date).map((n) => [n.venueId, n]))
  return guide.venues
    .map((venue) => {
      const night = nights.get(venue.id) ?? null
      const stale = night?.stale === true || now >= expiresAt(date, night?.closes)
      return { venue, night: stale ? null : night, stale, summary: summaries.get(venue.id) ?? null }
    })
    .sort(
      (a, b) =>
        (b.night?.verdict ?? 0) - (a.night?.verdict ?? 0) ||
        Number(b.venue.featured) - Number(a.venue.featured) ||
        a.venue.name.localeCompare(b.venue.name, 'en'),
    )
}

export type Filters = {
  search: string
  area: string
  genre: string
  vibe: string
  maxCover: number | null
  openLate: boolean
  favourites: boolean
}
export const initial: Filters = {
  search: '',
  area: '',
  genre: '',
  vibe: '',
  maxCover: null,
  openLate: false,
  favourites: false,
}
const normal = (value: string) =>
  value
    .normalize('NFKD')
    .toLowerCase()
    .replace(/['’\u0300-\u036F]/g, '')
export const allTags = (venues: Venue[], field: 'vibes' | 'genres') =>
  [...new Set(venues.flatMap((v) => v[field]))].sort()

// Count venues only once, even when several unknown values prevent a match.
export function filtered(cards: Card[], f: Filters, saved: string[]) {
  const q = normal(f.search.trim())
  const missing = new Set<string>()
  let unknown = 0
  const items = cards.filter(({ venue: v, night: n }) => {
    if (f.area && v.area !== f.area) return false
    if (f.favourites && !saved.includes(v.id)) return false
    if (
      q &&
      !normal([v.name, v.address, v.area, ...v.vibes, ...v.genres, n?.act, n?.genre].join(' ')).includes(
        q,
      )
    )
      return false
    if (f.vibe && v.vibes.length > 0 && !v.vibes.includes(f.vibe)) return false
    if (f.genre && n?.genre && n.genre !== f.genre) return false
    if (f.maxCover != null && n?.cover != null && n.cover > f.maxCover) return false
    const openLate = late(n?.closes ?? null)
    if (f.openLate && openLate === false) return false
    const gaps = [
      f.genre && !n?.genre && 'tonight’s genre',
      f.vibe && !v.vibes.length && 'vibe',
      f.maxCover != null && n?.cover == null && 'cover',
      f.openLate && openLate == null && 'closing time',
    ].filter((s): s is string => !!s)
    if (gaps.length) {
      gaps.forEach((s) => missing.add(s))
      unknown++
      return false
    }
    return true
  })
  return { items, unknown, fields: Array.from(missing) }
}
