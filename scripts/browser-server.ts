// Each browser run gets its own Miniflare storage. Never touch the review database.
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { local } from './local.mjs'
import { seed } from './seed.ts'

mkdirSync('.local', { recursive: true })
const dir = mkdtempSync('.local/e2e-')
const store = ['--local', '--persist-to', dir]
const file = dir + '/seed.sql'
writeFileSync(file, seed('local'))
local(['d1', 'migrations', 'apply', 'DB', ...store])
local(['d1', 'execute', 'DB', '--file', file, ...store])
local([
  'dev',
  ...store,
  '--ip',
  '127.0.0.1',
  '--port',
  '8797',
  '--inspector-port',
  '9297',
  ...(process.env.TEST_ENGINE === 'webkit' ? ['--local-protocol', 'https'] : []),
])
