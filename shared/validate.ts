import { areas, doors, commentLimit } from './config.ts'
import { isDate, isNight } from './time.ts'
import type { Night, ReportInput, Venue } from './types.ts'

export class Problem extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}
export function requireThat(value: unknown, message: string, status = 400): asserts value {
  if (!value) throw new Problem(status, message)
}
export function object(value: unknown) {
  requireThat(value && !Array.isArray(value) && typeof value === 'object', 'Use a JSON object.')
  return value as Record<string, unknown>
}
export function line(value: unknown, label: string, max = 120, min = 1) {
  requireThat(typeof value === 'string', `Check ${label}.`)
  const result = value.trim()
  requireThat(
    !/[\u0000-\u001f\u007f\u2028\u2029]/u.test(result) && result.length >= min && result.length <= max,
    `Use ${min}–${max} characters on one line for ${label}.`,
  )
  return result
}
function optional(value: unknown, label: string, max = 120) {
  if (value == null || value === '') return null
  const result = line(value, label, max, 0)
  return !result || /^tbc$/i.test(result) ? null : result
}
export function slug(value: unknown) {
  const id = line(value, 'venue ID', 64)
  requireThat(/^[a-z0-9]+(-[a-z0-9]+)*$/.test(id), 'Use a lowercase venue ID with hyphens.')
  return id
}
export function email(value: unknown) {
  const result = line(value, 'email', 254).toLowerCase()
  requireThat(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(result), 'Enter an email like name@example.com.')
  return result
}
function list(raw: unknown, label: string, check: (value: unknown) => string, max = 10) {
  requireThat(Array.isArray(raw) && raw.length <= max, `Use up to ${max} ${label}.`)
  return Array.from(new Set(raw.map(check)))
}
function number(value: unknown, label: string, min: number, max: number, price = false) {
  requireThat(
    typeof value === 'number' &&
      Number.isFinite(value) &&
      value >= min &&
      value <= max &&
      (price ? Math.round(value * 100) / 100 === value : Number.isInteger(value)),
    `Enter ${label} between ${min} and ${max}${price ? ' CAD (up to two decimal places)' : ''}.`,
  )
  return value
}
const money = (v: unknown, label: string) => (v == null ? null : number(v, label, 0, 2000, true))
function url(value: unknown) {
  const result = line(value, 'source URL', 650)
  let u: URL
  try {
    u = new URL(result)
  } catch {
    throw new Problem(400, 'Enter a full https:// link.')
  }
  requireThat(
    u.protocol === 'https:' &&
      u.hostname.includes('.') &&
      !u.username &&
      !u.password &&
      !/\s/.test(result) &&
      !u.hostname.endsWith('.local') &&
      !/^[0-9.]+$/.test(u.hostname),
    'Use public HTTPS links without sign-in details.',
  )
  return result
}
const maybeUrl = (value: unknown) => (value == null || value === '' ? null : url(value))
function checked(value: unknown, today: string) {
  const date = line(value, 'date checked', 10)
  requireThat(isDate(date) && date <= today, 'Set the date checked to today or earlier in Vancouver.')
  return date
}
function choice<T extends string>(v: unknown, allowed: readonly T[], label: string): T {
  requireThat(typeof v === 'string' && allowed.includes(v as T), `Select a valid ${label}.`)
  return v as T
}
export function venueInput(raw: unknown, today: string): Venue {
  const v = object(raw)
  const beerMin = money(v.beerMin, 'beer minimum'),
    beerMax = money(v.beerMax, 'beer maximum')
  const cocktailMin = money(v.cocktailMin, 'cocktail minimum'),
    cocktailMax = money(v.cocktailMax, 'cocktail maximum')
  for (const [a, b] of [
    [beerMin, beerMax],
    [cocktailMin, cocktailMax],
  ]) {
    requireThat(
      (a == null && b == null) || (a != null && b != null && b >= a),
      'Use both ends of each drink range, lowest first.',
    )
  }
  const menuUrl = maybeUrl(v.menuUrl)
  const sources = list(v.sources, 'source links', url, 12)
  requireThat(sources.length > 0, 'A venue needs a public source.')
  if (beerMin != null || cocktailMin != null)
    requireThat(menuUrl, 'Add a public menu URL or clear drink prices.')
  if (menuUrl && !sources.includes(menuUrl)) {
    requireThat(sources.length < 12, 'Use at most 12 sources including the menu.')
    sources.push(menuUrl)
  }
  requireThat(typeof v.featured === 'boolean', 'Check featured status.')
  return {
    id: slug(v.id),
    name: line(v.name, 'name', 80),
    area: choice(v.area, areas, 'area'),
    address: line(v.address, 'address'),
    skytrain: optional(v.skytrain, 'station', 80),
    ageLimit: optional(v.ageLimit, 'age policy', 80),
    hours: optional(v.hours, 'typical hours'),
    dressCode: optional(v.dressCode, 'dress code', 200),
    door: v.door == null ? null : choice(v.door, doors, 'door policy'),
    beerMin,
    beerMax,
    cocktailMin,
    cocktailMax,
    menuNote: optional(v.menuNote, 'price note', 180),
    menuUrl,
    vibes: list(v.vibes, 'vibes', (val) => line(val, 'vibe', 32)),
    genres: list(v.genres, 'genres', (val) => line(val, 'genre', 32)),
    ticketUrl: maybeUrl(v.ticketUrl),
    website: maybeUrl(v.website),
    instagram: maybeUrl(v.instagram),
    sources,
    lastVerified: checked(v.lastVerified, today),
    featured: v.featured,
  }
}
function clock(value: unknown) {
  const result = optional(value, 'time', 5)
  requireThat(!result || /^([01]\d|2[0-3]):[0-5]\d$/.test(result), 'Use 24-hour time like 02:30.')
  return result
}
export function nightDate(value: unknown) {
  const date = line(value, 'night', 10)
  requireThat(isNight(date), 'Choose a Friday or Saturday in Vancouver.')
  return date
}
export const factKeys = [
  'act',
  'genre',
  'cover',
  'guestlist',
  'opens',
  'closes',
  'verdict',
  'reason',
  'queue',
] as const
export function blankNight(venueId: string, date: string): Night {
  return {
    venueId,
    date,
    act: null,
    genre: null,
    cover: null,
    guestlist: null,
    opens: null,
    closes: null,
    verdict: null,
    reason: null,
    queue: null,
    sourceUrl: null,
    checkedOn: null,
    updatedAt: 0,
    sample: false,
  }
}
export function nightInput(raw: unknown, today: string, now: number): Night {
  const v = object(raw)
  const night: Night = {
    venueId: slug(v.venueId),
    date: nightDate(v.date),
    act: optional(v.act, 'act'),
    genre: optional(v.genre, 'genre', 48),
    cover: money(v.cover, 'cover'),
    guestlist: optional(v.guestlist, 'guestlist note', 160),
    opens: clock(v.opens),
    closes: clock(v.closes),
    verdict: v.verdict == null ? null : number(v.verdict, 'verdict', 1, 5),
    reason: optional(v.reason, 'reason', 115),
    queue: optional(v.queue, 'queue note', 120),
    sourceUrl: maybeUrl(v.sourceUrl),
    checkedOn: v.checkedOn ? checked(v.checkedOn, today) : null,
    updatedAt: now,
    sample: false,
  }
  requireThat(
    (night.reason == null) === (night.verdict == null),
    'Add a one-line reason with the verdict, or clear both.',
  )
  requireThat(
    (night.sourceUrl == null) === (night.checkedOn == null),
    'Provide both a source and its check date.',
  )
  if (factKeys.some((key) => night[key] != null))
    requireThat(
      night.sourceUrl && night.checkedOn,
      'Tonight’s details need a public source and date checked. Leave unknowns blank for TBC.',
    )
  return night
}
export function reportInput(raw: unknown): ReportInput {
  const v = object(raw)
  requireThat(typeof v.predrank === 'boolean', 'Select yes or no for pre-drinks.')
  return {
    venueId: slug(v.venueId),
    night: nightDate(v.night),
    coverPaid: number(v.coverPaid, 'cover paid', 0, 2000, true),
    drinks: number(v.drinks, 'drinks', 0, 50),
    predrank: v.predrank,
    busy: number(v.busy, 'crowd', 1, 5),
    worth: number(v.worth, 'value', 1, 5),
    comment: line(v.comment ?? '', 'comment', commentLimit, 0),
  }
}
