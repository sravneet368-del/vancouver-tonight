import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { samples } from '../data/samples.ts'
import { vancouver } from '../shared/time.ts'
import { nightInput, reportInput, venueInput } from '../shared/validate.ts'
import { local } from './local.mjs'

export const venues = JSON.parse(readFileSync(new URL('../data/venues.json', import.meta.url), 'utf8'))
const literal = (v: unknown): string => {
  if (v == null) return 'NULL'
  if (typeof v === 'boolean') return v ? '1' : '0'
  if (typeof v === 'number' && Number.isFinite(v)) return String(v)
  if (typeof v === 'string') return "'" + v.replaceAll("'", "''") + "'"
  if (Array.isArray(v)) return literal(JSON.stringify(v))
  throw Error('Unexpected seed value')
}
function insert(table: string, record: object) {
  return `INSERT INTO ${table} (${Object.keys(record).join(',')}) VALUES (${Object.values(record).map(literal).join(',')}) ON CONFLICT DO NOTHING;`
}
export const cleanSamples = `DELETE FROM tonight WHERE sample=1;
DELETE FROM claims WHERE sample=1;
DELETE FROM reports WHERE sample=1;
DELETE FROM users WHERE sample=1;`
export function seed(mode: 'local' | 'production' | 'clean', now = Date.now()) {
  if (mode === 'clean') return cleanSamples
  const today = vancouver(now).date
  const sql = venues.map((v: unknown) => insert('venues', venueInput(v, today)))
  if (mode === 'local') {
    const data = samples(now)
    // Rotate only fixtures on a new business night. Never replace a curator's edit.
    sql.push(`DELETE FROM tonight WHERE sample=1 AND date<>${literal(data.nights[0].date)};`)
    sql.push(
      `DELETE FROM reports WHERE sample=1 AND userId IN (SELECT id FROM users WHERE sample=1) AND night<>${literal(data.reports[0].night)};`,
    )
    for (const n of data.nights) {
      nightInput(n, today, n.updatedAt)
      sql.push(insert('tonight', n))
    }
    for (const u of data.users) sql.push(insert('users', u))
    for (const r of data.reports) {
      reportInput(r)
      sql.push(insert('reports', r))
    }
    for (const c of data.claims) sql.push(insert('claims', c))
  }
  return sql.join('\n') + '\n'
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const mode = process.argv[2]?.slice(2)
  if (mode !== 'local' && mode !== 'clean' && mode !== 'production')
    throw Error('Use --local, --clean or --production.')
  mkdirSync('.local', { recursive: true })
  const file = `.local/seed-${mode}.sql`
  writeFileSync(file, seed(mode))
  if (mode === 'production') console.log(`${file} contains venues only. No remote changes made.`)
  else local(['d1', 'execute', 'DB', '--local', '--file', file, ...process.argv.slice(3)])
}
