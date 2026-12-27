// Local compilation only. No profile, real account IDs, OAuth clients or uploads.
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'
import { localEnv } from './local.mjs'
import { productionConfig } from './production.ts'

const env = localEnv()
const workspace = mkdtempSync('.local/bundle-')
const checkFile = 'wrangler.check-' + process.pid + '.toml'
let written = false
try {
  const config = productionConfig(
    '00000000-0000-0000-0000-000000000000',
    'https://vancouver-tonight.example.workers.dev',
  )
  writeFileSync(checkFile, config, { flag: 'wx' })
  written = true
  const fixtures = join(workspace, 'fixture.env')
  writeFileSync(fixtures, 'GOOGLE_CLIENT_ID=offline\nGOOGLE_CLIENT_SECRET=offline\n')
  const result = spawnSync(
    process.execPath,
    [
      'node_modules/wrangler/bin/wrangler.js',
      'deploy',
      '--dry-run',
      '--config',
      checkFile,
      '--outdir',
      workspace,
      '--secrets-file',
      fixtures,
    ],
    { env, stdio: 'inherit' },
  )
  if (result.error) throw result.error
  process.exitCode = result.status ?? 1
} finally {
  if (written) rmSync(checkFile, { force: true })
  rmSync(workspace, { recursive: true, force: true })
}
