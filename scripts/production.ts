import { readFileSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

export function productionConfig(databaseId: string, origin: string) {
  if (!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(databaseId))
    throw Error('Use the database_id UUID printed by D1 creation.')
  const base = readFileSync(new URL('../wrangler.toml', import.meta.url), 'utf8')
  const name = base.match(/^name = "([a-z0-9-]+)"$/m)?.[1]
  if (
    !name ||
    !origin?.startsWith('https://' + name + '.') ||
    !/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.workers\.dev$/.test(
      origin.slice(('https://' + name + '.').length),
    )
  )
    throw Error('Use the exact HTTPS workers.dev origin for this Worker, without a trailing slash.')
  if (!base.includes('ENVIRONMENT = "local"') || !base.includes('database_id = "local-only"'))
    throw Error('Restore the local Wrangler template before generating a production config.')
  return base
    .replace(
      'ENVIRONMENT = "local"',
      `ENVIRONMENT = "production"
APP_ORIGIN = "${origin}"

[secrets]
required = ["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET"]`,
    )
    .replace('database_id = "local-only"', `database_id = "${databaseId}"`)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    if (process.argv.length !== 4) throw Error('Use npm run config:production -- D1_UUID HTTPS_ORIGIN')
    const config = productionConfig(process.argv[2], process.argv[3])
    writeFileSync('wrangler.production.toml', config, { mode: 0o600 })
    console.log('Wrote ignored wrangler.production.toml. No network calls or provider changes.')
  } catch (e) {
    console.error(e instanceof Error ? e.message : 'Check the configuration.')
    process.exitCode = 1
  }
}
