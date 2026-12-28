import type { Guide } from './types.ts'

export function csvCell(value: unknown) {
  const s = Array.isArray(value) ? value.join(' | ') : String(value ?? 'TBC')
  return '"' + (/^\s*[=+\-@]/.test(s) ? "'" : '') + s.replaceAll('"', '""') + '"'
}
export function guideCSV(guide: Guide, date: string) {
  const rows = guide.venues.map((v) => {
    const n = guide.nights.find((row) => row.venueId === v.id && row.date === date)
    const s = guide.summaries.find((row) => row.venueId === v.id)
    return {
      ...v,
      date,
      act: n?.act,
      genre: n?.genre,
      cover: n?.cover,
      guestlist: n?.guestlist,
      opens: n?.opens,
      closes: n?.closes,
      verdict: n?.verdict,
      reason: n?.reason,
      queue: n?.queue,
      sourceUrl: n?.sourceUrl,
      checkedOn: n?.checkedOn,
      updatedAt: n?.updatedAt ? new Date(n.updatedAt).toISOString() : null,
      sampleNight: !!n?.sample,
      count: s?.count ?? 0,
      medianCover: s?.medianCover,
      busy: s?.busy,
      worth: s?.worth,
      lastDate: s?.lastDate,
      sampleReports: !!s?.sample,
    }
  })
  return rows.length
    ? [Object.keys(rows[0]), ...rows.map((r) => Object.values(r))]
        .map((row) => row.map(csvCell).join(','))
        .join('\r\n')
    : ''
}
