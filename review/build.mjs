// Build a static, anonymous review. The normal Vite + Worker build never loads the review adapter.
import { createHash } from 'node:crypto'
import { mkdirSync, writeFileSync, readFileSync, readdirSync, lstatSync } from 'node:fs'
import { resolve, join, dirname } from 'node:path'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'
import { build } from 'vite'
import { vancouver } from '../shared/time.ts'

const base = '/vancouver-tonight/'
const outDir = resolve('.local/pages-site')
const renderDir = resolve('.local/pages-render')
const common = {
  base,
  envDir: false,
  resolve: { alias: [{ find: /^\.\/guideHost$/, replacement: resolve('review/host.ts') }] },
  logLevel: 'warn',
}
await build({
  ...common,
  configFile: resolve('vite.config.ts'),
  build: { outDir, emptyOutDir: true, copyPublicDir: false, sourcemap: false },
})
await build({
  ...common,
  configFile: false,
  build: {
    ssr: resolve('review/render.tsx'),
    outDir: renderDir,
    emptyOutDir: true,
    copyPublicDir: false,
    rollupOptions: { output: { entryFileNames: 'render.mjs' } },
  },
})
const { guide, render } = await import(pathToFileURL(join(renderDir, 'render.mjs')))
assert(guide.demo && guide.venues.length > 0 && guide.nights.every((n) => n.sample))
const get = (file) => readFileSync(join(outDir, file), 'utf8')
function save(file, content) {
  const path = join(outDir, file)
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path, content)
}
save('.nojekyll', '')
save('icon.svg', readFileSync('public/icon.svg'))
const manifest = JSON.parse(get('site.webmanifest'))
Object.assign(manifest, { id: base, start_url: base, scope: base })
for (const icon of manifest.icons) icon.src = base + icon.src.slice(1)
save('site.webmanifest', JSON.stringify(manifest))

// Pages does not interpret the Worker _headers file. Keep the applicable policy in the HTML.
const csp =
  "default-src 'self'; base-uri 'none'; object-src 'none'; form-action 'none'; img-src 'self' data:; font-src 'self'; connect-src 'self'; script-src 'self'; style-src 'self'; worker-src 'self'"
const shell = get('index.html')
  .replace(
    '<head>',
    '<head>\n  <meta name="robots" content="noindex, noarchive" />\n  <meta name="referrer" content="no-referrer" />\n  <meta http-equiv="Content-Security-Policy" content="' +
      csp +
      '" />',
  )
  .replace(/href="\/(icon\.svg|site\.webmanifest|icon-192\.png)"/g, 'href="' + base + '$1"')
  .replace(
    'name="description" content="',
    'name="description" content="Interactive review with sample data. ',
  )
assert(
  shell.includes('src="' + base + 'assets/') && shell.includes('href="' + base + 'site.webmanifest"'),
)
assert(shell.includes('<div id="root"></div>'))
function page(path) {
  const markup = render(path)
  assert(markup.includes('Demo data') && markup.includes('href="' + base + '"'), path || 'home')
  const note =
    '<noscript><p class="container muted">Demo snapshot from ' +
    vancouver(guide.now).date +
    '. Turn on JavaScript for the current weekend, filters and demo roles.</p></noscript>'
  return shell
    .replace(/<noscript>.*?<\/noscript>/, '')
    .replace('<div id="root"></div>', () => note + '<div id="root">' + markup + '</div>')
}
const home = page('')
assert.equal(home.match(/class="venue-card"/g)?.length, guide.venues.length)
save('index.html', home)
for (const path of ['saved', 'signin', 'about']) save(path + '/index.html', page(path))
for (const path of ['account', 'admin']) save(path + '/index.html', shell)
for (const venue of guide.venues) {
  assert(/^[a-z0-9-]+$/.test(venue.id))
  const route = 'venue/' + venue.id
  const html = page(route)
  assert(html.includes(venue.address.replaceAll('&', '&amp;').replaceAll("'", '&#x27;')), venue.id)
  save(route + '/index.html', html)
  for (const form of ['report', 'claim']) save(route + '/' + form + '/index.html', shell)
}
save('404.html', shell)
save('offline.html', shell)
const assets = readdirSync(join(outDir, 'assets'))
  .sort()
  .map((file) => 'assets/' + file)
const paths = [
  'offline.html',
  'site.webmanifest',
  'icon.svg',
  ...manifest.icons.map((i) => i.src.slice(base.length)),
  ...assets,
]
const worker = readFileSync('review/service-worker.js', 'utf8')
const hash = createHash('sha256').update(worker)
for (const p of paths) hash.update(p).update(readFileSync(join(outDir, p)))
save(
  'sw.js',
  worker
    .replace('__VERSION__', hash.digest('hex').slice(0, 14))
    .replace('__SHELL__', JSON.stringify(paths.map((p) => base + p))),
)

// Publish only the files of the static review. No Cloudflare config, source maps or API data.
const files = readdirSync(outDir, { recursive: true }).filter(
  (path) => !lstatSync(join(outDir, path)).isDirectory(),
)
for (const file of files) {
  assert(lstatSync(join(outDir, file)).isFile(), file)
  assert(
    /^(?:assets\/[\w-]+\.(?:woff2|js|css)|(?:venue\/[a-z0-9-]+\/(?:(?:report|claim)\/)?|(?:admin|account|saved|signin|about)\/)?index\.html|(?:404|offline)\.html|(?:font-)?licenses\.txt|icon(?:-\d+\.png|\.svg)|site\.webmanifest|sw\.js|\.nojekyll)$/.test(
      file,
    ),
    file,
  )
  const content = get(file)
  assert(
    !/(?:\/Users\/|GOOGLE_CLIENT_SECRET|__Host-vt-session|BEGIN [A-Z ]*PRIVATE KEY|sourceMappingURL|127\.0\.0\.1:8787|http:\/\/localhost:8787|\.wrangler\/|\.sqlite)/i.test(
      content,
    ),
    'Unexpected private path or value in ' + file,
  )
  if (file.endsWith('.html')) {
    for (const [, href] of content.matchAll(/(?:href|src)="(\/[^"]*)"/g))
      assert(href.startsWith(base), file + ' links outside the project at ' + href)
  }
}
console.log('Pages build ready in .local/pages-site', {
  venues: guide.venues.length,
  files: files.length,
  base,
})
