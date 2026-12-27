import test from 'node:test'
import assert from 'node:assert/strict'
import { productionConfig } from '../scripts/production.ts'
import { readFileSync } from 'node:fs'

test('generated config uses a specific HTTPS Worker, required secret names and a D1 UUID', () => {
  const uuid = '00000000-0000-0000-0000-000000000000'
  const base = 'https://vancouver-tonight.personal-pilot.workers.dev'
  const output = productionConfig(uuid, base)
  assert.match(output, /ENVIRONMENT = "production"/)
  assert.ok(output.includes('APP_ORIGIN = "' + base + '"'))
  assert.ok(output.includes('database_id = "' + uuid + '"'))
  assert.ok(output.includes('required = ["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET"]'))
  assert.doesNotMatch(output, /local-only|ENVIRONMENT = "local"|account_id\s*=|GOOGLE_CLIENT_SECRET\s*=/)
  for (const address of [
    'http://localhost',
    base + '/',
    base + '/api',
    base + '.invalid',
    base + '?id=hello',
    base + '"\ndebug=true',
    'https://other.personal-pilot.workers.dev',
  ])
    assert.throws(() => productionConfig(uuid, address))
  assert.throws(() => productionConfig('local-only', base))
  assert.match(readFileSync('wrangler.toml', 'utf8'), /database_id = "local-only"/)
})
