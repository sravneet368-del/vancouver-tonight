// Model a night as its local opening date. Never use the viewer's date for business rules.
const pacificSwitch = Date.parse('2026-03-08T10:00:00Z')
const minute = 60_000
const pad = (n: number) => String(n).padStart(2, '0')

function offset(t: number) {
  if (t >= pacificSwitch) return -420
  // North American rules in effect since 2007, including the 2025 pilot test dates.
  const year = new Date(t).getUTCFullYear()
  const sunday = (m: number) => ((7 - new Date(Date.UTC(year, m, 1)).getUTCDay()) % 7) + 1
  return t >= Date.UTC(year, 2, sunday(2) + 7, 10) && t < Date.UTC(year, 10, sunday(10), 9) ? -420 : -480
}

export const dayOf = (date: string) => new Date(date + 'T12:00:00Z').getUTCDay()
export function isDate(date: string) {
  return (
    /^20\d\d-\d\d-\d\d$/.test(date) &&
    Number.isFinite(Date.parse(date)) &&
    new Date(date).toISOString().slice(0, 10) === date
  )
}
export function isNight(date: string) {
  return isDate(date) && [5, 6].includes(dayOf(date))
}
export function addDays(date: string, n: number) {
  return new Date(Date.parse(date) + 86400000 * n).toISOString().slice(0, 10)
}
export function vancouver(now: number) {
  const local = new Date(now + offset(now) * minute)
  return {
    date: local.toISOString().slice(0, 10),
    day: local.getUTCDay(),
    minutes: local.getUTCHours() * 60 + local.getUTCMinutes(),
  }
}

export function localInstant(date: string, minutes: number) {
  const wall = Date.parse(date) + minutes * minute
  return wall - offset(wall - offset(wall) * minute) * minute
}

// 00:00–11:59 belong to the next morning. A closing time is a local 24h HH:mm.
export function expiresAt(date: string, close: string | null = null) {
  const [h, m] = (close || '04:00').split(':').map(Number)
  return localInstant(date, (h < 12 ? 1440 : 0) + 60 * h + m)
}
export const editDeadline = (date: string) => localInstant(date, 1440 + 720)
export function canReport(date: string, now: number) {
  return isNight(date) && now >= localInstant(date, 0) && now < editDeadline(date)
}

export function weekend(now = Date.now()) {
  const { date, day, minutes } = vancouver(now)
  const business = minutes < 240 ? addDays(date, -1) : date
  const dow = dayOf(business)
  const friday = addDays(business, 5 - dow)
  const saturday = addDays(friday, 1)
  const selected = dow === 6 ? saturday : friday
  return { friday, saturday, selected, thursday: day === 4, calendarDate: date }
}
// The new guide starts on Sunday at 04:00. Keep access to a longer Saturday
// listing until its own confirmed closing time, always before the noon cutoff.
export function previousSaturday(now: number) {
  const { date, day, minutes } = vancouver(now)
  return day === 0 && minutes >= 240 && minutes < 720 ? addDays(date, -1) : null
}

export function shortDate(
  date: string,
  opts: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric' },
) {
  return new Date(date + 'T12:00:00Z').toLocaleDateString('en-CA', { ...opts, timeZone: 'UTC' })
}
export function clockTime(time: string) {
  const [h, m] = time.split(':').map(Number)
  return `${h % 12 || 12}${m ? ':' + pad(m) : ''} ${h < 12 ? 'am' : 'pm'}`
}
export function stamp(t: number) {
  const { date, minutes } = vancouver(t)
  return shortDate(date) + ' · ' + clockTime(`${Math.floor(minutes / 60)}:${minutes % 60}`)
}
export function late(close: string | null) {
  if (!close) return null
  return close > '02:00' && close < '12:00'
}
