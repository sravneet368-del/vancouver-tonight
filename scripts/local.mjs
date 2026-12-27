// A local-only Wrangler process with an empty profile and no inherited provider credentials.
import { spawnSync } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

export function localEnv() {
  const home = resolve('.local/wrangler-home')
  mkdirSync(home, { recursive: true })
  const { PATH, TMPDIR, TERM, LANG, SystemRoot } = process.env
  return {
    PATH,
    TMPDIR,
    TERM,
    LANG,
    SystemRoot,
    HOME: home,
    USERPROFILE: home,
    XDG_CONFIG_HOME: home,
    WRANGLER_SEND_METRICS: 'false',
    WRANGLER_LOAD_DOT_ENV: 'false',
    CI: '1',
  }
}

export function local(args) {
  if (
    !args.includes('--local') ||
    args.some((v) => v.startsWith('--remote')) ||
    !['d1', 'dev'].includes(args[0])
  ) {
    throw Error('This wrapper runs local D1 or local dev only.')
  }
  const sqlFile = args[0] === 'd1' && args[1] === 'execute' && args.includes('--file')
  const result = spawnSync(
    process.execPath,
    [resolve('node_modules/wrangler/bin/wrangler.js'), ...args],
    {
      stdio: sqlFile ? ['inherit', 'pipe', 'inherit'] : 'inherit',
      encoding: 'utf8',
      env: localEnv(),
    },
  )
  if (result.error) throw result.error
  if (result.status !== 0) {
    if (sqlFile) console.error(result.stdout)
    process.exit(result.status ?? 1)
  }
  if (sqlFile) console.log('Applied local SQL file', args[args.indexOf('--file') + 1])
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  local(process.argv.slice(2))
