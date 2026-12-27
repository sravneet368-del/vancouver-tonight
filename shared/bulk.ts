import type { Night, Venue } from './types.ts'
import { blankNight, factKeys, nightInput, requireThat } from './validate.ts'
import { dayOf } from './time.ts'

export const columns = [
  ['act', 'DJ / act'],
  ['genre', 'Genre'],
  ['cover', 'Cover'],
  ['opens', 'Opens'],
  ['closes', 'Closes'],
  ['guestlist', 'Guestlist'],
  ['verdict', 'Verdict'],
  ['reason', 'Reason'],
  ['queue', 'Queue'],
  ['sourceUrl', 'Source URL'],
  ['checkedOn', 'Checked on'],
] as const
export type Field = (typeof columns)[number][0]
export const importHeader = ['venueId', ...columns.map(([k]) => k)].join('\t')
export function withField(row: Night, key: Field, raw: string, today: string): Night {
  const value = raw.trim().toUpperCase() === 'TBC' || !raw.trim() ? null : raw
  const draft = {
    ...row,
    [key]: value != null && (key === 'cover' || key === 'verdict') ? Number(value) : value,
  }
  if (key === 'sourceUrl') draft.checkedOn = value ? (draft.checkedOn ?? today) : null
  return draft
}
export function parseSheet(input: string, venues: Venue[], date: string, today: string) {
  const lines = input
    .replace(/\r/g, '')
    .split('\n')
    .filter((l) => l.trim())
  if (lines[0] === importHeader) lines.shift()
  requireThat(lines.length > 0 && lines.length <= 40, 'Paste 1 to 40 rows.')
  const rows: Record<string, Night> = {}
  for (const [i, line] of lines.entries()) {
    const [id, ...cells] = line.split('\t').map((c) => c.trim())
    const prefix = 'Row ' + (i + 1) + ' · '
    requireThat(
      venues.some((v) => v.id === id),
      prefix + 'Use a venue ID from the template.',
    )
    requireThat(!(id in rows), prefix + 'Duplicate venue ID.')
    requireThat(cells.length === columns.length, prefix + 'Keep every column, including blanks.')
    let n = blankNight(id, date)
    columns.forEach(([key], j) => {
      n = withField(n, key, cells[j], today)
    })
    try {
      rows[id] = nightInput(n, today, 0)
    } catch (e) {
      throw new Error(prefix + (e instanceof Error ? e.message : 'Check this row.'))
    }
  }
  return rows
}
export function missing(n: Night) {
  if (n.sample) return ['Replace sample']
  return columns
    .filter(([key]) => factKeys.some((k) => k === key) && n[key] == null)
    .map(([, title]) => title)
}
export function typicalDate(date: string) {
  return dayOf(date) === 5 ? 'Friday' : 'Saturday'
}
