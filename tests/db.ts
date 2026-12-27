import { DatabaseSync, type SQLInputValue } from 'node:sqlite'
import { readdirSync, readFileSync } from 'node:fs'
import { seed } from '../scripts/seed.ts'
import type { Env, Context } from '../worker/http.ts'
import { vancouver } from '../shared/time.ts'
export const now = Date.parse('2026-12-27T07:30Z')
export const origin = 'http://localhost:8787'
export const appOrigin = 'https://pilot.example.invalid'

export function database(production = false) {
  const db = new DatabaseSync(':memory:')
  for (const file of readdirSync('migrations')
    .filter((f) => f.endsWith('.sql'))
    .sort())
    db.exec(readFileSync('migrations/' + file, 'utf8'))
  db.exec(seed(production ? 'production' : 'local', now))
  class Query {
    sql: string
    args: SQLInputValue[]
    constructor(sql: string, args: SQLInputValue[] = []) {
      this.sql = sql
      this.args = args
    }
    bind(...args: SQLInputValue[]) {
      return new Query(this.sql, args)
    }
    async first(key?: string) {
      const row = db.prepare(this.sql).get(...this.args)
      if (!row) return null
      return key ? row[key] : { ...row }
    }
    runSync() {
      const stmt = db.prepare(this.sql)
      const results = stmt.all(...this.args).map((row) => ({ ...row }))
      const changes = db.prepare('SELECT changes() AS n').get()!.n
      return { success: true, results, meta: { changes } }
    }
    async run() {
      return this.runSync()
    }
    async all() {
      return this.runSync()
    }
  }
  const DB = {
    prepare: (sql: string) => new Query(sql),
    async batch(items: Query[]) {
      db.exec('BEGIN')
      try {
        const results = items.map((x) => x.runSync())
        db.exec('COMMIT')
        return results
      } catch (e) {
        db.exec('ROLLBACK')
        throw e
      }
    },
  }
  const env = {
    ENVIRONMENT: production ? 'production' : 'local',
    DB,
    APP_ORIGIN: production ? appOrigin : undefined,
    GOOGLE_CLIENT_ID: production ? 'test-client' : undefined,
    GOOGLE_CLIENT_SECRET: production ? 'fixture-only' : undefined,
  } as unknown as Env
  return { db, env }
}
export function request(
  env: Env,
  path: string,
  method = 'GET',
  data?: unknown,
  headers: Record<string, string> = {},
  time = now,
  base = env.APP_ORIGIN ?? origin,
): Context {
  const url = new URL(path, base)
  const req = new Request(url, {
    method,
    headers: { Origin: url.origin, 'Content-Type': 'application/json', 'X-VT-Request': '1', ...headers },
    body: method === 'GET' ? undefined : JSON.stringify(data ?? {}),
  })
  return {
    env,
    db: env.DB,
    request: req,
    url,
    now: time,
    today: vancouver(time).date,
    demo: env.ENVIRONMENT === 'local',
  }
}
